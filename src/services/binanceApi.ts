import { BinanceSymbolData, CandleDataPoint, ChartTimeframe } from '../types';
import { FALLBACK_PAIRS } from '../data/fallbackPairs';

interface PriceFilter {
  filterType: 'PRICE_FILTER';
  tickSize: string;
}

interface LotSizeFilter {
  filterType: 'LOT_SIZE';
  stepSize: string;
}

type SymbolFilter = PriceFilter | LotSizeFilter | { filterType: string };

interface BinanceSymbolInfo {
  symbol: string;
  quoteAsset: string;
  status: string;
  filters: SymbolFilter[];
  quantityPrecision: number;
  pricePrecision: number;
}

interface BinanceTicker24hr {
  symbol: string;
  lastPrice: string;
  highPrice: string;
  lowPrice: string;
  priceChangePercent: string;
  quoteVolume: string;
}

export type ApiConnectionState = 'loading' | 'live' | 'fallback' | 'error';

export async function fetchBinanceFuturesData(): Promise<{
  data: Record<string, BinanceSymbolData>;
  status: ApiConnectionState;
  source: 'api-proxy' | 'api-direct' | 'fallback';
  message: string;
}> {
  // Candidate endpoints: First Vite proxy, then direct Binance FAPI
  const endpoints = [
    {
      type: 'api-proxy' as const,
      infoUrl: '/api/binance/fapi/v1/exchangeInfo',
      tickerUrl: '/api/binance/fapi/v1/ticker/24hr',
    },
    {
      type: 'api-direct' as const,
      infoUrl: 'https://fapi.binance.com/fapi/v1/exchangeInfo',
      tickerUrl: 'https://fapi.binance.com/fapi/v1/ticker/24hr',
    },
  ];

  for (const ep of endpoints) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7000);

      const [infoRes, tickerRes] = await Promise.all([
        fetch(ep.infoUrl, { signal: controller.signal }),
        fetch(ep.tickerUrl, { signal: controller.signal }),
      ]);

      clearTimeout(timeoutId);

      if (!infoRes.ok || !tickerRes.ok) {
        continue;
      }

      const infoData = await infoRes.json();
      const tickerData: BinanceTicker24hr[] = await tickerRes.json();

      const symbolFilterMap: Record<
        string,
        {
          tickSize: number;
          stepSize: number;
          quantityPrecision: number;
          pricePrecision: number;
        }
      > = {};

      if (infoData && Array.isArray(infoData.symbols)) {
        infoData.symbols.forEach((s: BinanceSymbolInfo) => {
          if (s.quoteAsset === 'USDT' && s.status === 'TRADING') {
            let tickSize = '0.01';
            let stepSize = '0.001';

            const priceFilter = s.filters.find(
              (f): f is PriceFilter => f.filterType === 'PRICE_FILTER'
            );
            if (priceFilter && priceFilter.tickSize) {
              tickSize = priceFilter.tickSize;
            }

            const lotSizeFilter = s.filters.find(
              (f): f is LotSizeFilter => f.filterType === 'LOT_SIZE'
            );
            if (lotSizeFilter && lotSizeFilter.stepSize) {
              stepSize = lotSizeFilter.stepSize;
            }

            symbolFilterMap[s.symbol] = {
              tickSize: Math.max(0.00000001, parseFloat(tickSize) || 0.01),
              stepSize: Math.max(0.00000001, parseFloat(stepSize) || 0.001),
              quantityPrecision: s.quantityPrecision ?? 2,
              pricePrecision: s.pricePrecision ?? 2,
            };
          }
        });
      }

      const parsedPairs: Record<string, BinanceSymbolData> = {};

      if (Array.isArray(tickerData)) {
        tickerData.forEach((t) => {
          const sym = t.symbol;
          const meta = symbolFilterMap[sym];
          if (meta) {
            const lastPrice = parseFloat(t.lastPrice) || 0;
            const highPrice = parseFloat(t.highPrice) || 0;
            const lowPrice = parseFloat(t.lowPrice) || 0;
            const changePercent = parseFloat(t.priceChangePercent) || 0;
            const quoteVolume = parseFloat(t.quoteVolume) || 0;

            let volRange = 0;
            if (lastPrice > 0 && highPrice >= lowPrice) {
              volRange = ((highPrice - lowPrice) / lastPrice) * 100;
            }

            parsedPairs[sym] = {
              symbol: sym,
              baseAsset: sym.replace('USDT', ''),
              quoteAsset: 'USDT',
              price: lastPrice,
              high: highPrice,
              low: lowPrice,
              priceChangePercent: changePercent,
              volRangePercent: volRange,
              quoteVolume,
              tickSize: meta.tickSize,
              stepSize: meta.stepSize,
              quantityPrecision: meta.quantityPrecision,
              pricePrecision: meta.pricePrecision,
            };
          }
        });
      }

      if (Object.keys(parsedPairs).length > 10) {
        return {
          data: parsedPairs,
          status: 'live',
          source: ep.type,
          message: `Подключено к Binance Live API (${Object.keys(parsedPairs).length} пар)`,
        };
      }
    } catch {
      // try next endpoint
      continue;
    }
  }

  // If live fetches fail, fall back to robust pre-built dataset
  return {
    data: FALLBACK_PAIRS,
    status: 'fallback',
    source: 'fallback',
    message: 'Используются кэшированные данные (автономный режим)',
  };
}

