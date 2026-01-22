import { useEffect, useMemo, useState } from 'react';
import { ReceiptText } from 'lucide-react';
import type { Customer, Product } from '../lib/types';
import { applySale, listCustomers, listProducts } from '../lib/db';
import { fetchCnaeByCode, loadCnaesFromTxt, loadMunicipios, type CnaeItem, type MunicipioItem } from '../lib/ibgeApi';
import { calcRegimeGeral } from '../lib/tributoApi';
import PageHeader from '../ui/PageHeader';
import SectionCard from '../ui/SectionCard';

function toNumber(v: string): number {
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export default function NewSalePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [productId, setProductId] = useState<string>('');
  const [customerId, setCustomerId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [salePrice, setSalePrice] = useState('');
  const [channel, setChannel] = useState('loja_fisica');
  const [region, setRegion] = useState('');
  const [taxLoading, setTaxLoading] = useState(false);
  const [taxError, setTaxError] = useState<string | null>(null);
  const [taxResult, setTaxResult] = useState<{
    vCBS?: number;
    vIBS?: number;
    vIS?: number;
    vBCIBSCBS?: number;
  } | null>(null);
  const [taxDraft, setTaxDraft] = useState({
    municipio: '',
    uf: '',
    cst: '000',
    cClassTrib: '000001',
    dhFatoGerador: new Date().toISOString().slice(0, 16)
  });
  const [municipios, setMunicipios] = useState<MunicipioItem[]>([]);
  const [municipioQuery, setMunicipioQuery] = useState('');
  const [cnaes, setCnaes] = useState<CnaeItem[]>([]);
  const [cnaeQuery, setCnaeQuery] = useState('');
  const [cnaeCode, setCnaeCode] = useState('');
  const [cnaeDesc, setCnaeDesc] = useState('');
  const [cnaeLoading, setCnaeLoading] = useState(false);
  const [cnaeError, setCnaeError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [p, c] = await Promise.all([listProducts(), listCustomers()]);
      setProducts(p);
      setCustomers(c);
      setProductId(p[0]?.id ?? '');
      setLoading(false);
    })();
  }, []);

  const selected = useMemo(() => products.find((p) => p.id === productId) ?? null, [products, productId]);

  useEffect(() => {
    if (selected && (!salePrice || Number(salePrice) === 0)) {
      setSalePrice(String(selected.selling_price ?? 0));
    }
  }, [selected]);

  useEffect(() => {
  }, [selected]);

  useEffect(() => {
    loadMunicipios()
      .then((rows) => setMunicipios(rows))
      .catch(() => setMunicipios([]));
  }, []);

  useEffect(() => {
    loadCnaesFromTxt()
      .then((rows) => setCnaes(rows))
      .catch(() => setCnaes([]));
  }, []);

  const municipioSuggestions = useMemo(() => {
    const term = municipioQuery.trim().toLowerCase();
    if (!term || term.length < 2) return [];
    return municipios
      .filter((m) => m.codigo.includes(term) || m.nome.toLowerCase().includes(term))
      .slice(0, 8);
  }, [municipioQuery, municipios]);

  const cnaeSuggestions = useMemo(() => {
    const term = cnaeQuery.trim().toLowerCase();
    if (!term || term.length < 3) return [];
    return cnaes
      .filter((c) => c.codigo.includes(term) || c.descricao.toLowerCase().includes(term))
      .slice(0, 8);
  }, [cnaeQuery, cnaes]);

  async function onFetchCnae() {
    setCnaeError(null);
    setCnaeDesc('');
    setCnaeLoading(true);
    try {
      const data = await fetchCnaeByCode(cnaeCode);
      setCnaeCode(data.codigo);
      setCnaeDesc(data.descricao);
    } catch (e: any) {
      setCnaeError(e?.message ?? 'Erro ao buscar CNAE.');
    } finally {
      setCnaeLoading(false);
    }
  }

  async function onCalcTax() {
    setTaxError(null);
    setTaxResult(null);
    const baseCalculo = Math.max(0, toNumber(salePrice) * Math.max(1, quantity));
    if (!taxDraft.municipio.trim()) {
      setTaxError('Informe o municipio (codigo IBGE).');
      return;
    }
    if (!taxDraft.cst.trim() || !taxDraft.cClassTrib.trim()) {
      setTaxError('Informe CST e Classificacao tributaria.');
      return;
    }
    setTaxLoading(true);
    try {
      const id =
        (typeof crypto !== 'undefined' && 'randomUUID' in crypto && crypto.randomUUID()) ||
        `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const res = await calcRegimeGeral({
        id,
        versao: '0.0.1',
        dhFatoGerador: new Date(taxDraft.dhFatoGerador).toISOString(),
        municipio: Number(taxDraft.municipio),
        uf: taxDraft.uf.trim() || undefined,
        itens: [
          {
            numero: 1,
            cst: taxDraft.cst.trim(),
            cClassTrib: taxDraft.cClassTrib.trim(),
            baseCalculo,
            quantidade: quantity,
            unidade: selected?.unit ?? 'UN'
          }
        ]
      });
      const totals = res?.total?.tribCalc;
      setTaxResult({
        vBCIBSCBS: totals?.IBSCBSTot?.vBCIBSCBS,
        vCBS: totals?.IBSCBSTot?.gCBS?.vCBS,
        vIBS: totals?.IBSCBSTot?.gIBS?.vIBS,
        vIS: totals?.ISTot?.vIS
      });
    } catch (e: any) {
      setTaxError(e?.message ?? 'Erro ao calcular tributos.');
    } finally {
      setTaxLoading(false);
    }
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      if (!productId) throw new Error('Selecione um produto.');
      const q = Math.max(1, Math.trunc(quantity));
      const sp = toNumber(salePrice);
      if (sp <= 0) throw new Error('Preço de venda inválido.');

      await applySale({
        product_id: productId,
        customer_id: customerId || null,
        quantity: q,
        channel,
        region: region || null,
        sale_price: sp,
        item_cost: selected?.cost_price ?? null
      });

      setMsg('Pedido registrado e estoque atualizado.');
      setQuantity(1);
    } catch (e: any) {
      setMsg(e?.message ?? 'Erro ao salvar pedido.');
    } finally {
      setBusy(false);
    }
  }

  const isError = msg?.startsWith('Erro');

  return (
    <div className="space-y-6">
      <PageHeader title="Novo pedido" subtitle="Registre pedidos manualmente. Isso atualiza estoque e margem estimada." />

      {msg ? (
        <div
          className={`rounded-lg border px-3 py-2 text-sm ${
            isError
              ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-900/30 dark:text-emerald-200'
          }`}
        >
          {msg}
        </div>
      ) : null}

      <SectionCard title="Registrar pedido">
        <form onSubmit={onSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <div className="label mb-1">Produto</div>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                disabled={loading}
                className="input"
              >
                <option value="" disabled>
                  Selecione um produto
                </option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.sku ? `• ${p.sku}` : ''} (Estoque: {p.stock_quantity ?? 0})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <div className="label mb-1">Cliente (opcional)</div>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                disabled={loading}
                className="input"
              >
                <option value="">Nao informado</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.customer_type === 'pj' ? 'PJ' : 'PF'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="label mb-1">Quantidade</div>
              <input
                className="input"
                value={String(quantity)}
                onChange={(e) => setQuantity(Math.max(1, Math.trunc(toNumber(e.target.value))))}
                inputMode="numeric"
              />
            </div>

            <div>
              <div className="label mb-1">Canal</div>
              <select value={channel} onChange={(e) => setChannel(e.target.value)} className="input">
                <option value="loja_fisica">Loja fisica</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="site">Site</option>
                <option value="outro">Outro</option>
              </select>
            </div>
            <div>
              <div className="label mb-1">Regiao (opcional)</div>
              <select value={region} onChange={(e) => setRegion(e.target.value)} className="input">
                <option value="">Nao informado</option>
                <option value="Norte">Norte</option>
                <option value="Nordeste">Nordeste</option>
                <option value="Centro-Oeste">Centro-Oeste</option>
                <option value="Sudeste">Sudeste</option>
                <option value="Sul">Sul</option>
                <option value="Exterior">Exterior</option>
              </select>
            </div>

            <div>
              <div className="label mb-1">Preco de venda (un)</div>
              <input
                className="input"
                inputMode="decimal"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
              />
            </div>

          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="text-xs text-gray-500 dark:text-slate-400">
              {selected ? (
                <>
                  Referencia do item: custo{' '}
                  {Number(selected.cost_price ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} • preco base{' '}
                  {Number(selected.selling_price ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </>
              ) : (
                'Selecione um produto.'
              )}
            </div>
            <button className="btn-primary" disabled={busy || loading} type="submit">
              {busy ? 'Salvando...' : 'Salvar pedido'}
            </button>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="Nota operacional"
        action={<ReceiptText className="h-4 w-4 text-gray-500 dark:text-slate-400" />}
      >
        <div className="text-sm text-gray-600 dark:text-slate-300">
          O lucro no Dashboard e estimado. Quando nao informado, usamos a taxa do canal padrao definida nas
          configuracoes.
        </div>
      </SectionCard>

      <SectionCard title="Calculadora oficial de tributos (CBS/IBS/IS)">
        {taxError ? (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {taxError}
          </div>
        ) : null}
        {cnaeError ? (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
            {cnaeError}
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div>
            <div className="label mb-1">Municipio (buscar por nome)</div>
            <input
              className="input"
              value={municipioQuery}
              onChange={(e) => setMunicipioQuery(e.target.value)}
              placeholder="Porto Alegre"
            />
            {municipioSuggestions.length ? (
              <div className="mt-2 space-y-1 rounded-lg border border-gray-200 p-2 text-xs text-gray-700">
                {municipioSuggestions.map((m) => (
                  <button
                    key={m.codigo}
                    type="button"
                    className="block w-full rounded px-2 py-1 text-left hover:bg-gray-100"
                    onClick={() => {
                      setTaxDraft((d) => ({ ...d, municipio: m.codigo }));
                      setMunicipioQuery(`${m.nome} (${m.codigo})`);
                    }}
                  >
                    {m.nome} ({m.codigo})
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div>
            <div className="label mb-1">Codigo IBGE</div>
            <input
              className="input"
              value={taxDraft.municipio}
              onChange={(e) => setTaxDraft((d) => ({ ...d, municipio: e.target.value }))}
              placeholder="4314902"
              inputMode="numeric"
            />
          </div>
          <div>
            <div className="label mb-1">UF</div>
            <input
              className="input"
              value={taxDraft.uf}
              onChange={(e) => setTaxDraft((d) => ({ ...d, uf: e.target.value.toUpperCase() }))}
              placeholder="RS"
              maxLength={2}
            />
          </div>
          <div>
            <div className="label mb-1">CST</div>
            <input
              className="input"
              value={taxDraft.cst}
              onChange={(e) => setTaxDraft((d) => ({ ...d, cst: e.target.value }))}
              placeholder="000"
              maxLength={3}
            />
          </div>
          <div>
            <div className="label mb-1">Classificacao tributaria</div>
            <input
              className="input"
              value={taxDraft.cClassTrib}
              onChange={(e) => setTaxDraft((d) => ({ ...d, cClassTrib: e.target.value }))}
              placeholder="000001"
              maxLength={6}
            />
          </div>
          <div>
            <div className="label mb-1">CNAE</div>
            <input
              className="input"
              value={cnaeCode}
              onChange={(e) => setCnaeCode(e.target.value)}
              placeholder="6201501"
              inputMode="numeric"
            />
          </div>
          <div className="md:col-span-2">
            <div className="label mb-1">Buscar CNAE por descricao</div>
            <input
              className="input"
              value={cnaeQuery}
              onChange={(e) => setCnaeQuery(e.target.value)}
              placeholder="fabricacao de embalagens de papelao"
            />
            {cnaeSuggestions.length ? (
              <div className="mt-2 space-y-1 rounded-lg border border-gray-200 p-2 text-xs text-gray-700">
                {cnaeSuggestions.map((c) => (
                  <button
                    key={c.codigo}
                    type="button"
                    className="block w-full rounded px-2 py-1 text-left hover:bg-gray-100"
                    onClick={() => {
                      setCnaeCode(c.codigo);
                      setCnaeDesc(c.descricao);
                      setCnaeQuery(`${c.descricao} (${c.codigo})`);
                    }}
                  >
                    {c.descricao} ({c.codigo})
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="md:col-span-2">
            <div className="label mb-1">Descricao CNAE</div>
            <div className="rounded-lg border border-gray-200  px-3 py-2 text-sm text-gray-700">
              {cnaeDesc || '—'}
            </div>
          </div>
          <div className="md:col-span-1 flex items-end">
            <button className="btn-ghost w-full" type="button" onClick={onFetchCnae} disabled={cnaeLoading}>
              {cnaeLoading ? 'Buscando...' : 'Buscar CNAE'}
            </button>
          </div>
          <div>
            <div className="label mb-1">Fato gerador</div>
            <input
              className="input"
              type="datetime-local"
              value={taxDraft.dhFatoGerador}
              onChange={(e) => setTaxDraft((d) => ({ ...d, dhFatoGerador: e.target.value }))}
            />
          </div>
          <div className="md:col-span-3">
            <div className="label mb-1">Base de calculo</div>
            <div className="rounded-lg border border-gray-200  px-3 py-2 text-sm text-gray-700">
              {Math.max(0, toNumber(salePrice) * Math.max(1, quantity)).toLocaleString('pt-BR', {
                style: 'currency',
                currency: 'BRL'
              })}
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="btn-primary" type="button" onClick={onCalcTax} disabled={taxLoading}>
            {taxLoading ? 'Calculando...' : 'Calcular tributos'}
          </button>
          <div className="text-xs text-gray-500">
            Fonte: Calculadora oficial (piloto-cbs.tributos.gov.br).
          </div>
        </div>
        {taxResult ? (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-xs font-semibold uppercase text-gray-500">Base IBS/CBS</div>
              <div className="mt-1 text-lg font-semibold text-gray-900">
                {Number(taxResult.vBCIBSCBS ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-xs font-semibold uppercase text-gray-500">CBS</div>
              <div className="mt-1 text-lg font-semibold text-gray-900">
                {Number(taxResult.vCBS ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-xs font-semibold uppercase text-gray-500">IBS</div>
              <div className="mt-1 text-lg font-semibold text-gray-900">
                {Number(taxResult.vIBS ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-xs font-semibold uppercase text-gray-500">Imposto seletivo</div>
              <div className="mt-1 text-lg font-semibold text-gray-900">
                {Number(taxResult.vIS ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
            </div>
          </div>
        ) : null}
      </SectionCard>
    </div>
  );
}
