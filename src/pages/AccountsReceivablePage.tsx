import { useEffect, useMemo, useState } from 'react';
import type { AccountReceivable } from '../lib/types';
import { createAccountReceivable, listAccountsReceivable, updateAccountReceivable, updateSaleStatus } from '../lib/db';
import PageHeader from '../ui/PageHeader';
import SectionCard from '../ui/SectionCard';

function toNumber(value: string): number {
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

function isOverdue(row: AccountReceivable) {
  if (row.status === 'paid') return false;
  const due = new Date(`${row.due_date}T00:00:00`);
  const today = new Date();
  return due.getTime() < new Date(today.toDateString()).getTime();
}

export default function AccountsReceivablePage() {
  const [rows, setRows] = useState<AccountReceivable[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    customer_name: '',
    category: '',
    amount: '',
    due_date: new Date().toISOString().slice(0, 10),
    notes: ''
  });

  async function refresh() {
    setErr(null);
    setLoading(true);
    try {
      const data = await listAccountsReceivable();
      setRows(data);
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao carregar contas a receber.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const totals = useMemo(() => {
    let open = 0;
    let paid = 0;
    let overdue = 0;
    for (const row of rows) {
      const value = Number(row.amount ?? 0);
      if (row.status === 'paid') {
        paid += value;
      } else if (isOverdue(row)) {
        overdue += value;
      } else {
        open += value;
      }
    }
    return { open, paid, overdue };
  }, [rows]);

  async function onCreate() {
    setErr(null);
    if (!draft.customer_name.trim()) {
      setErr('Informe o cliente.');
      return;
    }
    const amount = toNumber(draft.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setErr('Informe um valor valido.');
      return;
    }
    try {
      await createAccountReceivable({
        customer_name: draft.customer_name.trim(),
        category: draft.category.trim() || null,
        amount,
        due_date: draft.due_date,
        notes: draft.notes.trim() || null
      });
      setDraft({
        customer_name: '',
        category: '',
        amount: '',
        due_date: new Date().toISOString().slice(0, 10),
        notes: ''
      });
      await refresh();
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao salvar conta.');
    }
  }

  async function quickUpdate(id: string, patch: Partial<AccountReceivable>) {
    setErr(null);
    try {
      await updateAccountReceivable(id, patch);
      setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao atualizar conta.');
    }
  }

  async function markPaid(id: string) {
    const row = rows.find((r) => r.id === id);
    if (!row) return;
    await quickUpdate(id, { status: 'paid', paid_at: new Date().toISOString() });
    if (row.sale_id) {
      await updateSaleStatus(row.sale_id, 'paid');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contas a receber"
        subtitle="Controle de pagamentos de clientes."
        actions={
          <button className="btn-ghost" onClick={refresh} disabled={loading}>
            {loading ? 'Atualizando...' : 'Atualizar'}
          </button>
        }
      />

      {err ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </div>
      ) : null}

      <SectionCard
        title="Nova conta a receber"
        action={
          <button className="btn-primary" onClick={onCreate} disabled={loading}>
            Salvar
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div>
            <div className="label mb-1">Cliente</div>
            <input
              className="input"
              value={draft.customer_name}
              onChange={(e) => setDraft((d) => ({ ...d, customer_name: e.target.value }))}
              placeholder="Cliente"
            />
          </div>
          <div>
            <div className="label mb-1">Categoria</div>
            <input
              className="input"
              value={draft.category}
              onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
              placeholder="venda / servico"
            />
          </div>
          <div>
            <div className="label mb-1">Valor</div>
            <input
              className="input"
              value={draft.amount}
              onChange={(e) => setDraft((d) => ({ ...d, amount: e.target.value }))}
              inputMode="decimal"
            />
          </div>
          <div>
            <div className="label mb-1">Vencimento</div>
            <input
              className="input"
              type="date"
              value={draft.due_date}
              onChange={(e) => setDraft((d) => ({ ...d, due_date: e.target.value }))}
            />
          </div>
          <div className="md:col-span-4">
            <div className="label mb-1">Observacoes</div>
            <input
              className="input"
              value={draft.notes}
              onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
              placeholder="Detalhes da conta"
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Resumo">
        <div className="grid gap-4 md:grid-cols-3 text-center">
          <div className="rounded-lg border border-gray-200  p-3 a">
            <div className="text-xs font-semibold uppercase text-gray-500">Aberto</div>
            <div className="mt-1 text-xl font-semibold text-gray-900">
              {totals.open.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </div>
          </div>
          <div className="rounded-lg border border-gray-200  p-3">
            <div className="text-xs font-semibold uppercase text-gray-500">Atrasado</div>
            <div className="mt-1 text-xl font-semibold text-red-600">
              {totals.overdue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </div>
          </div>
          <div className="rounded-lg border border-gray-200  p-3">
            <div className="text-xs font-semibold uppercase text-gray-500">Recebido</div>
            <div className="mt-1 text-xl font-semibold text-emerald-600">
              {totals.paid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Contas registradas">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
                <th className="px-2 py-2 font-semibold">Cliente</th>
                <th className="px-2 py-2 font-semibold">Categoria</th>
                <th className="px-2 py-2 text-right font-semibold">Valor</th>
                <th className="px-2 py-2 font-semibold">Vencimento</th>
                <th className="px-2 py-2 font-semibold">Status</th>
                <th className="px-2 py-2 font-semibold">Recebimento</th>
                <th className="px-2 py-2 font-semibold">Notas</th>
                <th className="px-2 py-2 font-semibold">Acoes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const overdue = isOverdue(row);
                return (
                  <tr key={row.id} className={`border-b border-gray-100 ${overdue ? 'bg-red-50' : ''}`}>
                    <td className="px-2 py-3">
                      <input
                        className="input w-44"
                        value={row.customer_name}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, customer_name: e.target.value } : r)))
                        }
                        onBlur={(e) => quickUpdate(row.id, { customer_name: e.target.value })}
                      />
                    </td>
                    <td className="px-2 py-3">
                      <input
                        className="input w-32"
                        value={row.category ?? ''}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, category: e.target.value } : r)))
                        }
                        onBlur={(e) => quickUpdate(row.id, { category: e.target.value || null })}
                      />
                    </td>
                    <td className="px-2 py-3 text-right">
                      <input
                        className="input w-24 text-right"
                        value={String(row.amount ?? 0)}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, amount: toNumber(e.target.value) } : r)))
                        }
                        onBlur={(e) => quickUpdate(row.id, { amount: toNumber(e.target.value) })}
                      />
                    </td>
                    <td className="px-2 py-3">
                      <input
                        className="input w-36"
                        type="date"
                        value={row.due_date}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, due_date: e.target.value } : r)))
                        }
                        onBlur={(e) => quickUpdate(row.id, { due_date: e.target.value })}
                      />
                    </td>
                    <td className="px-2 py-3">
                      <select
                        className="input w-28"
                        value={row.status}
                        onChange={(e) => {
                          const status = e.target.value as AccountReceivable['status'];
                          setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status } : r)));
                          quickUpdate(row.id, {
                            status,
                            paid_at: status === 'paid' ? new Date().toISOString() : null
                          });
                          if (status === 'paid' && row.sale_id) {
                            updateSaleStatus(row.sale_id, 'paid');
                          }
                        }}
                      >
                        <option value="open">Aberto</option>
                        <option value="overdue">Atrasado</option>
                        <option value="paid">Recebido</option>
                      </select>
                    </td>
                    <td className="px-2 py-3">{row.paid_at ? new Date(row.paid_at).toLocaleDateString('pt-BR') : '—'}</td>
                    <td className="px-2 py-3">
                      <input
                        className="input w-48"
                        value={row.notes ?? ''}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, notes: e.target.value } : r)))
                        }
                        onBlur={(e) => quickUpdate(row.id, { notes: e.target.value || null })}
                      />
                    </td>
                    <td className="px-2 py-3">
                      {row.status !== 'paid' ? (
                        <button className="btn-ghost" onClick={() => markPaid(row.id)}>
                          Marcar recebido
                        </button>
                      ) : (
                        <span className="text-xs text-emerald-600">Recebido</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!rows.length && !loading ? (
                <tr>
                  <td colSpan={8} className="px-2 py-6 text-center text-sm text-gray-500">
                    Nenhuma conta cadastrada.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
