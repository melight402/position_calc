import {
  type IChartApi,
  type ISeriesApi,
  type Logical,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  CandleDataPoint,
  ChartDrawing,
  ChartPoint,
  ChartTimeframe,
} from '../types';

export function getTimeframeSeconds(tf: ChartTimeframe): number {
  switch (tf) {
    case '1m':
      return 60;
    case '3m':
      return 180;
    case '5m':
      return 300;
    case '15m':
      return 900;
    case '30m':
      return 1800;
    case '1h':
      return 3600;
    case '2h':
      return 7200;
    case '4h':
      return 14400;
    case '12h':
      return 43200;
    case '1d':
      return 86400;
    case '1w':
      return 604800;
    case '1M':
      return 2592000;
  }
}

function getCandleStepSeconds(candles: CandleDataPoint[], tf: ChartTimeframe): number {
  if (candles.length >= 2) {
    const lastDiff = candles[candles.length - 1].time - candles[candles.length - 2].time;
    if (lastDiff > 0) return lastDiff;
  }
  return getTimeframeSeconds(tf);
}

/**
 * Converts a pixel position (x, y) inside the plot area into a { time, price } ChartPoint,
 * extrapolating cleanly into future/past whitespace via logical coordinates when outside bars.
 */
export function pixelToChartPoint(
  x: number,
  y: number,
  chart: IChartApi,
  series: ISeriesApi<'Candlestick'>,
  candles: CandleDataPoint[],
  timeframe: ChartTimeframe
): ChartPoint | null {
  const price = series.coordinateToPrice(y);
  if (price === null || !Number.isFinite(price)) return null;

  const timeScale = chart.timeScale();
  const directTime = timeScale.coordinateToTime(x);
  if (typeof directTime === 'number' && Number.isFinite(directTime)) {
    return { time: directTime, price };
  }

  const logical = timeScale.coordinateToLogical(x);
  if (logical === null || !Number.isFinite(logical) || candles.length === 0) {
    return null;
  }

  const step = getCandleStepSeconds(candles, timeframe);
  const lastIdx = candles.length - 1;
  if (logical >= lastIdx) {
    const time = Math.round(candles[lastIdx].time + (logical - lastIdx) * step);
    return { time, price };
  }
  if (logical <= 0) {
    const time = Math.round(candles[0].time + logical * step);
    return { time, price };
  }

  const floorIdx = Math.floor(logical);
  const frac = logical - floorIdx;
  const t0 = candles[floorIdx].time;
  const t1 = candles[Math.min(lastIdx, floorIdx + 1)].time;
  const time = Math.round(t0 + frac * (t1 - t0));
  return { time, price };
}

/**
 * Converts a UNIX timestamp (in seconds) into an X pixel coordinate,
 * falling back to logical index interpolation when in whitespace or between bars.
 */
export function timeToPixelX(
  time: number,
  chart: IChartApi,
  candles: CandleDataPoint[],
  timeframe: ChartTimeframe
): number | null {
  const timeScale = chart.timeScale();
  const directX = timeScale.timeToCoordinate(time as UTCTimestamp);
  if (directX !== null && Number.isFinite(directX)) {
    return directX;
  }

  if (candles.length === 0) return null;

  const step = getCandleStepSeconds(candles, timeframe);
  const lastIdx = candles.length - 1;
  let logical: number;

  if (time <= candles[0].time) {
    logical = (time - candles[0].time) / step;
  } else if (time >= candles[lastIdx].time) {
    logical = lastIdx + (time - candles[lastIdx].time) / step;
  } else {
    // Binary search for surrounding bars
    let lo = 0;
    let hi = lastIdx;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (candles[mid].time <= time) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const span = candles[hi].time - candles[lo].time;
    logical = span > 0 ? lo + (time - candles[lo].time) / span : lo;
  }

  const x = timeScale.logicalToCoordinate(logical as Logical);
  return x !== null && Number.isFinite(x) ? x : null;
}