export function formatPrice(price: number, precision?: number): string {
  if (isNaN(price)) return '0.00';
  if (precision !== undefined) {
    return price.toFixed(precision);
  }
  if (price < 0.0001) return price.toFixed(8);
  if (price < 0.01) return price.toFixed(6);
  if (price < 1) return price.toFixed(4);
  if (price < 10) return price.toFixed(3);
  return price.toFixed(2);
}

export function formatUsdt(val: number): string {
  if (isNaN(val) || val <= 0) return '0.00';
  if (val >= 1000000) return (val / 1000000).toFixed(2) + 'M';
  if (val >= 10000) {
    return val.toLocaleString('ru-RU', { maximumFractionDigits: 0 });
  }
  return val.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatQuantity(qty: number, stepSize: number, precision?: number): string {
  if (isNaN(qty) || qty <= 0) return '0';
  // Round to nearest stepSize without floating-point precision loss
  let rounded = qty;
  if (stepSize > 0) {
    rounded = Math.floor(qty / stepSize + 1e-9) * stepSize;
  }
  if (precision !== undefined && precision >= 0) {
    return rounded.toFixed(precision);
  }
  if (rounded >= 1000000) return (rounded / 1000000).toFixed(2) + 'M';
  return rounded.toLocaleString('ru-RU', { maximumFractionDigits: 4 });
}

export function formatRisk(amount: number): string {
  if (isNaN(amount) || amount <= 0) return '0.00';
  if (amount < 0.1) {
    const formatted = amount.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
    return formatted || amount.toFixed(2);
  }
  if (amount < 1) return amount.toFixed(2);
  if (amount % 1 === 0) return amount.toFixed(0);
  return amount.toFixed(2);
}

export function formatVolumeCompact(volume: number): string {
  if (isNaN(volume) || volume <= 0) return '0 $';
  if (volume >= 1_000_000_000) return `${(volume / 1_000_000_000).toFixed(2)}B $`;
  if (volume >= 1_000_000) return `${(volume / 1_000_000).toFixed(1)}M $`;
  if (volume >= 1_000) return `${(volume / 1_000).toFixed(0)}K $`;
  return `${volume.toFixed(0)} $`;
}

const INTERVAL_SECONDS: Record<ChartTimeframe, number> = {
  '1m': 60,
  '3m': 180,
  '5m': 300,
  '15m': 900,
  '30m': 1800,
  '1h': 3600,
  '2h': 7200,
  '4h': 14400,
  '12h': 43200,
  '1d': 86400,
  '1w': 604800,
  '1M': 2592000,
};

function generateFallbackKlines(
  pair: BinanceSymbolData,
  interval: ChartTimeframe,
  count = 200
): CandleDataPoint[] {
  const stepSec = INTERVAL_SECONDS[interval] || 3600;
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedEnd = nowSec - (nowSec % stepSec);
  const targetClose = pair.price > 0 ? pair.price : 100;
  const volFrac = Math.max(0.005, (pair.volRangePercent || 5) / 100);
  const candleVol = (volFrac / 6) * Math.sqrt(stepSec / 3600);

  // Build backwards from targetClose so last candle lands at current price
  const points: CandleDataPoint[] = [];
  let price = targetClose;
  let seed = pair.symbol.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const time = alignedEnd - i * stepSec;
    const close = price;
    const change = (nextRand() - 0.49) * candleVol * close;
    const open = Math.max(0.00000001, close - change);
    const wickUp = nextRand() * candleVol * 0.6 * close;
    const wickDown = nextRand() * candleVol * 0.6 * close;
    const high = Math.max(open, close) + wickUp;
    const low = Math.max(0.00000001, Math.min(open, close) - wickDown);
    const baseVol = (pair.quoteVolume || 100_000_000) / 100;
    const volume = baseVol * (0.4 + nextRand() * 1.4);

    points.push({ time, open, high, low, close, volume });
    price = open;
  }

  return points.reverse();
}

