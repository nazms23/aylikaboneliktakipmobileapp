interface FrankfurterResponse {
  amount: number;
  base: string;
  date: string;
  rates: Record<string, number>;
}

export interface FetchedRates {
  usdToTry: number;
  eurToTry: number;
  date: string;
}

/**
 * ECB verilerinden ücretsiz, key gerektirmeyen kur API'si.
 * https://www.frankfurter.dev/
 */
export async function fetchRates(): Promise<FetchedRates> {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const url = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY,EUR';
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: FrankfurterResponse = await res.json();
    const usdToTry = data.rates?.TRY;
    const usdToEur = data.rates?.EUR;
    if (!Number.isFinite(usdToTry) || !Number.isFinite(usdToEur) || usdToEur === 0) {
      throw new Error('Geçersiz API yanıtı');
    }
    const eurToTry = usdToTry / usdToEur;
    return {
      usdToTry: Math.round(usdToTry * 100) / 100,
      eurToTry: Math.round(eurToTry * 100) / 100,
      date: data.date,
    };
  } finally {
    clearTimeout(timeout);
  }
}