export function priceToPixelY(
  price: number,
  series: ISeriesApi<'Candlestick'>
): number | null {
  const y = series.priceToCoordinate(price);
  return y !== null && Number.isFinite(y) ? y : null;
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

export interface ProjectedDrawing {
  id: string;
  drawing: ChartDrawing;
  x1?: number;
  y1: number;
  x2?: number;
  y2?: number;
}

export function projectDrawing(
  drawing: ChartDrawing,
  chart: IChartApi,
  series: ISeriesApi<'Candlestick'>,
  candles: CandleDataPoint[],
  timeframe: ChartTimeframe
): ProjectedDrawing | null {
  if (drawing.type === 'hline') {
    const y1 = priceToPixelY(drawing.price, series);
    if (y1 === null) return null;
    return { id: drawing.id, drawing, y1 };
  }

  if (drawing.type === 'hray') {
    const x1 = timeToPixelX(drawing.p1.time, chart, candles, timeframe);
    const y1 = priceToPixelY(drawing.p1.price, series);
    if (x1 === null || y1 === null) return null;
    return { id: drawing.id, drawing, x1, y1 };
  }

  const x1 = timeToPixelX(drawing.p1.time, chart, candles, timeframe);
  const y1 = priceToPixelY(drawing.p1.price, series);
  const x2 = timeToPixelX(drawing.p2.time, chart, candles, timeframe);
  const y2 = priceToPixelY(drawing.p2.price, series);
  if (x1 === null || y1 === null || x2 === null || y2 === null) return null;

  return { id: drawing.id, drawing, x1, y1, x2, y2 };
}

/**
 * Finds the topmost drawing within hitThreshold pixels of (mx, my) for the Eraser tool.
 */
export function hitTestDrawings(
  mx: number,
  my: number,
  projected: ProjectedDrawing[],
  paneWidth: number,
  hitThreshold = 9
): string | null {
  // Check in reverse order so topmost drawing gets picked first
  for (let i = projected.length - 1; i >= 0; i--) {
    const p = projected[i];
    const d = p.drawing;

    if (d.type === 'hline') {
      if (Math.abs(my - p.y1) <= hitThreshold) {
        return d.id;
      }
    } else if (d.type === 'hray' && p.x1 !== undefined) {
      if (mx >= p.x1 - hitThreshold && mx <= paneWidth + hitThreshold) {
        if (Math.abs(my - p.y1) <= hitThreshold) {
          return d.id;
        }
      }
    } else if (
      d.type === 'trendline' &&
      p.x1 !== undefined &&
      p.x2 !== undefined &&
      p.y2 !== undefined
    ) {
      if (distToSegment(mx, my, p.x1, p.y1, p.x2, p.y2) <= hitThreshold) {
        return d.id;
      }
    } else if (
      d.type === 'range' &&
      p.x1 !== undefined &&
      p.x2 !== undefined &&
      p.y2 !== undefined
    ) {
      const minX = Math.min(p.x1, p.x2) - 4;
      const maxX = Math.max(p.x1, p.x2) + 4;
      const minY = Math.min(p.y1, p.y2) - 4;
      const maxY = Math.max(p.y1, p.y2) + 4;
      if (mx >= minX && mx <= maxX && my >= minY && my <= maxY) {
        return d.id;
      }
    }
  }
  return null;
}

export function formatDurationRu(seconds: number, lang: 'ru' | 'en' = 'ru'): string {
  const u =
    lang === 'en'
      ? { s: 's', m: 'm', h: 'h', d: 'd', mo: 'mo' }
      : { s: 'с', m: 'м', h: 'ч', d: 'д', mo: 'мес' };
  const absSec = Math.max(0, Math.round(Math.abs(seconds)));
  if (absSec < 60) return `${absSec}${u.s}`;
  const mins = Math.floor(absSec / 60);
  if (mins < 60) return `${mins}${u.m}`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) {
    return remMins > 0 ? `${hours}${u.h} ${remMins}${u.m}` : `${hours}${u.h}`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  if (days < 30) {
    return remHours > 0 ? `${days}${u.d} ${remHours}${u.h}` : `${days}${u.d}`;
  }
  const months = Math.floor(days / 30);
  const remDays = days % 30;
  return remDays > 0 ? `${months}${u.mo} ${remDays}${u.d}` : `${months}${u.mo}`;
}