export async function fetchBinanceKlines(
  pair: BinanceSymbolData,
  interval: ChartTimeframe,
  limit = 300
): Promise<{ candles: CandleDataPoint[]; isLive: boolean }> {
  const query = `symbol=${encodeURIComponent(pair.symbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}`;
  const urls = [
    `/api/binance/fapi/v1/klines?${query}`,
    `https://fapi.binance.com/fapi/v1/klines?${query}`,
  ];

  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!res.ok) continue;
      const raw = await res.json();
      if (!Array.isArray(raw) || raw.length === 0) continue;

      const candles: CandleDataPoint[] = [];
      let prevTime = -1;

      for (const row of raw) {
        if (!Array.isArray(row) || row.length < 6) continue;
        const time = Math.floor(Number(row[0]) / 1000);
        if (time <= prevTime || isNaN(time)) continue;
        prevTime = time;

        const open = parseFloat(row[1]);
        const high = parseFloat(row[2]);
        const low = parseFloat(row[3]);
        const close = parseFloat(row[4]);
        const volume = parseFloat(row[7]) || parseFloat(row[5]) || 0;

        if ([open, high, low, close].some((v) => isNaN(v) || v <= 0)) continue;

        candles.push({ time, open, high, low, close, volume });
      }

      if (candles.length > 0) {
        return { candles, isLive: true };
      }
    } catch {
      continue;
    }
  }

  return {
    candles: generateFallbackKlines(pair, interval),
    isLive: false,
  };
}

export interface BtcCorrelationResult {
  correlationPct: number;
  sampleSize: number;
  isLive: boolean;
}

const CORR_CACHE_TTL_MS = 60_000;
let btcKlinesCache: { candles: CandleDataPoint[]; isLive: boolean; fetchedAt: number } | null = null;
const correlationCache = new Map<string, BtcCorrelationResult & { fetchedAt: number }>();

function computePearsonReturnCorrelation(
  coinCandles: CandleDataPoint[],
  btcCandles: CandleDataPoint[]
): { correlationPct: number; sampleSize: number } | null {
  if (coinCandles.length < 10 || btcCandles.length < 10) return null;

  const btcReturns = new Map<number, number>();
  for (let i = 1; i < btcCandles.length; i++) {
    const prev = btcCandles[i - 1].close;
    const curr = btcCandles[i].close;
    if (prev > 0 && curr > 0) {
      btcReturns.set(btcCandles[i].time, (curr - prev) / prev);
    }
  }

  const xs: number[] = [];
  const ys: number[] = [];

  for (let i = 1; i < coinCandles.length; i++) {
    const prev = coinCandles[i - 1].close;
    const curr = coinCandles[i].close;
    const btcRet = btcReturns.get(coinCandles[i].time);
    if (btcRet !== undefined && prev > 0 && curr > 0) {
      xs.push((curr - prev) / prev);
      ys.push(btcRet);
    }
  }

  const n = xs.length;
  if (n < 8) return null;

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }

  const denom = Math.sqrt(varX * varY);
  if (denom <= 1e-12) return null;

  const r = Math.max(-1, Math.min(1, cov / denom));
  return {
    correlationPct: Math.round(r * 100),
    sampleSize: n,
  };
}

export async function fetchBtcCorrelation(
  pair: BinanceSymbolData,
  btcPair?: BinanceSymbolData
): Promise<BtcCorrelationResult | null> {
  if (!pair?.symbol) return null;
  if (pair.symbol === 'BTCUSDT') {
    return { correlationPct: 100, sampleSize: 96, isLive: true };
  }

  const now = Date.now();
  const cached = correlationCache.get(pair.symbol);
  if (cached && now - cached.fetchedAt < CORR_CACHE_TTL_MS) {
    return {
      correlationPct: cached.correlationPct,
      sampleSize: cached.sampleSize,
      isLive: cached.isLive,
    };
  }

  const btcSymbolData: BinanceSymbolData = btcPair || {
    symbol: 'BTCUSDT',
    baseAsset: 'BTC',
    quoteAsset: 'USDT',
    price: 95000,
    high: 96000,
    low: 94000,
    priceChangePercent: 0,
    volRangePercent: 2.5,
    quoteVolume: 10_000_000_000,
    tickSize: 0.1,
    stepSize: 0.001,
    quantityPrecision: 3,
    pricePrecision: 1,
  };

  const btcPromise =
    btcKlinesCache && now - btcKlinesCache.fetchedAt < CORR_CACHE_TTL_MS
      ? Promise.resolve({ candles: btcKlinesCache.candles, isLive: btcKlinesCache.isLive })
      : fetchBinanceKlines(btcSymbolData, '15m', 96).then((res) => {
          btcKlinesCache = { candles: res.candles, isLive: res.isLive, fetchedAt: Date.now() };
          return res;
        });

  const [coinRes, btcRes] = await Promise.all([
    fetchBinanceKlines(pair, '15m', 96),
    btcPromise,
  ]);

  const stats = computePearsonReturnCorrelation(coinRes.candles, btcRes.candles);
  if (!stats) return null;

  const result: BtcCorrelationResult = {
    correlationPct: stats.correlationPct,
    sampleSize: stats.sampleSize,
    isLive: coinRes.isLive && btcRes.isLive,
  };
  correlationCache.set(pair.symbol, { ...result, fetchedAt: Date.now() });
  return result;
}


