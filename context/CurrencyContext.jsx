"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export const CURRENCIES = [
  { code: 'UZS', symbol: "so'm", label: "SO'M", short: "SO'M", name: "O'zbek so'mi", flag: '🇺🇿' },
  { code: 'USD', symbol: '$', label: 'USD ($)', short: 'USD $', name: 'AQSH Dollari', flag: '🇺🇸' }
];

export const DEFAULT_USD_RATE = 12850;
const USD_RATE_CACHE_KEY = 'optom_usd_rate_cache';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const EXCHANGE_RATE_API_URL = '/api/exchange-rate';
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

function parseCbuRate(data) {
  const item = Array.isArray(data) ? data[0] : data;
  const rate = Number.parseFloat(item?.Rate);
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

function parseFallbackRate(data) {
  const rate = Number.parseFloat(data?.rates?.UZS);
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

function readCachedRate() {
  try {
    const raw = localStorage.getItem(USD_RATE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const rate = Number(parsed?.rate);
    const timestamp = Number(parsed?.timestamp);
    if (!Number.isFinite(rate) || rate <= 0) return null;
    const isFresh = Number.isFinite(timestamp) && (Date.now() - timestamp) < CACHE_TTL_MS;
    return { rate, timestamp, isFresh };
  } catch (_) {
    return null;
  }
}

function saveCachedRate(rate) {
  try {
    localStorage.setItem(
      USD_RATE_CACHE_KEY,
      JSON.stringify({ rate, timestamp: Date.now() })
    );
  } catch (_) {}
}

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const [currency, setCurrencyState] = useState('UZS');
  const [usdRate, setUsdRateState] = useState(DEFAULT_USD_RATE);
  const [usdRateDate, setUsdRateDate] = useState(null);
  const [usdRateSource, setUsdRateSource] = useState('cbu');

  useEffect(() => {
    let cancelled = false;

    // 1. Read persisted currency from localStorage
    try {
      const saved = localStorage.getItem('optom_currency');
      if (saved === 'USD' || saved === 'UZS') {
        setCurrencyState(saved);
      }
    } catch (_) {}

    // 2. Read cached USD rate and fetch live rate if cache is missing or older than 6 hours
    const cached = readCachedRate();
    if (cached) {
      setUsdRateState(cached.rate);
    }

    const fetchLiveUsdRate = async () => {
      if (cached?.isFresh) return;

      let liveRate = null;
      let rateDate = null;
      let rateSource = 'cbu';

      // Primary: Server-side proxy to CBU API (avoids browser CORS console errors)
      try {
        const res = await fetchWithTimeout(EXCHANGE_RATE_API_URL, 6000);
        if (res.ok) {
          const data = await res.json();
          const parsedRate = Number.parseFloat(data?.rate);
          if (Number.isFinite(parsedRate) && parsedRate > 0) {
            liveRate = parsedRate;
            rateDate = data?.date || null;
            rateSource = data?.source || 'cbu';
          }
        }
      } catch (_) {}

      // Fallback: open.er-api.com (in case CBU fails or is blocked by CORS)
      if (!liveRate) {
        try {
          const res = await fetchWithTimeout(FALLBACK_API_URL, 5000);
          if (res.ok) {
            const data = await res.json();
            liveRate = parseFallbackRate(data);
            rateDate = data?.time_last_update_utc || null;
            rateSource = 'open.er-api';
          }
        } catch (_) {}
      }

      if (liveRate && !cancelled) {
        setUsdRateState(liveRate);
        setUsdRateDate(rateDate);
        setUsdRateSource(rateSource);
        saveCachedRate(liveRate);
      }
    };

    fetchLiveUsdRate();

    // 3. Listen to cross-tab storage changes
    const handleStorage = (e) => {
      if (e.key === 'optom_currency' && (e.newValue === 'USD' || e.newValue === 'UZS')) {
        setCurrencyState(e.newValue);
      } else if (e.key === USD_RATE_CACHE_KEY && e.newValue) {
        const updated = readCachedRate();
        if (updated) {
          setUsdRateState(updated.rate);
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      cancelled = true;
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setCurrency = (newCurr) => {
    if (newCurr !== 'USD' && newCurr !== 'UZS') return;
    setCurrencyState(newCurr);
    try {
      localStorage.setItem('optom_currency', newCurr);
      window.dispatchEvent(new CustomEvent('optom_currency_change', { detail: newCurr }));
    } catch (_) {}
  };

  const toggleCurrency = () => {
    setCurrency(currency === 'UZS' ? 'USD' : 'UZS');
  };

  const formatPrice = useCallback((amountInUzs, options = {}) => {
    const num = Number(amountInUzs) || 0;
    const targetCurrency = options.currency || currency;
    const showSymbol = options.showSymbol !== false;

    if (targetCurrency === 'USD') {
      const usdValue = num / usdRate;
      const formatted = usdValue.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return showSymbol ? `$ ${formatted}` : formatted;
    } else {
      const formatted = Math.round(num).toLocaleString('uz-UZ');
      const symbol = options.symbol || "so'm";
      return showSymbol ? `${formatted} ${symbol}` : formatted;
    }
  }, [currency, usdRate]);

  const formatSecondaryPrice = useCallback((amountInUzs) => {
    const num = Number(amountInUzs) || 0;
    if (num <= 0) return '';
    if (currency === 'USD') {
      return `≈ ${Math.round(num).toLocaleString('uz-UZ')} so'm`;
    } else {
      const usdValue = num / usdRate;
      const formatted = usdValue.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `≈ $ ${formatted}`;
    }
  }, [currency, usdRate]);

  const convertPrice = useCallback((amountInUzs, targetCurrency = currency) => {
    const num = Number(amountInUzs) || 0;
    if (targetCurrency === 'USD') {
      const val = num / usdRate;
      return {
        value: val,
        raw: val,
        symbol: '$',
        currency: 'USD',
        formatted: `$ ${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      };
    }
    return {
      value: num,
      raw: num,
      symbol: "so'm",
      currency: 'UZS',
      formatted: `${Math.round(num).toLocaleString('uz-UZ')} so'm`
    };
  }, [currency, usdRate]);

  const currentCurrencyObj = CURRENCIES.find(c => c.code === currency) || CURRENCIES[0];

  return (
    <CurrencyContext.Provider value={{
      currency,
      setCurrency,
      toggleCurrency,
      usdRate,
      usdRateDate,
      usdRateSource,
      setUsdRate: setUsdRateState,
      formatPrice,
      formatSecondaryPrice,
      convertPrice,
      currencies: CURRENCIES,
      currentCurrencyObj
    }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) {
    return {
      currency: 'UZS',
      setCurrency: () => {},
      toggleCurrency: () => {},
      usdRate: DEFAULT_USD_RATE,
      usdRateDate: null,
      usdRateSource: 'fallback',
      setUsdRate: () => {},
      formatPrice: (amount) => `${Number(amount || 0).toLocaleString('uz-UZ')} so'm`,
      formatSecondaryPrice: () => '',
      convertPrice: (amount) => ({
        value: Number(amount || 0),
        raw: Number(amount || 0),
        symbol: "so'm",
        currency: 'UZS',
        formatted: `${Number(amount || 0).toLocaleString('uz-UZ')} so'm`
      }),
      currencies: CURRENCIES,
      currentCurrencyObj: CURRENCIES[0]
    };
  }
  return context;
}
