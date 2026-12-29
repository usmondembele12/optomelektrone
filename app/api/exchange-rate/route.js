import { NextResponse } from 'next/server';

const CBU_API_URL = 'https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/';
const FALLBACK_API_URL = 'https://open.er-api.com/v6/latest/USD';

async function fetchWithTimeout(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { cache: 'no-store', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  // 1. Primary: Central Bank of Uzbekistan (CBU)
  try {
    const res = await fetchWithTimeout(CBU_API_URL, 5000);
    if (res.ok) {
      const data = await res.json();
      const item = Array.isArray(data) ? data[0] : data;
      const rate = Number.parseFloat(item?.Rate);
      if (Number.isFinite(rate) && rate > 0) {
        return NextResponse.json(
          { rate, date: item?.Date || null, source: 'cbu' },
          { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=1800' } }
        );
      }
    }
  } catch (_) {}

  // 2. Fallback: open.er-api.com
  try {
    const res = await fetchWithTimeout(FALLBACK_API_URL, 5000);
    if (res.ok) {
      const data = await res.json();
      const rate = Number.parseFloat(data?.rates?.UZS);
      if (Number.isFinite(rate) && rate > 0) {
        return NextResponse.json(
          { rate, date: data?.time_last_update_utc || null, source: 'open.er-api' },
          { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=1800' } }
        );
      }
    }
  } catch (_) {}

  return NextResponse.json(
    { error: 'Exchange rate unavailable' },
    { status: 502, headers: { 'Cache-Control': 'no-store' } }
  );
}
