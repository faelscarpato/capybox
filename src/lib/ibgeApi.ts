export type MunicipioItem = {
  codigo: string;
  nome: string;
};

export type CnaeItem = {
  codigo: string;
  descricao: string;
};

const IBGE_API_BASE = import.meta.env.VITE_IBGE_API_URL || 'https://servicodados.ibge.gov.br/api';

let cachedCnaes: CnaeItem[] | null = null;

export async function loadMunicipios(): Promise<MunicipioItem[]> {
  const res = await fetch('/ibge/municipios.json');
  if (!res.ok) {
    throw new Error('Falha ao carregar municipios.');
  }
  const data = (await res.json()) as Record<string, string>;
  return Object.entries(data).map(([codigo, nome]) => ({ codigo, nome }));
}

export async function loadCnaesFromTxt(): Promise<CnaeItem[]> {
  if (cachedCnaes) return cachedCnaes;
  const res = await fetch('/ibge/cnae2026.txt');
  if (!res.ok) {
    throw new Error('Falha ao carregar CNAE.');
  }
  const text = await res.text();
  const rows: CnaeItem[] = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = trimmed.match(/"([^"]+)";"([^"]+)"/);
    if (!match) continue;
    rows.push({ codigo: match[1], descricao: match[2] });
  }
  cachedCnaes = rows;
  return rows;
}

export async function findCnaeByCodeLocal(code: string): Promise<CnaeItem | null> {
  const normalized = code.replace(/\D/g, '');
  if (!normalized) return null;
  const rows = await loadCnaesFromTxt();
  return rows.find((row) => row.codigo === normalized) ?? null;
}

export async function fetchCnaeByCode(code: string): Promise<{ codigo: string; descricao: string }> {
  const normalized = code.replace(/\D/g, '');
  if (!normalized) {
    throw new Error('Informe o CNAE.');
  }
  const local = await findCnaeByCodeLocal(normalized);
  if (local) {
    return local;
  }
  const res = await fetch(`${IBGE_API_BASE}/v2/cnae/subclasses/${normalized}`);
  if (!res.ok) {
    throw new Error('CNAE nao encontrado.');
  }
  const data = (await res.json()) as { id?: string; descricao?: string } | Array<{ id?: string; descricao?: string }>;
  const item = Array.isArray(data) ? data[0] ?? {} : data ?? {};
  return {
    codigo: item.id ?? normalized,
    descricao: item.descricao ?? ''
  };
}
