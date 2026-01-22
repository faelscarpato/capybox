export type RegimeGeralItem = {
  numero: number;
  cst: string;
  cClassTrib: string;
  baseCalculo: number;
  quantidade?: number;
  unidade?: string;
};

export type RegimeGeralInput = {
  id: string;
  versao: string;
  dhFatoGerador: string;
  municipio: number;
  uf?: string;
  itens: RegimeGeralItem[];
};

export type RegimeGeralOutput = {
  objetos?: unknown[];
  total?: {
    tribCalc?: {
      ISTot?: { vIS?: number };
      IBSCBSTot?: {
        vBCIBSCBS?: number;
        gIBS?: { vIBS?: number };
        gCBS?: { vCBS?: number };
      };
    };
  };
};

const API_BASE = import.meta.env.VITE_TRIBUTO_API_URL || '/tributos-api/api';

export async function calcRegimeGeral(payload: RegimeGeralInput): Promise<RegimeGeralOutput> {
  const res = await fetch(`${API_BASE}/calculadora/regime-geral`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Erro HTTP ${res.status}`);
  }
  return (await res.json()) as RegimeGeralOutput;
}
