import { useEffect, useMemo, useState } from 'react';
import type { InventoryItem, InventoryMovement } from '../lib/types';
import { applyInventoryMovement, listInventoryItems, listInventoryMovements } from '../lib/db';
import PageHeader from '../ui/PageHeader';
import SectionCard from '../ui/SectionCard';

function toNumber(value: string): number {
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function StockMovementsPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [draft, setDraft] = useState({
    item_id: '',
    movement_type: 'in' as 'in' | 'out' | 'adjust',
    quantity: '1',
    reason: ''
  });

  async function refresh() {
    setErr(null);
    setLoading(true);
    try {
      const [i, m] = await Promise.all([listInventoryItems(), listInventoryMovements()]);
      setItems(i);
      setMovements(m);
      if (!draft.item_id && i.length) {
        setDraft((prev) => ({ ...prev, item_id: i[0].id }));
      }
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao carregar movimentos.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const itemMap = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  async function onCreate() {
    setErr(null);
    if (!draft.item_id) {
      setErr('Selecione um item.');
      return;
    }
    const qty = toNumber(draft.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setErr('Quantidade invalida.');
      return;
    }
    try {
      const res = await applyInventoryMovement({
        item_id: draft.item_id,
        movement_type: draft.movement_type,
        quantity: qty,
        reason: draft.reason.trim() || null
      });
      if (!res.ok) {
        setErr(res.error ?? 'Erro ao aplicar movimento.');
        return;
      }
      setDraft((prev) => ({ ...prev, quantity: '1', reason: '' }));
      await refresh();
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao aplicar movimento.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Movimentos de estoque"
        subtitle="Entrada, baixa manual e ajustes."
        actions={
          <button className="btn-ghost" onClick={refresh} disabled={loading}>
            {loading ? 'Atualizando...' : 'Atualizar'}
          </button>
        }
      />

      {err ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200">
          {err}
        </div>
      ) : null}

      <SectionCard
        title="Registrar movimento"
        action={
          <button className="btn-primary" onClick={onCreate} disabled={loading}>
            Salvar
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="label mb-1">Item</div>
            <select
              className="input"
              value={draft.item_id}
              onChange={(e) => setDraft((prev) => ({ ...prev, item_id: e.target.value }))}
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} {item.category ? `• ${item.category}` : ''} {item.color ? `• ${item.color}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="label mb-1">Tipo</div>
            <select
              className="input"
              value={draft.movement_type}
              onChange={(e) => setDraft((prev) => ({ ...prev, movement_type: e.target.value as any }))}
            >
              <option value="in">Entrada</option>
              <option value="out">Baixa</option>
              <option value="adjust">Ajuste</option>
            </select>
          </div>
          <div>
            <div className="label mb-1">Quantidade</div>
            <input
              className="input"
              value={draft.quantity}
              onChange={(e) => setDraft((prev) => ({ ...prev, quantity: e.target.value }))}
              inputMode="decimal"
            />
          </div>
          <div className="md:col-span-4">
            <div className="label mb-1">Motivo</div>
            <input
              className="input"
              value={draft.reason}
              onChange={(e) => setDraft((prev) => ({ ...prev, reason: e.target.value }))}
              placeholder="Entrada de material, ajuste, perda, etc."
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Historico de movimentos">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-2 py-2 font-semibold">Item</th>
                <th className="px-2 py-2 font-semibold">Tipo</th>
                <th className="px-2 py-2 text-right font-semibold">Quantidade</th>
                <th className="px-2 py-2 font-semibold">Motivo</th>
                <th className="px-2 py-2 font-semibold">Data</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => {
                const item = itemMap.get(m.item_id);
                return (
                  <tr key={m.id} className="border-b border-gray-100 dark:border-slate-800">
                    <td className="px-2 py-3">
                      <div className="text-sm font-semibold text-gray-900 dark:text-slate-100">{item?.name ?? m.item_id}</div>
                      <div className="text-xs text-gray-500 dark:text-slate-400">{item?.category ?? '—'}</div>
                    </td>
                    <td className="px-2 py-3">{m.movement_type}</td>
                    <td className="px-2 py-3 text-right">{Number(m.quantity ?? 0).toFixed(2)}</td>
                    <td className="px-2 py-3">{m.reason ?? '—'}</td>
                    <td className="px-2 py-3">{new Date(m.occurred_at).toLocaleString('pt-BR')}</td>
                  </tr>
                );
              })}
              {!movements.length && !loading ? (
                <tr>
                  <td colSpan={5} className="px-2 py-6 text-center text-sm text-gray-500 dark:text-slate-400">
                    Nenhum movimento registrado.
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
