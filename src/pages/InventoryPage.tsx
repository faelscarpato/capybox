import { useEffect, useMemo, useState } from 'react';
import type { Product } from '../lib/types';
import { listProducts, upsertProduct, updateProduct } from '../lib/db';
import PageHeader from '../ui/PageHeader';
import SectionCard from '../ui/SectionCard';
import StatusChip from '../ui/StatusChip';

function toNumber(v: string): number {
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export default function InventoryPage() {
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  const [draft, setDraft] = useState({
    name: '',
    category: '',
    color: '',
    sku: '',
    unit: 'un',
    width_mm: 200,
    height_mm: 150,
    length_mm: 200,
    thickness_mm: 0,
    cost_price: 0,
    selling_price: 0,
    stock_quantity: 0,
    min_stock_level: 5
  });

  async function refresh() {
    setErr(null);
    setLoading(true);
    try {
      const p = await listProducts();
      setProducts(p);
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao carregar produtos.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const rows = useMemo(() => {
    return products.map((p) => ({
      ...p,
      status: (p.stock_quantity ?? 0) <= (p.min_stock_level ?? 1) ? 'COMPRAR' : 'OK'
    }));
  }, [products]);

  async function onCreate() {
    setErr(null);
    try {
      await upsertProduct({
        name: draft.name.trim(),
        type: 'product',
        category: draft.category.trim() || null,
        color: draft.color.trim() || null,
        sku: draft.sku.trim() || null,
        unit: draft.unit.trim() || 'un',
        dimensions: {
          width_mm: draft.width_mm,
          height_mm: draft.height_mm,
          length_mm: draft.length_mm,
          thickness_mm: draft.thickness_mm
        },
        cost_price: draft.cost_price,
        selling_price: draft.selling_price,
        stock_quantity: draft.stock_quantity,
        min_stock_level: draft.min_stock_level,
        is_active: true
      } as any);
      setNewOpen(false);
      setDraft({
        name: '',
        category: '',
        color: '',
        sku: '',
        unit: 'un',
        width_mm: 200,
        height_mm: 150,
        length_mm: 200,
        thickness_mm: 0,
        cost_price: 0,
        selling_price: 0,
        stock_quantity: 0,
        min_stock_level: 5
      });
      await refresh();
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao criar produto.');
    }
  }

  async function quickUpdate(id: string, patch: Partial<Product>) {
    setErr(null);
    try {
      await updateProduct(id, patch);
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } as Product : p)));
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao atualizar produto.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Estoque"
        subtitle="Controle de itens, custo, preco e nivel de reposicao."
        actions={
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={refresh} disabled={loading}>
              {loading ? 'Atualizando...' : 'Atualizar'}
            </button>
              <button className="btn-primary" onClick={() => setNewOpen(true)}>
                Novo item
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
          title="Cadastrar novo item"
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
                placeholder="Caixa 20x15"
              />
            </div>
            <div>
              <div className="label mb-1">SKU (opcional)</div>
              <input
                className="input"
                value={draft.sku}
                onChange={(e) => setDraft((d) => ({ ...d, sku: e.target.value }))}
                placeholder="CX-2015"
              />
            </div>
            <div>
              <div className="label mb-1">Unidade</div>
              <input
                className="input"
                value={draft.unit}
                onChange={(e) => setDraft((d) => ({ ...d, unit: e.target.value }))}
                placeholder="un"
              />
            </div>
            <div>
              <div className="label mb-1">Categoria</div>
              <input
                className="input"
                value={draft.category}
                onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                placeholder="caixa / material / servico"
              />
            </div>
            <div>
              <div className="label mb-1">Cor</div>
              <input
                className="input"
                value={draft.color}
                onChange={(e) => setDraft((d) => ({ ...d, color: e.target.value }))}
                placeholder="kraft / branco"
              />
            </div>
            <div>
              <div className="label mb-1">Largura (mm)</div>
              <input
                className="input"
                inputMode="numeric"
                value={String(draft.width_mm)}
                onChange={(e) => setDraft((d) => ({ ...d, width_mm: toNumber(e.target.value) }))}
              />
            </div>
            <div>
              <div className="label mb-1">Altura (mm)</div>
              <input
                className="input"
                inputMode="numeric"
                value={String(draft.height_mm)}
                onChange={(e) => setDraft((d) => ({ ...d, height_mm: toNumber(e.target.value) }))}
              />
            </div>
            <div>
              <div className="label mb-1">Comprimento (mm)</div>
              <input
                className="input"
                inputMode="numeric"
                value={String(draft.length_mm)}
                onChange={(e) => setDraft((d) => ({ ...d, length_mm: toNumber(e.target.value) }))}
              />
            </div>
            <div>
              <div className="label mb-1">Espessura (mm)</div>
              <input
                className="input"
                inputMode="decimal"
                value={String(draft.thickness_mm)}
                onChange={(e) => setDraft((d) => ({ ...d, thickness_mm: toNumber(e.target.value) }))}
              />
            </div>
            <div>
              <div className="label mb-1">Custo</div>
              <input
                className="input"
                  inputMode="decimal"
                  value={String(draft.cost_price)}
                  onChange={(e) => setDraft((d) => ({ ...d, cost_price: toNumber(e.target.value) }))}
                />
              </div>
              <div>
                <div className="label mb-1">Preco base</div>
                <input
                  className="input"
                  inputMode="decimal"
                  value={String(draft.selling_price)}
                  onChange={(e) => setDraft((d) => ({ ...d, selling_price: toNumber(e.target.value) }))}
                />
              </div>
              <div>
                <div className="label mb-1">Estoque</div>
                <input
                  className="input"
                  value={String(draft.stock_quantity)}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, stock_quantity: Math.max(0, Math.trunc(toNumber(e.target.value))) }))
                  }
                  inputMode="numeric"
                />
              </div>
              <div>
                <div className="label mb-1">Estoque minimo</div>
                <input
                  className="input"
                  value={String(draft.min_stock_level)}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      min_stock_level: Math.max(0, Math.trunc(toNumber(e.target.value)))
                    }))
                  }
                  inputMode="numeric"
                />
              </div>
            </div>
          </SectionCard>
      ) : null}

      <SectionCard title="Itens">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-2 py-2 font-semibold">Item</th>
                <th className="px-2 py-2 font-semibold">SKU</th>
                <th className="px-2 py-2 font-semibold">Categoria</th>
                <th className="px-2 py-2 font-semibold">Cor</th>
                <th className="px-2 py-2 font-semibold">Dimensoes</th>
                <th className="px-2 py-2 text-right font-semibold">Custo</th>
                <th className="px-2 py-2 text-right font-semibold">Preco</th>
                <th className="px-2 py-2 text-center font-semibold">Estoque</th>
                <th className="px-2 py-2 text-center font-semibold">Minimo</th>
                <th className="px-2 py-2 text-center font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-b border-gray-100  dark:border-slate-800 ">
                  <td className="px-2 py-3">
                    <div className="text-sm font-semibold text-gray-900 dark:text-slate-100">{p.name}</div>
                    <div className="text-xs text-gray-500 dark:text-slate-400">{p.unit ?? 'un'}</div>
                  </td>
                  <td className="px-2 py-3">{p.sku ?? '—'}</td>
                  <td className="px-2 py-3">
                    <input
                      className="input w-28"
                      value={p.category ?? ''}
                      onChange={(e) => quickUpdate(p.id, { category: e.target.value })}
                    />
                  </td>
                  <td className="px-2 py-3">
                    <input
                      className="input w-24"
                      value={p.color ?? ''}
                      onChange={(e) => quickUpdate(p.id, { color: e.target.value })}
                    />
                  </td>
                  <td className="px-2 py-3">
                    {p.dimensions?.width_mm ?? 0} x {p.dimensions?.height_mm ?? 0} x {p.dimensions?.length_mm ?? 0} mm
                  </td>
                  <td className="px-2 py-3 text-right">
                    <input
                      className="input w-24 text-right"
                      value={String(p.cost_price ?? 0)}
                      onChange={(e) => quickUpdate(p.id, { cost_price: toNumber(e.target.value) })}
                    />
                  </td>
                  <td className="px-2 py-3 text-right">
                    <input
                      className="input w-24 text-right"
                      value={String(p.selling_price ?? 0)}
                      onChange={(e) => quickUpdate(p.id, { selling_price: toNumber(e.target.value) })}
                    />
                  </td>
                  <td className="px-2 py-3 text-center">
                    <input
                      className="input w-20 text-center"
                      value={String(p.stock_quantity ?? 0)}
                      onChange={(e) =>
                        quickUpdate(p.id, { stock_quantity: Math.max(0, Math.trunc(toNumber(e.target.value))) })
                      }
                      inputMode="numeric"
                    />
                  </td>
                  <td className="px-2 py-3 text-center">
                    <input
                      className="input w-20 text-center"
                      value={String(p.min_stock_level ?? 0)}
                      onChange={(e) =>
                        quickUpdate(p.id, { min_stock_level: Math.max(0, Math.trunc(toNumber(e.target.value))) })
                      }
                      inputMode="numeric"
                    />
                  </td>
                  <td className="px-2 py-3 text-center">
                    <StatusChip status={p.status} />
                  </td>
                </tr>
              ))}
              {!rows.length && !loading ? (
                <tr>
                  <td colSpan={10} className="px-2 py-6">
                    <div className="text-center text-sm text-gray-500 dark:text-slate-400">
                      Nenhum item cadastrado.
                    </div>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <div className="text-xs text-gray-500 dark:text-slate-400">
        Dica: mantenha o minimo em 5 unidades para evitar ruptura.
      </div>
    </div>
  );
}
