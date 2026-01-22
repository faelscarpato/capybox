import { useEffect, useState } from 'react';
import PageHeader from '../ui/PageHeader';
import SectionCard from '../ui/SectionCard';
import { createScrapItem, listScrapItems } from '../lib/db';
import type { InventoryItem } from '../lib/types';

function toNumber(value: string): number {
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function ScrapsPage() {
  const [rows, setRows] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [draft, setDraft] = useState({
    name: '',
    category: '',
    color: '',
    stock_quantity: '1',
    width_mm: '',
    height_mm: ''
  });

  async function refresh() {
    setErr(null);
    setLoading(true);
    try {
      const data = await listScrapItems();
      setRows(data);
    } catch (error: any) {
      setErr(error?.message ?? 'Erro ao carregar retalhos.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function onCreate() {
    setErr(null);
    try {
      await createScrapItem({
        name: draft.name.trim(),
        category: draft.category.trim() || null,
        color: draft.color.trim() || null,
        stock_quantity: Math.max(0, Math.trunc(toNumber(draft.stock_quantity))),
        width_mm: Math.max(1, toNumber(draft.width_mm)),
        height_mm: Math.max(1, toNumber(draft.height_mm))
      });
      setDraft({ name: '', category: '', color: '', stock_quantity: '1', width_mm: '', height_mm: '' });
      setNewOpen(false);
      await refresh();
    } catch (error: any) {
      setErr(error?.message ?? 'Erro ao salvar retalho.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Retalhos"
        subtitle="Cadastre sobras de chapa para reaproveitamento."
        actions={
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={refresh} disabled={loading}>
              {loading ? 'Atualizando...' : 'Atualizar'}
            </button>
            <button className="btn-primary" onClick={() => setNewOpen(true)}>
              Novo retalho
            </button>
          </div>
        }
      />

      {err ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200">
          {err}
        </div>
      ) : null}

      {newOpen ? (
        <SectionCard
          title="Cadastrar novo retalho"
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <div className="label mb-1">Nome</div>
              <input
                className="input"
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="Retalho BC 1"
              />
            </div>
            <div>
              <div className="label mb-1">Categoria</div>
              <input
                className="input"
                value={draft.category}
                onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                placeholder="onda dupla / kraft"
              />
            </div>
            <div>
              <div className="label mb-1">Cor</div>
              <input
                className="input"
                value={draft.color}
                onChange={(e) => setDraft((d) => ({ ...d, color: e.target.value }))}
                placeholder="marrom"
              />
            </div>
            <div>
              <div className="label mb-1">Estoque</div>
              <input
                className="input"
                value={draft.stock_quantity}
                onChange={(e) => setDraft((d) => ({ ...d, stock_quantity: e.target.value }))}
              />
            </div>
            <div>
              <div className="label mb-1">Largura (mm)</div>
              <input
                className="input"
                value={draft.width_mm}
                onChange={(e) => setDraft((d) => ({ ...d, width_mm: e.target.value }))}
              />
            </div>
            <div>
              <div className="label mb-1">Altura (mm)</div>
              <input
                className="input"
                value={draft.height_mm}
                onChange={(e) => setDraft((d) => ({ ...d, height_mm: e.target.value }))}
              />
            </div>
          </div>
        </SectionCard>
      ) : null}

      <SectionCard title="Retalhos cadastrados">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-2 py-2 font-semibold">Nome</th>
                <th className="px-2 py-2 font-semibold">Categoria</th>
                <th className="px-2 py-2 font-semibold">Cor</th>
                <th className="px-2 py-2 text-right font-semibold">Dimensoes (mm)</th>
                <th className="px-2 py-2 text-right font-semibold">Estoque</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-gray-100 dark:border-slate-800">
                  <td className="px-2 py-3">
                    <div className="text-sm font-semibold text-gray-900 dark:text-slate-100">{row.name}</div>
                    <div className="text-xs text-gray-500 dark:text-slate-400">{row.type}</div>
                  </td>
                  <td className="px-2 py-3">{row.category ?? '—'}</td>
                  <td className="px-2 py-3">{row.color ?? '—'}</td>
                  <td className="px-2 py-3 text-right">
                    {row.dimensions?.width_mm ?? 0} x {row.dimensions?.height_mm ?? 0}
                  </td>
                  <td className="px-2 py-3 text-right">{row.stock_quantity ?? 0}</td>
                </tr>
              ))}
              {!rows.length && !loading ? (
                <tr>
                  <td colSpan={5} className="px-2 py-6 text-center text-sm text-gray-500 dark:text-slate-400">
                    Nenhum retalho cadastrado.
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
