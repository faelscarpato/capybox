import { useEffect, useMemo, useState } from 'react';
import PageHeader from '../ui/PageHeader';
import SectionCard from '../ui/SectionCard';
import { readTaxRates, writeTaxRates } from '../lib/taxRates';
import { readCompanySettings } from '../lib/companySettings';
import type { Product } from '../lib/types';
import { listProducts } from '../lib/db';

function toNumber(value: string): number {
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

function fmtBRL(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function PriceCalculatorPage() {
  const storedRates = useMemo(() => readTaxRates(), []);
  const companySettings = readCompanySettings();
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [useInventory, setUseInventory] = useState(false);
  const [productCost, setProductCost] = useState('40');
  const [packagingCost, setPackagingCost] = useState('5');
  const [shippingCost, setShippingCost] = useState('20');
  const [channelFee, setChannelFee] = useState(String(storedRates.channelFee));
  const cbsRate = useMemo(() => String(companySettings.tax_cbs), [companySettings.tax_cbs]);
  const ibsRate = useMemo(() => String(companySettings.tax_ibs), [companySettings.tax_ibs]);
  const isRate = useMemo(() => String(companySettings.tax_is), [companySettings.tax_is]);
  const [marginRate, setMarginRate] = useState(String(storedRates.margin));

  useEffect(() => {
    (async () => {
      const p = await listProducts();
      setProducts(p);
      setSelectedProductId(p[0]?.id ?? '');
    })();
  }, []);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  useEffect(() => {
    if (!useInventory || !selectedProduct) return;
    setProductCost(String(selectedProduct.cost_price ?? 0));
    setPackagingCost('0');
  }, [useInventory, selectedProduct]);

  useEffect(() => {
    writeTaxRates({
      channelFee: toNumber(channelFee),
      cbs: companySettings.tax_cbs,
      ibs: companySettings.tax_ibs,
      is: companySettings.tax_is,
      margin: toNumber(marginRate)
    });
  }, [channelFee, marginRate, companySettings.tax_cbs, companySettings.tax_ibs, companySettings.tax_is]);

  const calc = useMemo(() => {
    const cost = toNumber(productCost);
    const packaging = toNumber(packagingCost);
    const shipping = toNumber(shippingCost);
    const channel = toNumber(channelFee) / 100;
    const cbs = companySettings.tax_cbs / 100;
    const ibs = companySettings.tax_ibs / 100;
    const is = companySettings.tax_is / 100;
    const margin = toNumber(marginRate) / 100;

    const base = cost + packaging + shipping;
    const totalRate = channel + cbs + ibs + is + margin;
    const price = totalRate >= 1 ? null : base / (1 - totalRate);
    const taxesValue = price == null ? null : price * (cbs + ibs + is);

    return { base, totalRate, price, taxesValue };
  }, [productCost, packagingCost, shippingCost, channelFee, cbsRate, ibsRate, isRate, marginRate]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Precificador"
        subtitle="Calcule o preco final com CBS, IBS e impostos opcionais."
      />

      <SectionCard title="Item do estoque (opcional)">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-6">
            <div className="label mb-1">Item</div>
            <select className="input" value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)}>
              <option value="">Selecione um item</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.sku ? `• ${p.sku}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <div className="label mb-1">Usar dados do estoque</div>
            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-300">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={useInventory}
                onChange={(e) => setUseInventory(e.target.checked)}
              />
              Auto preencher custo e embalagem
            </label>
          </div>
          <div className="md:col-span-3">
            <div className="label mb-1">Preco base</div>
            <div className="rounded-md border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
              {selectedProduct?.selling_price != null ? fmtBRL(Number(selectedProduct.selling_price)) : '—'}
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Dados do produto">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <div className="label mb-1">Custo do produto (R$)</div>
            <input className="input" value={productCost} onChange={(e) => setProductCost(e.target.value)} />
          </div>
          <div className="md:col-span-4">
            <div className="label mb-1">Custo da embalagem (R$)</div>
            <input className="input" value={packagingCost} onChange={(e) => setPackagingCost(e.target.value)} />
          </div>
          <div className="md:col-span-4">
            <div className="label mb-1">Custo do frete (R$)</div>
            <input className="input" value={shippingCost} onChange={(e) => setShippingCost(e.target.value)} />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Taxas e margem">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-3">
            <div className="label mb-1">Taxa do canal (%)</div>
            <input className="input" value={channelFee} onChange={(e) => setChannelFee(e.target.value)} />
          </div>
          <div className="md:col-span-3">
            <div className="label mb-1">Aliquota CBS (%)</div>
            <input className="input" value={cbsRate} disabled />
          </div>
          <div className="md:col-span-3">
            <div className="label mb-1">Aliquota IBS (%)</div>
            <input className="input" value={ibsRate} disabled />
          </div>
          <div className="md:col-span-3">
            <div className="label mb-1">Aliquota IS (%)</div>
            <input className="input" value={isRate} disabled />
          </div>
          <div className="md:col-span-3">
            <div className="label mb-1">Margem desejada (%)</div>
            <input className="input" value={marginRate} onChange={(e) => setMarginRate(e.target.value)} />
          </div>
        </div>
        <div className="mt-2 text-xs text-gray-500 dark:text-slate-400">
          Formula: (Custo + Embalagem + Frete) / (1 - (Canal + CBS + IBS + IS + Margem)).
        </div>
      </SectionCard>

      <SectionCard title="Resultados">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Base de custos
            </div>
            <div className="mt-2 text-lg font-semibold text-gray-900 dark:text-slate-100">{fmtBRL(calc.base)}</div>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Total de taxas
            </div>
            <div className="mt-2 text-lg font-semibold text-gray-900 dark:text-slate-100">
              {(calc.totalRate * 100).toFixed(2)}%
            </div>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Preco final sugerido
            </div>
            <div className="mt-2 text-lg font-semibold text-gray-900 dark:text-slate-100">
              {calc.price == null ? 'Revisar taxas' : fmtBRL(calc.price)}
            </div>
          </div>
        </div>
        <div className="mt-4 text-sm text-gray-600 dark:text-slate-300">
          Valor estimado de impostos (CBS + IBS + IS): {calc.taxesValue == null ? 'N/A' : fmtBRL(calc.taxesValue)}
        </div>
      </SectionCard>
    </div>
  );
}
