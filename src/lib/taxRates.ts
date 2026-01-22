export type TaxRates = {
  channelFee: number;
  cbs: number;
  ibs: number;
  is: number;
  margin: number;
};

const STORAGE_KEY = 'capywaveb-tax-rates-v1';
const LEGACY_KEY = 'capyops-tax-rates';

export const DEFAULT_TAX_RATES: TaxRates = {
  channelFee: 17,
  cbs: 0.9,
  ibs: 0.1,
  is: 0,
  margin: 40
};

export function readTaxRates(): TaxRates {
  if (typeof window === 'undefined') return { ...DEFAULT_TAX_RATES };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TaxRates>;
      return { ...DEFAULT_TAX_RATES, ...parsed };
    }
    const legacyRaw = window.localStorage.getItem(LEGACY_KEY);
    if (!legacyRaw) return { ...DEFAULT_TAX_RATES };
    const legacyParsed = JSON.parse(legacyRaw) as Partial<TaxRates> & { mlFee?: number };
    const migrated: Partial<TaxRates> = { ...legacyParsed };
    if (legacyParsed.mlFee != null) {
      migrated.channelFee = legacyParsed.mlFee;
      delete (migrated as any).mlFee;
    }
    const next = { ...DEFAULT_TAX_RATES, ...migrated };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.localStorage.removeItem(LEGACY_KEY);
    return next;
  } catch {
    return { ...DEFAULT_TAX_RATES };
  }
}

export function writeTaxRates(patch: Partial<TaxRates>): TaxRates {
  if (typeof window === 'undefined') return { ...DEFAULT_TAX_RATES, ...patch };
  const next = { ...readTaxRates(), ...patch };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}
