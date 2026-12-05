import { BinanceSymbolData, CalculationResult, Language, TradeDirection } from '../types';
import { formatQuantity } from '../services/binanceApi';

interface CalculatorParams {
  pair: BinanceSymbolData;
  stopLossPrice: number;
  riskAmount: number;
  isManualMode?: boolean;
  language?: Language;
}

export function getDefaultStopLossPrice(pair: BinanceSymbolData): number {
  const price = typeof pair?.price === 'number' && pair.price > 0 ? pair.price : 1;
  const precision =
    typeof pair?.pricePrecision === 'number' && pair.pricePrecision >= 0
      ? pair.pricePrecision
      : 4;

  return Number(price.toFixed(precision));
}

function formatManualQuantity(qty: number): string {
  if (isNaN(qty) || qty <= 0) return '0';
  if (qty >= 1_000_000) return `${(qty / 1_000_000).toFixed(2)}M`;
  if (qty >= 1000) return qty.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  if (qty >= 1) return qty.toLocaleString('ru-RU', { maximumFractionDigits: 4 });
  if (qty >= 0.001) return qty.toFixed(5).replace(/0+$/, '').replace(/\.$/, '');
  return qty.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
}

export function calculatePosition(params: CalculatorParams): CalculationResult {
  const { pair, stopLossPrice, riskAmount, isManualMode = false, language = 'ru' } = params;

  const validRisk = Math.max(0.0001, isNaN(riskAmount) || riskAmount <= 0 ? 10 : riskAmount);
  const entryPrice = typeof pair?.price === 'number' && pair.price > 0 ? pair.price : 0;

  const volRange =
    typeof pair?.volRangePercent === 'number' && !isNaN(pair.volRangePercent)
      ? pair.volRangePercent
      : 5.0;

  const validStop =
    entryPrice > 0 &&
    typeof stopLossPrice === 'number' &&
    !isNaN(stopLossPrice) &&
    stopLossPrice > 0 &&
    Math.abs(stopLossPrice - entryPrice) > 1e-12;

  const direction: TradeDirection = stopLossPrice > entryPrice ? 'SHORT' : 'LONG';
  const stopDistDollars = validStop ? Math.abs(entryPrice - stopLossPrice) : 0;
  const effectiveStopPercent =
    validStop && entryPrice > 0 ? (stopDistDollars / entryPrice) * 100 : 0;

  // Core formula:
  // Coin Qty = Risk ($) / |Entry Price - Stop Price|
  // Position Size (USDT) = Coin Qty * Entry Price
  const rawCoinQty = validStop && stopDistDollars > 0 ? validRisk / stopDistDollars : 0;
  const positionSizeUsdt = rawCoinQty * entryPrice;

  const tickSize = pair?.tickSize && pair.tickSize > 0 ? pair.tickSize : 0.01;
  const ticksCount = validStop ? Math.round(stopDistDollars / tickSize) : 0;

  const formattedCoinQty = validStop
    ? isManualMode
      ? formatManualQuantity(rawCoinQty)
      : formatQuantity(rawCoinQty, pair?.stepSize ?? 0.001, pair?.quantityPrecision ?? 2)
    : '0';

  let tp1Price = 0;
  let tp2Price = 0;
  let tp3Price = 0;

  if (validStop) {
    if (direction === 'LONG') {
      tp1Price = entryPrice + stopDistDollars * 1.5;
      tp2Price = entryPrice + stopDistDollars * 2.0;
      tp3Price = entryPrice + stopDistDollars * 3.0;
    } else {
      tp1Price = Math.max(0, entryPrice - stopDistDollars * 1.5);
      tp2Price = Math.max(0, entryPrice - stopDistDollars * 2.0);
      tp3Price = Math.max(0, entryPrice - stopDistDollars * 3.0);
    }
  }

  const calculatedMaxLev =
    effectiveStopPercent > 0 ? Math.floor(40 / effectiveStopPercent) : 2;
  const recommendedLeverageMax = Math.max(2, Math.min(25, calculatedMaxLev));

  let riskCategory: CalculationResult['riskCategory'] = 'LOW';
  let warningMessage = '';

  if (volRange >= 60) {
    riskCategory = 'EXTREME';
    warningMessage =
      language === 'en'
        ? `Extreme volatility (${volRange.toFixed(1)}% in 24h). Use Isolated margin only and leverage up to ${recommendedLeverageMax}x. High risk of wicks and slippage.`
        : `Экстремальная волатильность (${volRange.toFixed(1)}% за сутки). Рекомендуется использовать только изолированную маржу (Isolated) и плечо не более ${recommendedLeverageMax}x. Высокий риск сквизов и проскальзываний.`;
  } else if (volRange >= 30) {
    riskCategory = 'HIGH';
    warningMessage =
      language === 'en'
        ? `High volatility (${volRange.toFixed(1)}%). Make sure your stop sits beyond a key level and leverage does not exceed ${recommendedLeverageMax}x.`
        : `Высокая волатильность (${volRange.toFixed(1)}%). Убедитесь, что стоп находится за ключевым уровнем, а плечо не превышает ${recommendedLeverageMax}x.`;
  } else if (volRange >= 15) {
    riskCategory = 'MEDIUM';
    warningMessage =
      language === 'en'
        ? `Moderate volatility (${volRange.toFixed(1)}%). Standard trading conditions. Recommended leverage: up to ${recommendedLeverageMax}x.`
        : `Умеренная волатильность (${volRange.toFixed(1)}%). Стандартный режим торговли. Рекомендуемое плечо: до ${recommendedLeverageMax}x.`;
  } else {
    riskCategory = 'LOW';
    warningMessage =
      language === 'en'
        ? `Low volatility (${volRange.toFixed(1)}%). Calm asset with low gap risk. Leverage up to ${recommendedLeverageMax}x is reasonable.`
        : `Низкая волатильность (${volRange.toFixed(1)}%). Спокойный актив с низким риском резких гэпов. Можно использовать плечо до ${recommendedLeverageMax}x.`;
  }

  return {
    isValid: validStop,
    direction,
    effectiveStopPercent,
    positionSizeUsdt,
    stopDistDollars,
    ticksCount,
    coinQty: rawCoinQty,
    formattedCoinQty,
    entryPrice,
    stopLossPrice: validStop ? stopLossPrice : 0,
    tp1Price,
    tp2Price,
    tp3Price,
    recommendedLeverageMax,
    riskCategory,
    warningMessage,
  };
}
