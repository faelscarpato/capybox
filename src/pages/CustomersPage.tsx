import { useEffect, useState } from 'react';
import type { Customer } from '../lib/types';
import { createCustomer, listCustomers, updateCustomer } from '../lib/db';
import PageHeader from '../ui/PageHeader';
import SectionCard from '../ui/SectionCard';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [draft, setDraft] = useState({
    name: '',
    customer_type: 'pf' as 'pf' | 'pj',
    document: '',
    email: '',
    phone: '',
    address: ''
  });

  async function refresh() {
    setErr(null);
    setLoading(true);
    try {
      const rows = await listCustomers();
      setCustomers(rows);
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao carregar clientes.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function onCreate() {
    setErr(null);
    if (!draft.name.trim()) {
      setErr('Informe o nome do cliente.');
      return;
    }
    try {
      await createCustomer({
        name: draft.name.trim(),
        customer_type: draft.customer_type,
        document: draft.document.trim() || null,
        email: draft.email.trim() || null,
        phone: draft.phone.trim() || null,
        address: draft.address.trim() || null
      });
      setDraft({ name: '', customer_type: 'pf', document: '', email: '', phone: '', address: '' });
      setNewOpen(false);
      await refresh();
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao salvar cliente.');
    }
  }

  async function quickUpdate(id: string, patch: Partial<Customer>) {
    setErr(null);
    try {
      await updateCustomer(id, patch);
      setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao atualizar cliente.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        subtitle="Cadastro de clientes PF e PJ."
        actions={
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={refresh} disabled={loading}>
              {loading ? 'Atualizando...' : 'Atualizar'}
            </button>
            <button className="btn-primary" onClick={() => setNewOpen(true)}>
              Novo cliente
            </button>
          </div>
        }
      />

      {err ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </div>
      ) : null}

      {newOpen ? (
        <SectionCard
          title="Cadastrar cliente"
          action={
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={onCreate}>
                Salvar
              </button>
              <button className="btn-ghost" onClick={() => setNewOpen(false)}>
                Cancelar
              </button>
            </div>
          }
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <div className="label mb-1">Nome</div>
              <input
                className="input"
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="Cliente"
              />
            </div>
            <div>
              <div className="label mb-1">Tipo</div>
              <select
                className="input"
                value={draft.customer_type}
                onChange={(e) => setDraft((d) => ({ ...d, customer_type: e.target.value as 'pf' | 'pj' }))}
              >
                <option value="pf">PF</option>
                <option value="pj">PJ</option>
              </select>
            </div>
            <div>
              <div className="label mb-1">Documento</div>
              <input
                className="input"
                value={draft.document}
                onChange={(e) => setDraft((d) => ({ ...d, document: e.target.value }))}
                placeholder="CPF/CNPJ"
              />
            </div>
            <div>
              <div className="label mb-1">Email</div>
              <input
                className="input"
                value={draft.email}
                onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))}
                placeholder="email@cliente.com"
              />
            </div>
            <div>
              <div className="label mb-1">Telefone</div>
              <input
                className="input"
                value={draft.phone}
                onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
                placeholder="(00) 00000-0000"
              />
            </div>
            <div className="md:col-span-3">
              <div className="label mb-1">Endereco</div>
              <input
                className="input"
                value={draft.address}
                onChange={(e) => setDraft((d) => ({ ...d, address: e.target.value }))}
                placeholder="Rua, numero, cidade"
              />
            </div>
          </div>
        </SectionCard>
      ) : null}

      <SectionCard title="Clientes cadastrados">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
                <th className="px-2 py-2 font-semibold">Nome</th>
                <th className="px-2 py-2 font-semibold">Tipo</th>
                <th className="px-2 py-2 font-semibold">Documento</th>
                <th className="px-2 py-2 font-semibold">Contato</th>
                <th className="px-2 py-2 font-semibold">Endereco</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-b border-gray-100">
                  <td className="px-2 py-3">
                    <input
                      className="input w-40"
                      value={c.name}
                      onChange={(e) => setCustomers((prev) => prev.map((row) => (row.id === c.id ? { ...row, name: e.target.value } : row)))}
                      onBlur={(e) => quickUpdate(c.id, { name: e.target.value })}
                    />
                  </td>
                  <td className="px-2 py-3">
                    <select
                      className="input w-20"
                      value={c.customer_type}
                      onChange={(e) => {
                        const value = e.target.value as 'pf' | 'pj';
                        setCustomers((prev) => prev.map((row) => (row.id === c.id ? { ...row, customer_type: value } : row)));
                        quickUpdate(c.id, { customer_type: value });
                      }}
                    >
                      <option value="pf">PF</option>
                      <option value="pj">PJ</option>
                    </select>
                  </td>
                  <td className="px-2 py-3">
                    <input
                      className="input w-36"
                      value={c.document ?? ''}
                      onChange={(e) => setCustomers((prev) => prev.map((row) => (row.id === c.id ? { ...row, document: e.target.value } : row)))}
                      onBlur={(e) => quickUpdate(c.id, { document: e.target.value || null })}
                      placeholder="CPF/CNPJ"
                    />
                  </td>
                  <td className="px-2 py-3">
                    <div className="grid gap-2">
                      <input
                        className="input w-44"
                        value={c.email ?? ''}
                        onChange={(e) => setCustomers((prev) => prev.map((row) => (row.id === c.id ? { ...row, email: e.target.value } : row)))}
                        onBlur={(e) => quickUpdate(c.id, { email: e.target.value || null })}
                        placeholder="Email"
                      />
                      <input
                        className="input w-44"
                        value={c.phone ?? ''}
                        onChange={(e) => setCustomers((prev) => prev.map((row) => (row.id === c.id ? { ...row, phone: e.target.value } : row)))}
                        onBlur={(e) => quickUpdate(c.id, { phone: e.target.value || null })}
                        placeholder="Telefone"
                      />
                    </div>
                  </td>
                  <td className="px-2 py-3">
                    <input
                      className="input w-60"
                      value={c.address ?? ''}
                      onChange={(e) => setCustomers((prev) => prev.map((row) => (row.id === c.id ? { ...row, address: e.target.value } : row)))}
                      onBlur={(e) => quickUpdate(c.id, { address: e.target.value || null })}
                      placeholder="Endereco"
                    />
                  </td>
                </tr>
              ))}
              {!customers.length && !loading ? (
                <tr>
                  <td colSpan={5} className="px-2 py-6 text-center text-sm text-gray-500">
                    Nenhum cliente cadastrado.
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
