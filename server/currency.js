const CBU_USD_URL = 'https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

let cachedRate = null;
let cachedDate = null;
let cachedAt = 0;

/**
 * Fetches the live daily USD -> UZS exchange rate from the Central Bank of Uzbekistan (cbu.uz).
 * Caches the result in memory for 1 hour and falls back to `fallbackRate` if the request fails.
 */
async function getLiveUsdRate(fallbackRate = 12850) {
  const now = Date.now();
  if (cachedRate && now - cachedAt < CACHE_TTL_MS) {
    return {
      rate: cachedRate,
      date: cachedDate,
      source: 'cbu'
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(CBU_USD_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    });

    if (res.ok) {
      const data = await res.json();
      const usdEntry = Array.isArray(data)
        ? data.find((item) => item && item.Ccy === 'USD') || data[0]
        : null;
      const parsedRate = Number(usdEntry && usdEntry.Rate);

      if (Number.isFinite(parsedRate) && parsedRate > 1000) {
        cachedRate = Math.round(parsedRate);
        cachedDate = usdEntry.Date || null;
        cachedAt = now;
        return {
          rate: cachedRate,
          date: cachedDate,
          source: 'cbu'
        };
      }
    }
  } catch (_) {
    // Fall back to cached or stored rate when offline or timed out
  } finally {
    clearTimeout(timer);
  }

  if (cachedRate) {
    return {
      rate: cachedRate,
      date: cachedDate,
      source: 'cbu-cache'
    };
  }

  return {
    rate: Number(fallbackRate) || 12850,
    date: null,
    source: 'fallback'
  };
}

module.exports = {
  getLiveUsdRate
};
