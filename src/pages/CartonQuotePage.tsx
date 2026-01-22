import { useEffect, useMemo, useState } from 'react';
import PageHeader from '../ui/PageHeader';
import SectionCard from '../ui/SectionCard';
import { calcCartonQuote, suggestScrapsForBlank, type CartonQuoteResult } from '../lib/db';
import type { InventoryItem } from '../lib/types';

function toNumber(value: string): number {
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

function fmtBRL(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function CartonQuotePage() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<CartonQuoteResult | null>(null);
  const [scraps, setScraps] = useState<InventoryItem[]>([]);
  const [scrapMsg, setScrapMsg] = useState<string | null>(null);

  const [useAutoFlap, setUseAutoFlap] = useState(true);
  const [form, setForm] = useState({
    c_mm: '200',
    l_mm: '150',
    a_mm: '120',
    qty: '100',
    sheet_w_mm: '1000',
    sheet_h_mm: '700',
    joint_mm: '20',
    flap_mm: '',
    price_per_m2: '9',
    setup_die: '150',
    setup_plate: '0',
    margin_percent: '40'
  });

  const specs = useMemo(
    () => ({
      c_mm: toNumber(form.c_mm),
      l_mm: toNumber(form.l_mm),
      a_mm: toNumber(form.a_mm),
      qty: Math.max(1, Math.trunc(toNumber(form.qty))),
      sheet_w_mm: toNumber(form.sheet_w_mm),
      sheet_h_mm: toNumber(form.sheet_h_mm),
      joint_mm: toNumber(form.joint_mm),
      flap_mm: useAutoFlap ? null : toNumber(form.flap_mm),
      price_per_m2: toNumber(form.price_per_m2),
      setup_die: toNumber(form.setup_die),
      setup_plate: toNumber(form.setup_plate),
      margin_percent: toNumber(form.margin_percent)
    }),
    [form, useAutoFlap]
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const data = await calcCartonQuote(specs);
      if (!data.ok) {
        setResult(null);
        setScraps([]);
        setErr(data.error || 'Erro ao calcular orçamento.');
        return;
      }
      setResult(data);
    } catch (error: any) {
      setResult(null);
      setScraps([]);
      setErr(error?.message ?? 'Erro ao calcular orçamento.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!result?.ok || !result.blank_w_mm || !result.blank_h_mm) {
      setScraps([]);
      return;
    }
    (async () => {
      setScrapMsg(null);
      try {
        const rows = await suggestScrapsForBlank(Number(result.blank_w_mm), Number(result.blank_h_mm), 10);
        setScraps(rows);
      } catch (error: any) {
        setScraps([]);
        setScrapMsg(error?.message ?? 'Erro ao buscar retalhos.');
      }
    })();
  }, [result]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Novo orcamento (cartonagem)"
        subtitle="Calculo rapido de blank, aproveitamento e preco final."
      />

      {err ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200">
          {err}
        </div>
      ) : null}

      <SectionCard title="Especificacoes do pedido">
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <div className="label mb-1">Comprimento (C) mm</div>
              <input className="input" value={form.c_mm} onChange={(e) => setForm((v) => ({ ...v, c_mm: e.target.value }))} />
            </div>
            <div>
              <div className="label mb-1">Largura (L) mm</div>
              <input className="input" value={form.l_mm} onChange={(e) => setForm((v) => ({ ...v, l_mm: e.target.value }))} />
            </div>
            <div>
              <div className="label mb-1">Altura (A) mm</div>
              <input className="input" value={form.a_mm} onChange={(e) => setForm((v) => ({ ...v, a_mm: e.target.value }))} />
            </div>
            <div>
              <div className="label mb-1">Quantidade</div>
              <input className="input" value={form.qty} onChange={(e) => setForm((v) => ({ ...v, qty: e.target.value }))} />
            </div>
            <div>
              <div className="label mb-1">Chapa (largura) mm</div>
              <input
                className="input"
                value={form.sheet_w_mm}
                onChange={(e) => setForm((v) => ({ ...v, sheet_w_mm: e.target.value }))}
              />
            </div>
            <div>
              <div className="label mb-1">Chapa (altura) mm</div>
              <input
                className="input"
                value={form.sheet_h_mm}
                onChange={(e) => setForm((v) => ({ ...v, sheet_h_mm: e.target.value }))}
              />
            </div>
            <div>
              <div className="label mb-1">Junta/Orelha mm</div>
              <input
                className="input"
                value={form.joint_mm}
                onChange={(e) => setForm((v) => ({ ...v, joint_mm: e.target.value }))}
              />
            </div>
            <div>
              <div className="label mb-1">Aba (flap) mm</div>
              <input
                className="input"
                value={form.flap_mm}
                onChange={(e) => setForm((v) => ({ ...v, flap_mm: e.target.value }))}
                disabled={useAutoFlap}
                placeholder="Auto"
              />
              <label className="mt-2 flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={useAutoFlap}
                  onChange={(e) => setUseAutoFlap(e.target.checked)}
                />
                Auto (L / 2)
              </label>
            </div>
            <div>
              <div className="label mb-1">Preco por m2</div>
              <input
                className="input"
                value={form.price_per_m2}
                onChange={(e) => setForm((v) => ({ ...v, price_per_m2: e.target.value }))}
              />
            </div>
            <div>
              <div className="label mb-1">Setup faca</div>
              <input
                className="input"
                value={form.setup_die}
                onChange={(e) => setForm((v) => ({ ...v, setup_die: e.target.value }))}
              />
            </div>
            <div>
              <div className="label mb-1">Setup cliche</div>
              <input
                className="input"
                value={form.setup_plate}
                onChange={(e) => setForm((v) => ({ ...v, setup_plate: e.target.value }))}
              />
            </div>
            <div>
              <div className="label mb-1">Margem (%)</div>
              <input
                className="input"
                value={form.margin_percent}
                onChange={(e) => setForm((v) => ({ ...v, margin_percent: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex items-center justify-end">
            <button className="btn-primary" type="submit" disabled={busy}>
              {busy ? 'Calculando...' : 'Calcular orçamento'}
            </button>
          </div>
        </form>
      </SectionCard>

      <SectionCard title="Resultado">
        {result?.ok ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="card p-4">
              <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-slate-400">Blank (mm)</div>
              <div className="mt-2 text-lg font-semibold text-gray-900 dark:text-slate-100">
                {Number(result.blank_w_mm).toFixed(0)} x {Number(result.blank_h_mm).toFixed(0)}
              </div>
              <div className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                Area: {Number(result.blank_area_m2).toFixed(4)} m2
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-slate-400">Aproveitamento</div>
              <div className="mt-2 text-lg font-semibold text-gray-900 dark:text-slate-100">
                {Number(result.per_sheet)} por chapa
              </div>
              <div className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                Desperdicio: {Number(result.waste_percent).toFixed(2)}%
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-slate-400">Chapas</div>
              <div className="mt-2 text-lg font-semibold text-gray-900 dark:text-slate-100">
                {Number(result.sheets_needed)}
              </div>
              <div className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                Custo material: {fmtBRL(Number(result.material_cost))}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-slate-400">Setup</div>
              <div className="mt-2 text-lg font-semibold text-gray-900 dark:text-slate-100">
                {fmtBRL(Number(result.setup_cost))}
              </div>
              <div className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                Subtotal: {fmtBRL(Number(result.subtotal_cost))}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-slate-400">Preco final</div>
              <div className="mt-2 text-lg font-semibold text-gray-900 dark:text-slate-100">
                {fmtBRL(Number(result.final_price))}
              </div>
              <div className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                Unitario: {fmtBRL(Number(result.unit_price))}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-sm text-gray-500 dark:text-slate-400">Preencha os dados e calcule o orcamento.</div>
        )}
      </SectionCard>

      <SectionCard title="Sugestoes de retalho">
        {scrapMsg ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200">
            {scrapMsg}
          </div>
        ) : null}
        {result?.ok ? (
          scraps.length ? (
            <div className="space-y-2">
              {scraps.map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2 text-sm dark:border-slate-800">
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-slate-100">{item.name}</div>
                    <div className="text-xs text-gray-500 dark:text-slate-400">
                      {item.dimensions?.width_mm ?? 0} x {item.dimensions?.height_mm ?? 0} mm
                    </div>
                  </div>
                  <div className="text-xs text-gray-500 dark:text-slate-400">
                    Estoque: {item.stock_quantity ?? 0}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-gray-500 dark:text-slate-400">Nenhum retalho compativel encontrado.</div>
          )
        ) : (
          <div className="text-sm text-gray-500 dark:text-slate-400">Calcule o blank para ver sugestoes.</div>
        )}
      </SectionCard>
    </div>
  );
}
