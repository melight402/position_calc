export interface BinanceSymbolData {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  price: number;
  high: number;
  low: number;
  priceChangePercent: number;
  volRangePercent: number;
  quoteVolume: number;
  tickSize: number;
  stepSize: number;
  quantityPrecision: number;
  pricePrecision: number;
}

export type TradeDirection = 'LONG' | 'SHORT';

export interface CalculationResult {
  isValid: boolean;
  direction: TradeDirection;
  effectiveStopPercent: number;
  positionSizeUsdt: number;
  stopDistDollars: number;
  ticksCount: number;
  coinQty: number;
  formattedCoinQty: string;
  entryPrice: number;
  stopLossPrice: number;
  tp1Price: number;
  tp2Price: number;
  tp3Price: number;
  recommendedLeverageMax: number;
  riskCategory: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  warningMessage: string;
}

export type Language = 'ru' | 'en';
export type ThemeMode = 'dark' | 'light';

export interface AppPreferences {
  symbol: string;
  riskAmount: number;
  isManualMode?: boolean;
  manualPrice?: number;
  manualVolatility?: number;
  language?: Language;
  theme?: ThemeMode;
}

export type ChartTimeframe =
  | '1m'
  | '3m'
  | '5m'
  | '15m'
  | '30m'
  | '1h'
  | '2h'
  | '4h'
  | '12h'
  | '1d'
  | '1w'
  | '1M';

export interface CandleDataPoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type DrawingTool =
  | 'cursor'
  | 'hline'
  | 'hray'
  | 'trendline'
  | 'range'
  | 'eraser';

export interface ChartPoint {
  time: number;
  price: number;
}

export interface HLineDrawing {
  id: string;
  type: 'hline';
  price: number;
  color: string;
}

export interface HRayDrawing {
  id: string;
  type: 'hray';
  p1: ChartPoint;
  color: string;
}

export interface TrendLineDrawing {
  id: string;
  type: 'trendline';
  p1: ChartPoint;
  p2: ChartPoint;
  color: string;
}

export interface RangeDrawing {
  id: string;
  type: 'range';
  p1: ChartPoint;
  p2: ChartPoint;
}

export type ChartDrawing =
  | HLineDrawing
  | HRayDrawing
  | TrendLineDrawing
  | RangeDrawing;

