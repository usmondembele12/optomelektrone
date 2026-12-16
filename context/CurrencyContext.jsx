"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export const CURRENCIES = [
  { code: 'UZS', symbol: "so'm", label: "SO'M", short: "SO'M", name: "O'zbek so'mi", flag: '🇺🇿' },
  { code: 'USD', symbol: '$', label: 'USD ($)', short: 'USD $', name: 'AQSH Dollari', flag: '🇺🇸' }
];

export const DEFAULT_USD_RATE = 12850;

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const [currency, setCurrencyState] = useState('UZS');
  const [usdRate, setUsdRateState] = useState(DEFAULT_USD_RATE);
  const [usdRateDate, setUsdRateDate] = useState(null);
  const [usdRateSource, setUsdRateSource] = useState('cbu');

  useEffect(() => {
    // 1. Read persisted currency from localStorage
    try {
      const saved = localStorage.getItem('optom_currency');
      if (saved === 'USD' || saved === 'UZS') {
        setCurrencyState(saved);
      }
    } catch (_) {}

    // 2. Fetch live daily dollar rate from /api/settings (which syncs with CBU.uz)
    const fetchLiveRate = async () => {
      try {
        const res = await fetch('/api/settings', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.usdRate && Number(data.usdRate) > 0) {
            setUsdRateState(Number(data.usdRate));
            setUsdRateDate(data.usdRateDate || null);
            setUsdRateSource(data.usdRateSource || 'cbu');
            if (data.usdRateSource !== 'fallback') {
              return;
            }
          }
        }
      } catch (_) {}

      // Secondary fallback: try CBU directly in browser if backend returned fallback
      try {
        const cbuRes = await fetch('https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/');
        if (cbuRes.ok) {
          const cbuData = await cbuRes.json();
          const entry = Array.isArray(cbuData) ? cbuData[0] : null;
          const rate = Number(entry && entry.Rate);
          if (Number.isFinite(rate) && rate > 1000) {
            setUsdRateState(Math.round(rate));
            setUsdRateDate(entry.Date || null);
            setUsdRateSource('cbu');
          }
        }
      } catch (_) {}
    };

    fetchLiveRate();
    const intervalId = setInterval(fetchLiveRate, 30 * 60 * 1000);
    window.addEventListener('focus', fetchLiveRate);

    // 3. Listen to cross-tab storage changes
    const handleStorage = (e) => {
      if (e.key === 'optom_currency' && (e.newValue === 'USD' || e.newValue === 'UZS')) {
        setCurrencyState(e.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', fetchLiveRate);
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
