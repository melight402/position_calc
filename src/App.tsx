import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { BinanceSymbolData, AppPreferences, Language, ThemeMode } from './types';
import { fetchBinanceFuturesData, ApiConnectionState } from './services/binanceApi';
import { FALLBACK_PAIRS } from './data/fallbackPairs';
import { calculatePosition, getDefaultStopLossPrice } from './utils/calculator';
import { Header } from './components/Header';
import { PriceChart } from './components/PriceChart';
import { PairSelector } from './components/PairSelector';
import { RiskSettings } from './components/RiskSettings';
import { PositionResultCard } from './components/PositionResultCard';
import { ComparisonCard } from './components/ComparisonCard';
import { TradePlanCard } from './components/TradePlanCard';
import { getTranslations } from './i18n';

const STORAGE_KEY = 'binance_futures_calc_prefs_v3';

interface InitialPrefs {
  symbol: string;
  riskAmount: number;
  isManualMode: boolean;
  manualPrice: number;
  manualVolatility: number;
  language: Language;
  theme: ThemeMode;
}

function loadInitialPreferences(): InitialPrefs {
  const defaults: InitialPrefs = {
    symbol: 'ETHUSDT',
    riskAmount: 10,
    isManualMode: false,
    manualPrice: 100,
    manualVolatility: 20,
    language: 'ru',
    theme: 'dark',
  };

  try {
    const saved =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('binance_futures_calc_prefs_v2');
    if (!saved) return defaults;

    const prefs: Partial<AppPreferences> = JSON.parse(saved);
    return {
      symbol: typeof prefs.symbol === 'string' && prefs.symbol ? prefs.symbol : defaults.symbol,
      riskAmount:
        typeof prefs.riskAmount === 'number' && prefs.riskAmount > 0
          ? prefs.riskAmount
          : defaults.riskAmount,
      isManualMode: Boolean(prefs.isManualMode),
      manualPrice:
        typeof prefs.manualPrice === 'number' && prefs.manualPrice > 0
          ? prefs.manualPrice
          : defaults.manualPrice,
      manualVolatility:
        typeof prefs.manualVolatility === 'number' && !isNaN(prefs.manualVolatility)
          ? Math.max(0, Math.min(100, prefs.manualVolatility))
          : defaults.manualVolatility,
      language: prefs.language === 'en' ? 'en' : 'ru',
      theme: prefs.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return defaults;
  }
}

function inferManualPrecision(price: number, rawText?: string): number {
  let typedDecimals = 0;
  if (rawText) {
    const normalized = rawText.replace(',', '.');
    const dotIdx = normalized.indexOf('.');
    if (dotIdx !== -1) {
      typedDecimals = normalized.slice(dotIdx + 1).length;
    }
  }

  let magnitudeDecimals = 2;
  if (price > 0) {
    if (price < 0.0001) magnitudeDecimals = 8;
    else if (price < 0.001) magnitudeDecimals = 6;
    else if (price < 0.1) magnitudeDecimals = 4;
    else if (price < 10) magnitudeDecimals = 3;
  }

  return Math.max(2, Math.min(8, Math.max(typedDecimals, magnitudeDecimals)));
}

export default function App() {
  const [initialPrefs] = useState<InitialPrefs>(loadInitialPreferences);

  const [language, setLanguage] = useState<Language>(initialPrefs.language);
  const [theme, setTheme] = useState<ThemeMode>(initialPrefs.theme);

  const [isManualMode, setIsManualMode] = useState<boolean>(initialPrefs.isManualMode);
  const [manualPrice, setManualPrice] = useState<number>(initialPrefs.manualPrice);
  const [manualPriceRaw, setManualPriceRaw] = useState<string>(() =>
    String(initialPrefs.manualPrice)
  );
  const [manualVolatility, setManualVolatility] = useState<number>(
    initialPrefs.manualVolatility
  );

  const [allPairs, setAllPairs] = useState<Record<string, BinanceSymbolData>>(FALLBACK_PAIRS);
  const [selectedSymbol, setSelectedSymbol] = useState<string>(initialPrefs.symbol);
  const [apiStatus, setApiStatus] = useState<ApiConnectionState>('loading');
  const [statusMessage, setStatusMessage] = useState<string>('Загрузка данных...');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // User Inputs: Stop-Loss Price & Risk in USDT
  const [riskAmount, setRiskAmount] = useState<number>(initialPrefs.riskAmount);
  const [stopLossPrice, setStopLossPrice] = useState<number>(() => {
    if (initialPrefs.isManualMode) {
      const p = inferManualPrecision(initialPrefs.manualPrice);
      return Number(initialPrefs.manualPrice.toFixed(p));
    }
    const startPair = FALLBACK_PAIRS[initialPrefs.symbol] || FALLBACK_PAIRS['ETHUSDT'];
    return getDefaultStopLossPrice(startPair);
  });
  const [hasCustomStop, setHasCustomStop] = useState<boolean>(false);

  const hasLoadedMarketDataRef = useRef<boolean>(false);
  const t = getTranslations(language);

  // Sync theme & language attributes on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.lang = language;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme, language]);

  // Save preferences to localStorage whenever settings change
  useEffect(() => {
    try {
      const prefs: AppPreferences = {
        symbol: selectedSymbol,
        riskAmount,
        isManualMode,
        manualPrice: manualPrice > 0 ? manualPrice : 100,
        manualVolatility,
        language,
        theme,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore
    }
  }, [selectedSymbol, riskAmount, isManualMode, manualPrice, manualVolatility, language, theme]);

  // Fetch Binance Futures Data
  const loadMarketData = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await fetchBinanceFuturesData();
      setAllPairs(result.data);
      setApiStatus(result.status);
      setStatusMessage(result.message);

      // Validate selected symbol exists in data
      setSelectedSymbol((prev) => {
        if (result.data[prev]) return prev;
        if (result.data['ETHUSDT']) return 'ETHUSDT';
        if (result.data['BTCUSDT']) return 'BTCUSDT';
        const firstKey = Object.keys(result.data)[0];
        return firstKey || 'ETHUSDT';
      });
    } catch {
      setApiStatus('fallback');
      setStatusMessage('Ошибка подключения к сети, используются кэшированные данные');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Only fetch Binance API when toggle is OFF (and only once on entry unless manually refreshed)
  useEffect(() => {
    if (!isManualMode && !hasLoadedMarketDataRef.current) {
      hasLoadedMarketDataRef.current = true;
      loadMarketData();
    }
  }, [isManualMode, loadMarketData]);

  const apiPair = useMemo(() => {
    return (
      allPairs[selectedSymbol] ||
      FALLBACK_PAIRS[selectedSymbol] ||
      Object.values(allPairs)[0] ||
      FALLBACK_PAIRS['ETHUSDT']
    );
  }, [allPairs, selectedSymbol]);

  const manualPair = useMemo<BinanceSymbolData>(() => {
    const precision = inferManualPrecision(manualPrice, manualPriceRaw);
    const tick = Math.pow(10, -precision);
    const safePrice = manualPrice > 0 ? manualPrice : 0;
    return {
      symbol: 'MANUAL',
      baseAsset: language === 'en' ? 'COINS' : 'МОНЕТ',
      quoteAsset: 'USDT',
      price: safePrice,
      high: safePrice * (1 + manualVolatility / 200),
      low: safePrice * Math.max(0, 1 - manualVolatility / 200),
      priceChangePercent: 0,
      volRangePercent: manualVolatility,
      quoteVolume: 0,
      tickSize: tick,
      stepSize: 0.0001,
      quantityPrecision: 4,
      pricePrecision: precision,
    };
  }, [manualPrice, manualPriceRaw, manualVolatility, language]);

  const currentPair = isManualMode ? manualPair : apiPair;

  // Keep stopLossPrice aligned to current market price until user manually moves/enters a stop price
  useEffect(() => {
    if (!hasCustomStop && currentPair && currentPair.price > 0) {
      setStopLossPrice(getDefaultStopLossPrice(currentPair));
    }
  }, [currentPair, hasCustomStop]);

  // Calculation Result
  const calculationResult = useMemo(() => {
    if (!currentPair) return null;
    return calculatePosition({
      pair: currentPair,
      stopLossPrice,
      riskAmount,
      isManualMode,
      language,
    });
  }, [currentPair, stopLossPrice, riskAmount, isManualMode, language]);

  const handleSelectPair = (sym: string) => {
    setSelectedSymbol(sym);
    setHasCustomStop(false);
    const nextPair = allPairs[sym] || FALLBACK_PAIRS[sym];
    if (nextPair) {
      setStopLossPrice(getDefaultStopLossPrice(nextPair));
    }
  };

  const handleToggleManualMode = (enabled: boolean) => {
    setIsManualMode(enabled);
    setHasCustomStop(false);
    if (enabled) {
      const p = inferManualPrecision(manualPrice, manualPriceRaw);
      setStopLossPrice(manualPrice > 0 ? Number(manualPrice.toFixed(p)) : 0);
    } else if (apiPair) {
      setStopLossPrice(getDefaultStopLossPrice(apiPair));
    }
  };

  const handleManualPriceChange = (price: number, rawText: string) => {
    setManualPrice(price);
    setManualPriceRaw(rawText);
    if (!hasCustomStop && price > 0) {
      const p = inferManualPrecision(price, rawText);
      setStopLossPrice(Number(price.toFixed(p)));
    }
  };

  const handleStopLossPriceChange = (val: number) => {
    setHasCustomStop(true);
    setStopLossPrice(val);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-main)] p-3 sm:p-6 lg:p-8 flex flex-col justify-between overflow-x-hidden transition-colors duration-200">
      <div className="max-w-6xl mx-auto w-full space-y-6">
        {/* Header */}
        <Header
          status={apiStatus}
          statusMessage={statusMessage}
          pairsCount={Object.keys(allPairs).length}
          isLoading={isLoading}
          onRefresh={loadMarketData}
          isManualMode={isManualMode}
          language={language}
          onLanguageChange={setLanguage}
          theme={theme}
          onThemeChange={setTheme}
        />

        {/* Full-width Chart above Block 1 (hidden in manual mode) */}
        {!isManualMode && currentPair && (
          <PriceChart
            pair={currentPair}
            allPairs={allPairs}
            onSelectPair={handleSelectPair}
            calc={calculationResult}
            language={language}
            theme={theme}
          />
        )}

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT COLUMN: Pair Selection / Manual Inputs, & Minimal 2-Field Controls */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[var(--bg-card)] rounded-2xl p-5 sm:p-6 space-y-5 border border-[var(--border-main)] shadow-xl">
              <PairSelector
                selectedPair={currentPair}
                allPairs={allPairs}
                onSelectPair={handleSelectPair}
                isManualMode={isManualMode}
                onToggleManualMode={handleToggleManualMode}
                manualPrice={manualPrice}
                onManualPriceChange={handleManualPriceChange}
                manualVolatility={manualVolatility}
                onManualVolatilityChange={setManualVolatility}
                language={language}
              />

              <RiskSettings
                pair={currentPair}
                calc={calculationResult!}
                stopLossPrice={stopLossPrice}
                onStopLossPriceChange={handleStopLossPriceChange}
                riskAmount={riskAmount}
                onRiskChange={setRiskAmount}
                isManualMode={isManualMode}
                language={language}
              />
            </div>
          </div>

          {/* RIGHT COLUMN: Calculation Results, BTC/ETH Comparison (API mode) & Trade Execution Plan */}
          <div className="lg:col-span-7 space-y-5">
            {currentPair && calculationResult ? (
              <>
                <PositionResultCard
                  pair={currentPair}
                  calc={calculationResult}
                  riskAmount={riskAmount}
                  isManualMode={isManualMode}
                  language={language}
                />

                {!isManualMode && (
                  <ComparisonCard
                    pair={currentPair}
                    calc={calculationResult}
                    riskAmount={riskAmount}
                    language={language}
                    theme={theme}
                  />
                )}

                <TradePlanCard
                  pair={currentPair}
                  calc={calculationResult}
                  riskAmount={riskAmount}
                  isManualMode={isManualMode}
                  language={language}
                />
              </>
            ) : (
              <div className="bg-[var(--bg-card)] rounded-2xl p-8 text-center text-[var(--text-muted)] border border-[var(--border-main)]">
                {t.chartLoading}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
