import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type IPriceLine,
  type UTCTimestamp,
  type CandlestickData,
  type HistogramData,
} from 'lightweight-charts';
import {
  CandlestickChart,
  Maximize2,
  Minimize2,
  RotateCcw,
  Eye,
  EyeOff,
  RefreshCw,
  MousePointer2,
  Eraser,
  Trash2,
  ChevronDown,
} from 'lucide-react';
import {
  BinanceSymbolData,
  CalculationResult,
  CandleDataPoint,
  ChartDrawing,
  ChartPoint,
  ChartTimeframe,
  DrawingTool,
  Language,
  ThemeMode,
} from '../types';
import {
  fetchBinanceKlines,
  formatPrice,
  formatVolumeCompact,
} from '../services/binanceApi';
import {
  formatDurationRu,
  getTimeframeSeconds,
  hitTestDrawings,
  pixelToChartPoint,
  projectDrawing,
  type ProjectedDrawing,
} from '../utils/chartDrawings';
import { getTranslations } from '../i18n';
import { PairDropdown } from './PairDropdown';

interface PriceChartProps {
  pair: BinanceSymbolData;
  allPairs: Record<string, BinanceSymbolData>;
  onSelectPair: (symbol: string) => void;
  calc: CalculationResult | null;
  language: Language;
  theme: ThemeMode;
}

const TIMEFRAMES: { id: ChartTimeframe; labelRu: string; labelEn: string }[] = [
  { id: '1m', labelRu: '1м', labelEn: '1m' },
  { id: '3m', labelRu: '3м', labelEn: '3m' },
  { id: '5m', labelRu: '5м', labelEn: '5m' },
  { id: '15m', labelRu: '15м', labelEn: '15m' },
  { id: '30m', labelRu: '30м', labelEn: '30m' },
  { id: '1h', labelRu: '1ч', labelEn: '1h' },
  { id: '2h', labelRu: '2ч', labelEn: '2h' },
  { id: '4h', labelRu: '4ч', labelEn: '4h' },
  { id: '12h', labelRu: '12ч', labelEn: '12h' },
  { id: '1d', labelRu: '1д', labelEn: '1d' },
  { id: '1w', labelRu: '1н', labelEn: '1w' },
  { id: '1M', labelRu: '1М', labelEn: '1M' },
];

const DRAWINGS_STORAGE_KEY = 'bfcalc_chart_drawings_v1';

const TOOL_COLORS = {
  hline: '#F0B90B',
  hray: '#38BDF8',
  trendline: '#A855F7',
};

function getChartPalette(theme: ThemeMode) {
  if (theme === 'light') {
    return {
      bg: '#FFFFFF',
      text: '#475569',
      grid: '#F1F5F9',
      border: '#E2E8F0',
      crosshairLabelBg: '#334155',
      anchorFill: '#FFFFFF',
    };
  }
  return {
    bg: '#131722',
    text: '#848E9C',
    grid: '#1E222D',
    border: '#2B313A',
    crosshairLabelBg: '#2B313A',
    anchorFill: '#131722',
  };
}

function loadStoredDrawings(): Record<string, ChartDrawing[]> {
  try {
    const raw = localStorage.getItem(DRAWINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function createId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// Custom TradingView-style mini SVG icons for drawing tools
const HLineIcon: React.FC = () => (
  <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
    <line x1="1.5" y1="8" x2="14.5" y2="8" strokeLinecap="round" />
    <circle cx="8" cy="8" r="1.75" fill="currentColor" stroke="none" />
  </svg>
);

const HRayIcon: React.FC = () => (
  <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="3.5" cy="8" r="1.75" fill="currentColor" stroke="none" />
    <line x1="4.5" y1="8" x2="14.5" y2="8" strokeLinecap="round" />
    <polyline points="12,5.5 14.5,8 12,10.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const TrendLineIcon: React.FC = () => (
  <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
    <line x1="3" y1="12.5" x2="13" y2="3.5" strokeLinecap="round" />
    <circle cx="3" cy="12.5" r="1.75" fill="currentColor" stroke="none" />
    <circle cx="13" cy="3.5" r="1.75" fill="currentColor" stroke="none" />
  </svg>
);

const DatePriceRangeIcon: React.FC = () => (
  <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.3">
    <rect x="2.5" y="3" width="11" height="10" rx="1" strokeDasharray="2 1.5" />
    <line x1="8" y1="4.5" x2="8" y2="11.5" />
    <line x1="4.5" y1="8" x2="11.5" y2="8" />
  </svg>
);

export const PriceChart: React.FC<PriceChartProps> = ({
  pair,
  allPairs,
  onSelectPair,
  calc,
  language,
  theme,
}) => {
  const t = getTranslations(language);
  const palette = getChartPalette(theme);

  const [timeframe, setTimeframe] = useState<ChartTimeframe>('1h');
  const [candles, setCandles] = useState<CandleDataPoint[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showLevels, setShowLevels] = useState<boolean>(true);
  const [hoveredCandle, setHoveredCandle] = useState<CandleDataPoint | null>(null);

  // Drawing tools state
  const [activeTool, setActiveTool] = useState<DrawingTool>('cursor');
  const [drawingsBySymbol, setDrawingsBySymbol] = useState<Record<string, ChartDrawing[]>>(
    loadStoredDrawings
  );
  const [draftPoint, setDraftPoint] = useState<ChartPoint | null>(null);
  const [hoverPixel, setHoverPixel] = useState<{ x: number; y: number } | null>(null);
  const [hoverPoint, setHoverPoint] = useState<ChartPoint | null>(null);
  const [hoveredDrawingId, setHoveredDrawingId] = useState<string | null>(null);
  const [, setRenderTick] = useState<number>(0);

  // Dimensions: default spans full app width and height = 1/2 of width
  const outerSlotRef = useRef<HTMLDivElement>(null);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [slotWidth, setSlotWidth] = useState<number>(1100);
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const [customHeight, setCustomHeight] = useState<number | null>(null);
  const [paneSize, setPaneSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  // Chart instances
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const candlesMapRef = useRef<Map<number, CandleDataPoint>>(new Map());
  const rafSyncRef = useRef<number | null>(null);

  const effectiveWidth = customWidth ?? slotWidth;
  const effectiveHeight = customHeight ?? Math.max(260, Math.round(effectiveWidth / 2));

  const precision =
    typeof pair?.pricePrecision === 'number' && pair.pricePrecision >= 0
      ? Math.min(8, pair.pricePrecision)
      : 4;
  const tickSize = pair?.tickSize && pair.tickSize > 0 ? pair.tickSize : 0.0001;

  const currentDrawings = drawingsBySymbol[pair.symbol] || [];

  // Persist drawings to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DRAWINGS_STORAGE_KEY, JSON.stringify(drawingsBySymbol));
    } catch {
      // Ignore storage quota issues
    }
  }, [drawingsBySymbol]);

  // Clear in-progress draft when switching symbol, timeframe, or tool
  useEffect(() => {
    setDraftPoint(null);
    setHoveredDrawingId(null);
  }, [pair.symbol, timeframe, activeTool]);

  // Escape key cancels active drawing or returns to cursor
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (draftPoint) {
          setDraftPoint(null);
        } else if (activeTool !== 'cursor') {
          setActiveTool('cursor');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [draftPoint, activeTool]);

  const scheduleOverlaySync = useCallback(() => {
    if (rafSyncRef.current !== null) return;
    rafSyncRef.current = window.requestAnimationFrame(() => {
      rafSyncRef.current = null;
      const chart = chartRef.current;
      if (chart) {
        const ps = chart.paneSize();
        setPaneSize((prev) =>
          prev.width === ps.width && prev.height === ps.height
            ? prev
            : { width: ps.width, height: ps.height }
        );
      }
      setRenderTick((tTick) => (tTick + 1) % 1000000);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (rafSyncRef.current !== null) {
        window.cancelAnimationFrame(rafSyncRef.current);
      }
    };
  }, []);

  // Track parent slot width via ResizeObserver
  useEffect(() => {
    const el = outerSlotRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setSlotWidth(el.clientWidth);
      }
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load klines whenever pair.symbol or timeframe changes
  const loadKlines = useCallback(async () => {
    if (!pair?.symbol) return;
    setIsLoading(true);
    try {
      const res = await fetchBinanceKlines(pair, timeframe, 300);
      setCandles(res.candles);
      const map = new Map<number, CandleDataPoint>();
      res.candles.forEach((c) => map.set(c.time, c));
      candlesMapRef.current = map;
      setHoveredCandle(res.candles[res.candles.length - 1] || null);
    } finally {
      setIsLoading(false);
    }
  }, [pair.symbol, timeframe]);

  useEffect(() => {
    loadKlines();
  }, [loadKlines]);

  // Initialize Lightweight Charts instance once
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const initPalette = getChartPalette(theme);
    const chart = createChart(container, {
      width: container.clientWidth || effectiveWidth,
      height: effectiveHeight,
      layout: {
        background: { type: ColorType.Solid, color: initPalette.bg },
        textColor: initPalette.text,
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      },
      grid: {
        vertLines: { color: initPalette.grid },
        horzLines: { color: initPalette.grid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: '#758696',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: initPalette.crosshairLabelBg,
        },
        horzLine: {
          color: '#758696',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: initPalette.crosshairLabelBg,
        },
      },
      rightPriceScale: {
        borderColor: initPalette.border,
        scaleMargins: {
          top: 0.1,
          bottom: 0.22,
        },
      },
      timeScale: {
        borderColor: initPalette.border,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        mouseWheel: true,
        pinch: true,
        axisPressedMouseMove: {
          time: true,
          price: true,
        },
        axisDoubleClickReset: true,
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#0ECB81',
      downColor: '#F6465D',
      borderVisible: false,
      wickUpColor: '#0ECB81',
      wickDownColor: '#F6465D',
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });

    volumeSeries.priceScale().applyOptions({
      scaleMargins: {
        top: 0.82,
        bottom: 0,
      },
    });

    chart.subscribeCrosshairMove((param) => {
      scheduleOverlaySync();
      if (!param.time) {
        const latest = Array.from(candlesMapRef.current.values()).pop() || null;
        setHoveredCandle(latest);
        return;
      }
      const ts = typeof param.time === 'number' ? param.time : null;
      if (ts !== null) {
        const found = candlesMapRef.current.get(ts);
        if (found) setHoveredCandle(found);
      }
    });

    chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      scheduleOverlaySync();
    });

    // Catch vertical price-axis drag and wheel zoom immediately
    const onContainerInteract = () => scheduleOverlaySync();
    container.addEventListener('pointermove', onContainerInteract);
    container.addEventListener('pointerup', onContainerInteract);
    container.addEventListener('wheel', onContainerInteract, { passive: true });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    setPaneSize(chart.paneSize());

    return () => {
      container.removeEventListener('pointermove', onContainerInteract);
      container.removeEventListener('pointerup', onContainerInteract);
      container.removeEventListener('wheel', onContainerInteract);
      priceLinesRef.current = [];
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, [scheduleOverlaySync]);

  // Update chart colors dynamically when theme switches
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const p = getChartPalette(theme);
    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: p.bg },
        textColor: p.text,
      },
      grid: {
        vertLines: { color: p.grid },
        horzLines: { color: p.grid },
      },
      crosshair: {
        vertLine: { labelBackgroundColor: p.crosshairLabelBg },
        horzLine: { labelBackgroundColor: p.crosshairLabelBg },
      },
      rightPriceScale: { borderColor: p.border },
      timeScale: { borderColor: p.border },
    });
  }, [theme]);

  // Resize chart smoothly whenever effectiveWidth or effectiveHeight changes
  useEffect(() => {
    const chart = chartRef.current;
    const container = chartContainerRef.current;
    if (!chart || !container) return;

    const w = container.clientWidth || effectiveWidth;
    chart.resize(w, effectiveHeight);
    setPaneSize(chart.paneSize());
    scheduleOverlaySync();
  }, [effectiveWidth, effectiveHeight, scheduleOverlaySync]);

  // Update candle series data & price precision
  useEffect(() => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (!chart || !candleSeries || !volumeSeries) return;

    candleSeries.applyOptions({
      priceFormat: {
        type: 'price',
        precision,
        minMove: tickSize,
      },
    });

    const isIntraday = !['1d', '1w', '1M'].includes(timeframe);
    chart.timeScale().applyOptions({
      timeVisible: isIntraday,
      secondsVisible: false,
    });

    if (candles.length === 0) return;

    const cData: CandlestickData<UTCTimestamp>[] = candles.map((c) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    const vData: HistogramData<UTCTimestamp>[] = candles.map((c) => ({
      time: c.time as UTCTimestamp,
      value: c.volume,
      color: c.close >= c.open ? 'rgba(14, 203, 129, 0.28)' : 'rgba(246, 70, 93, 0.28)',
    }));

    candleSeries.setData(cData);
    volumeSeries.setData(vData);
    chart.timeScale().fitContent();
    scheduleOverlaySync();
  }, [candles, precision, tickSize, timeframe, scheduleOverlaySync]);

  // Update SL / TP price lines on the chart
  useEffect(() => {
    const candleSeries = candleSeriesRef.current;
    if (!candleSeries) return;

    priceLinesRef.current.forEach((line) => {
      try {
        candleSeries.removePriceLine(line);
      } catch {
        // Ignore
      }
    });
    priceLinesRef.current = [];

    if (!showLevels || !calc || !calc.isValid) return;

    const slLine = candleSeries.createPriceLine({
      price: calc.stopLossPrice,
      color: '#F6465D',
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: 'SL',
    });

    const tp2Line = candleSeries.createPriceLine({
      price: calc.tp2Price,
      color: '#0ECB81',
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      axisLabelVisible: true,
      title: 'TP 1:2',
    });

    const tp3Line = candleSeries.createPriceLine({
      price: calc.tp3Price,
      color: '#0ECB81',
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: 'TP 1:3',
    });

    priceLinesRef.current = [slLine, tp2Line, tp3Line];
  }, [showLevels, calc]);

  // Project saved drawings into pixel space on every render / chart viewport sync
  const projectedDrawings: ProjectedDrawing[] = (() => {
    const chart = chartRef.current;
    const series = candleSeriesRef.current;
    if (!chart || !series || candles.length === 0) return [];
    const list: ProjectedDrawing[] = [];
    for (const d of currentDrawings) {
      const p = projectDrawing(d, chart, series, candles, timeframe);
      if (p) list.push(p);
    }
    return list;
  })();

  // Draft preview projection for 2-click tools (trendline, range)
  const draftPixel = useMemo(() => {
    if (!draftPoint || !chartRef.current || !candleSeriesRef.current || candles.length === 0) {
      return null;
    }
    const p = projectDrawing(
      { id: 'draft', type: 'hray', p1: draftPoint, color: '#F0B90B' },
      chartRef.current,
      candleSeriesRef.current,
      candles,
      timeframe
    );
    return p && p.x1 !== undefined ? { x: p.x1, y: p.y1 } : null;
  }, [draftPoint, candles, timeframe, hoverPixel, paneSize]);

  const addDrawing = (drawing: ChartDrawing) => {
    setDrawingsBySymbol((prev) => ({
      ...prev,
      [pair.symbol]: [...(prev[pair.symbol] || []), drawing],
    }));
  };

  const removeDrawing = (id: string) => {
    setDrawingsBySymbol((prev) => {
      const list = (prev[pair.symbol] || []).filter((d) => d.id !== id);
      if (list.length === 0) {
        setActiveTool('cursor');
      }
      return {
        ...prev,
        [pair.symbol]: list,
      };
    });
  };

  const clearAllDrawings = () => {
    setDrawingsBySymbol((prev) => ({
      ...prev,
      [pair.symbol]: [],
    }));
    setDraftPoint(null);
    setHoveredDrawingId(null);
    if (activeTool === 'eraser') {
      setActiveTool('cursor');
    }
  };

  const handleSelectTool = (tool: DrawingTool) => {
    setDraftPoint(null);
    setHoveredDrawingId(null);
    setActiveTool((prev) => (prev === tool && tool !== 'cursor' ? 'cursor' : tool));
  };

  // Interactive drawing layer mouse handlers
  const handleOverlayMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const chart = chartRef.current;
    const series = candleSeriesRef.current;
    if (!chart || !series) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setHoverPixel({ x, y });

    if (activeTool === 'eraser') {
      const hitId = hitTestDrawings(x, y, projectedDrawings, paneSize.width);
      setHoveredDrawingId(hitId);
      setHoverPoint(null);
      return;
    }

    const pt = pixelToChartPoint(x, y, chart, series, candles, timeframe);
    setHoverPoint(pt);

    if (pt) {
      const found = candlesMapRef.current.get(pt.time);
      if (found) setHoveredCandle(found);
    }
  };

  const handleOverlayMouseLeave = () => {
    setHoverPixel(null);
    setHoverPoint(null);
    setHoveredDrawingId(null);
  };

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const chart = chartRef.current;
    const series = candleSeriesRef.current;
    if (!chart || !series || activeTool === 'cursor') return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (activeTool === 'eraser') {
      const hitId = hitTestDrawings(x, y, projectedDrawings, paneSize.width);
      if (hitId) {
        removeDrawing(hitId);
        setHoveredDrawingId(null);
      }
      return;
    }

    const pt = pixelToChartPoint(x, y, chart, series, candles, timeframe);
    if (!pt) return;

    if (activeTool === 'hline') {
      addDrawing({
        id: createId(),
        type: 'hline',
        price: pt.price,
        color: TOOL_COLORS.hline,
      });
      setActiveTool('cursor');
      return;
    }

    if (activeTool === 'hray') {
      addDrawing({
        id: createId(),
        type: 'hray',
        p1: pt,
        color: TOOL_COLORS.hray,
      });
      setActiveTool('cursor');
      return;
    }

    if (activeTool === 'trendline') {
      if (!draftPoint) {
        setDraftPoint(pt);
      } else {
        addDrawing({
          id: createId(),
          type: 'trendline',
          p1: draftPoint,
          p2: pt,
          color: TOOL_COLORS.trendline,
        });
        setDraftPoint(null);
        setActiveTool('cursor');
      }
      return;
    }

    if (activeTool === 'range') {
      if (!draftPoint) {
        setDraftPoint(pt);
      } else {
        addDrawing({
          id: createId(),
          type: 'range',
          p1: draftPoint,
          p2: pt,
        });
        setDraftPoint(null);
        setActiveTool('cursor');
      }
    }
  };

  // Forward wheel zoom to chart canvas when drawing overlay is active
  const handleOverlayWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const targetCanvas = chartContainerRef.current?.querySelector('canvas');
    if (targetCanvas) {
      targetCanvas.dispatchEvent(
        new WheelEvent('wheel', {
          deltaX: e.deltaX,
          deltaY: e.deltaY,
          deltaZ: e.deltaZ,
          deltaMode: e.deltaMode,
          clientX: e.clientX,
          clientY: e.clientY,
          ctrlKey: e.ctrlKey,
          shiftKey: e.shiftKey,
          altKey: e.altKey,
          metaKey: e.metaKey,
          bubbles: true,
          cancelable: true,
        })
      );
      scheduleOverlaySync();
    }
  };

  // Drag-resize handlers for width, height, or corner
  const startResize = (mode: 'width' | 'height' | 'both', e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = effectiveWidth;
    const startH = effectiveHeight;

    const onMouseMove = (moveEvt: MouseEvent) => {
      if (mode === 'width' || mode === 'both') {
        const dx = (moveEvt.clientX - startX) * (customWidth && customWidth > slotWidth ? 2 : 1);
        const maxW = Math.max(360, window.innerWidth - 24);
        const nextW = Math.max(360, Math.min(maxW, Math.round(startW + dx)));
        setCustomWidth(nextW);
      }
      if (mode === 'height' || mode === 'both') {
        const dy = moveEvt.clientY - startY;
        const nextH = Math.max(220, Math.min(920, Math.round(startH + dy)));
        setCustomHeight(nextH);
      }
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      document.body.style.userSelect = '';
    };

    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const handleToggleWide = () => {
    const maxW = Math.max(360, window.innerWidth - 32);
    if (customWidth !== null && customWidth > slotWidth + 20) {
      setCustomWidth(null);
      setCustomHeight(null);
    } else {
      setCustomWidth(maxW);
      setCustomHeight(Math.max(300, Math.round(maxW / 2)));
    }
  };

  const handleResetSize = () => {
    setCustomWidth(null);
    setCustomHeight(null);
    chartRef.current?.timeScale().fitContent();
  };

  const displayCandle = hoveredCandle || candles[candles.length - 1] || null;
  const isCandleUp = displayCandle ? displayCandle.close >= displayCandle.open : true;
  const candleChangePct =
    displayCandle && displayCandle.open > 0
      ? ((displayCandle.close - displayCandle.open) / displayCandle.open) * 100
      : 0;

  const isExpandedBeyondSlot = customWidth !== null && customWidth > slotWidth + 4;
  const candleStepSec =
    candles.length >= 2
      ? Math.max(1, candles[candles.length - 1].time - candles[candles.length - 2].time)
      : getTimeframeSeconds(timeframe);

  const renderRangeStatsBadge = (
    p1: ChartPoint,
    p2: ChartPoint,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    key: string,
    isHoveredDelete: boolean
  ) => {
    const diff = p2.price - p1.price;
    const pct = p1.price !== 0 ? (diff / p1.price) * 100 : 0;
    const isPositive = diff >= 0;
    const bars = Math.max(1, Math.round(Math.abs(p2.time - p1.time) / candleStepSec));
    const durationStr = formatDurationRu(p2.time - p1.time, language);

    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    const centerX = (x1 + x2) / 2;

    const badgeWidth = 172;
    const clampedLeft = Math.max(
      6,
      Math.min(Math.max(6, paneSize.width - badgeWidth - 6), centerX - badgeWidth / 2)
    );
    const preferredTop = isPositive ? minY - 46 : maxY + 6;
    const clampedTop = Math.max(
      6,
      Math.min(Math.max(6, paneSize.height - 46), preferredTop)
    );

    const badgeSurface = isHoveredDelete
      ? 'bg-[#F6465D]/90 border-[#F6465D] text-white'
      : theme === 'light'
        ? isPositive
          ? 'bg-emerald-50/95 border-emerald-500/60 text-slate-900'
          : 'bg-rose-50/95 border-rose-500/60 text-slate-900'
        : isPositive
          ? 'bg-[#0B2A22]/90 border-[#0ECB81]/60 text-[#EAECEF]'
          : 'bg-[#2C1219]/90 border-[#F6465D]/60 text-[#EAECEF]';

    return (
      <div
        key={key}
        className={`absolute pointer-events-none rounded-md px-2 py-1 text-[10px] font-mono leading-tight shadow-lg border backdrop-blur-xs ${badgeSurface}`}
        style={{
          left: `${clampedLeft}px`,
          top: `${clampedTop}px`,
          width: `${badgeWidth}px`,
        }}
      >
        <div
          className={`font-bold flex items-center justify-between ${
            isHoveredDelete
              ? 'text-white'
              : isPositive
                ? 'text-[#0ECB81]'
                : 'text-[#F6465D]'
          }`}
        >
          <span>
            {diff >= 0 ? '+' : ''}
            {formatPrice(diff, precision)}
          </span>
          <span>
            ({pct >= 0 ? '+' : ''}
            {pct.toFixed(2)}%)
          </span>
        </div>
        <div className="text-[var(--text-muted)] flex items-center justify-between mt-0.5">
          <span>
            {bars} {t.barsUnit}
          </span>
          <span>{durationStr}</span>
        </div>
      </div>
    );
  };

  const toolHint = (() => {
    if (activeTool === 'hline') return t.hintHLine;
    if (activeTool === 'hray') return t.hintHRay;
    if (activeTool === 'trendline') {
      return draftPoint ? t.hintTrend2 : t.hintTrend1;
    }
    if (activeTool === 'range') {
      return draftPoint ? t.hintRange2 : t.hintRange1;
    }
    if (activeTool === 'eraser') return t.hintEraser;
    return null;
  })();

  const drawingToolsList: {
    id: DrawingTool;
    title: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'cursor',
      title: t.toolCursor,
      icon: <MousePointer2 className="w-3.5 h-3.5" />,
    },
    {
      id: 'hline',
      title: t.toolHLine,
      icon: <HLineIcon />,
    },
    {
      id: 'hray',
      title: t.toolHRay,
      icon: <HRayIcon />,
    },
    {
      id: 'trendline',
      title: t.toolTrendline,
      icon: <TrendLineIcon />,
    },
    {
      id: 'range',
      title: t.toolRange,
      icon: <DatePriceRangeIcon />,
    },
    {
      id: 'eraser',
      title: t.toolEraser,
      icon: <Eraser className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div ref={outerSlotRef} className="w-full relative">
      <div
        className={`bg-[var(--bg-card)] border border-[var(--border-main)] rounded-2xl shadow-xl relative flex flex-col ${
          isExpandedBeyondSlot ? 'left-1/2 -translate-x-1/2' : ''
        }`}
        style={{
          width: customWidth ? `${customWidth}px` : '100%',
        }}
      >
        {/* TradingView-style Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b border-[var(--border-main)] bg-[var(--bg-card)] rounded-t-2xl relative z-30">
          {/* Symbol Selector Dropdown + Timeframes + Drawing Tools */}
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <div className="pr-2 border-r border-[var(--border-main)]">
              <PairDropdown
                selectedPair={pair}
                allPairs={allPairs}
                onSelectPair={onSelectPair}
                language={language}
                menuClassName="left-0 w-[330px] sm:w-[410px] max-w-[calc(100vw-2rem)]"
                renderTrigger={({ isOpen, toggle }) => (
                  <button
                    type="button"
                    onClick={toggle}
                    title={t.contractLabel}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border transition cursor-pointer group ${
                      isOpen
                        ? 'bg-[var(--bg-surface)] border-[#F0B90B]'
                        : 'bg-[var(--bg-surface-soft)] hover:bg-[var(--bg-surface)] border-[var(--border-strong)] hover:border-[#F0B90B]'
                    }`}
                  >
                    <CandlestickChart className="w-4 h-4 text-[var(--accent-gold-text)] shrink-0" />
                    <span className="font-bold text-xs sm:text-sm text-[var(--text-main)] group-hover:text-[var(--accent-gold-text)] transition-colors">
                      {pair.symbol}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] bg-[var(--bg-card)] px-1.5 py-0.5 rounded font-mono">
                      {formatPrice(pair.price, precision)} $
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-200 shrink-0 ${
                        isOpen ? 'rotate-180 text-[var(--accent-gold-text)]' : ''
                      }`}
                    />
                  </button>
                )}
              />
            </div>

            {/* Timeframes 1m -> 1M */}
            <div className="flex items-center gap-0.5 flex-wrap">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`px-2 py-1 rounded text-[11px] font-mono transition cursor-pointer ${
                    timeframe === tf.id
                      ? 'bg-[#F0B90B] text-[#0B0E11] font-bold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  {language === 'en' ? tf.labelEn : tf.labelRu}
                </button>
              ))}
            </div>

            {/* Drawing Tools next to Timeframes */}
            <div className="flex items-center gap-1 pl-2 border-l border-[var(--border-main)]">
              {drawingToolsList.map((tool) => {
                const isActive = activeTool === tool.id;
                const isEraser = tool.id === 'eraser';
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleSelectTool(tool.id)}
                    title={tool.title}
                    className={`p-1.5 rounded-lg border transition cursor-pointer flex items-center justify-center ${
                      isActive
                        ? isEraser
                          ? 'bg-[#F6465D]/20 text-[#F6465D] border-[#F6465D]/50'
                          : 'bg-[#F0B90B] text-[#0B0E11] border-[#F0B90B]'
                        : 'bg-[var(--bg-surface-soft)] text-[var(--text-muted)] border-transparent hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    {tool.icon}
                  </button>
                );
              })}

              {currentDrawings.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllDrawings}
                  title={t.clearAllDrawings(currentDrawings.length)}
                  className="ml-0.5 px-1.5 py-1 rounded-lg bg-[var(--bg-surface-soft)] hover:bg-[#F6465D]/20 text-[var(--text-muted)] hover:text-[#F6465D] transition cursor-pointer flex items-center gap-1 text-[10px] font-mono"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{currentDrawings.length}</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Toolbar Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowLevels((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border transition cursor-pointer ${
                showLevels
                  ? 'bg-[#F0B90B]/15 text-[var(--accent-gold-text)] border-[#F0B90B]/30'
                  : 'bg-[var(--bg-surface-soft)] text-[var(--text-muted)] border-[var(--border-strong)] hover:text-[var(--text-main)]'
              }`}
              title={t.toggleSlTpTitle}
            >
              {showLevels ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>SL/TP</span>
            </button>

            <button
              type="button"
              onClick={loadKlines}
              disabled={isLoading}
              className="p-1.5 rounded-lg bg-[var(--bg-surface-soft)] hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--accent-gold-text)] transition cursor-pointer disabled:opacity-50"
              title={t.refreshCandlesTitle}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            {(customWidth !== null || customHeight !== null) && (
              <button
                type="button"
                onClick={handleResetSize}
                className="px-2 py-1 rounded-lg bg-[var(--bg-surface-soft)] hover:bg-[var(--bg-surface)] text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-gold-text)] flex items-center gap-1 transition cursor-pointer"
                title={t.resetSizeTitle}
              >
                <RotateCcw className="w-3 h-3" />
                <span className="hidden sm:inline">2:1</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleWide}
              className="p-1.5 rounded-lg bg-[var(--bg-surface-soft)] hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--accent-gold-text)] transition cursor-pointer"
              title={isExpandedBeyondSlot ? t.collapseChartTitle : t.expandChartTitle}
            >
              {isExpandedBeyondSlot ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Chart Canvas Area */}
        <div
          className="relative w-full bg-[var(--bg-chart)] overflow-hidden"
          style={{ height: `${effectiveHeight}px` }}
        >
          {/* Floating OHLCV Legend */}
          {displayCandle && (
            <div
              className={`absolute top-2.5 left-3 z-20 pointer-events-none flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono backdrop-blur-xs px-2 py-1 rounded ${
                theme === 'light' ? 'bg-white/85 border border-slate-200/70' : 'bg-[#131722]/75'
              }`}
            >
              <span className="text-[var(--text-muted)]">
                O{' '}
                <span className={isCandleUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>
                  {formatPrice(displayCandle.open, precision)}
                </span>
              </span>
              <span className="text-[var(--text-muted)]">
                H{' '}
                <span className={isCandleUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>
                  {formatPrice(displayCandle.high, precision)}
                </span>
              </span>
              <span className="text-[var(--text-muted)]">
                L{' '}
                <span className={isCandleUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>
                  {formatPrice(displayCandle.low, precision)}
                </span>
              </span>
              <span className="text-[var(--text-muted)]">
                C{' '}
                <span className={isCandleUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>
                  {formatPrice(displayCandle.close, precision)}
                </span>
              </span>
              <span className={isCandleUp ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>
                ({candleChangePct >= 0 ? '+' : ''}
                {candleChangePct.toFixed(2)}%)
              </span>
              <span className="text-[var(--text-muted)] hidden sm:inline">
                Vol{' '}
                <span className="text-[var(--text-main)]">
                  {formatVolumeCompact(displayCandle.volume)}
                </span>
              </span>
            </div>
          )}

          {/* Active Drawing Mode Hint */}
          {toolHint && (
            <div className="absolute bottom-8 left-3 z-20 pointer-events-none text-[11px] font-medium px-2.5 py-1 rounded-md bg-[var(--bg-card)]/95 border border-[var(--border-main)] text-[var(--accent-gold-text)] shadow">
              {toolHint}
            </div>
          )}

          {/* Chart Mount Element */}
          <div ref={chartContainerRef} className="w-full h-full" />

          {/* Synced SVG & Interactive Overlay bounded strictly to the Plot Pane */}
          {paneSize.width > 0 && paneSize.height > 0 && (
            <div
              className={`absolute top-0 left-0 overflow-hidden z-10 ${
                activeTool === 'cursor'
                  ? 'pointer-events-none'
                  : activeTool === 'eraser'
                    ? hoveredDrawingId
                      ? 'pointer-events-auto cursor-pointer'
                      : 'pointer-events-auto cursor-crosshair'
                    : 'pointer-events-auto cursor-crosshair'
              }`}
              style={{
                width: `${paneSize.width}px`,
                height: `${paneSize.height}px`,
              }}
              onMouseMove={handleOverlayMouseMove}
              onMouseLeave={handleOverlayMouseLeave}
              onClick={handleOverlayClick}
              onWheel={handleOverlayWheel}
            >
              <svg
                width={paneSize.width}
                height={paneSize.height}
                className="block w-full h-full pointer-events-none"
              >
                {/* Saved Drawings */}
                {projectedDrawings.map((proj) => {
                  const d = proj.drawing;
                  const isHoveredDelete =
                    activeTool === 'eraser' && hoveredDrawingId === d.id;

                  if (d.type === 'hline') {
                    const strokeColor = isHoveredDelete ? '#F6465D' : d.color;
                    return (
                      <g key={d.id}>
                        <line
                          x1={0}
                          y1={proj.y1}
                          x2={paneSize.width}
                          y2={proj.y1}
                          stroke={strokeColor}
                          strokeWidth={isHoveredDelete ? 2.5 : 1.5}
                          strokeDasharray={isHoveredDelete ? '4 2' : undefined}
                        />
                      </g>
                    );
                  }

                  if (d.type === 'hray' && proj.x1 !== undefined) {
                    const strokeColor = isHoveredDelete ? '#F6465D' : d.color;
                    return (
                      <g key={d.id}>
                        <line
                          x1={proj.x1}
                          y1={proj.y1}
                          x2={paneSize.width}
                          y2={proj.y1}
                          stroke={strokeColor}
                          strokeWidth={isHoveredDelete ? 2.5 : 1.5}
                        />
                        <circle
                          cx={proj.x1}
                          cy={proj.y1}
                          r={isHoveredDelete ? 4.5 : 3.5}
                          fill={palette.anchorFill}
                          stroke={strokeColor}
                          strokeWidth={1.75}
                        />
                      </g>
                    );
                  }

                  if (
                    d.type === 'trendline' &&
                    proj.x1 !== undefined &&
                    proj.x2 !== undefined &&
                    proj.y2 !== undefined
                  ) {
                    const strokeColor = isHoveredDelete ? '#F6465D' : d.color;
                    return (
                      <g key={d.id}>
                        <line
                          x1={proj.x1}
                          y1={proj.y1}
                          x2={proj.x2}
                          y2={proj.y2}
                          stroke={strokeColor}
                          strokeWidth={isHoveredDelete ? 3 : 1.75}
                        />
                        <circle
                          cx={proj.x1}
                          cy={proj.y1}
                          r={3.5}
                          fill={palette.anchorFill}
                          stroke={strokeColor}
                          strokeWidth={1.75}
                        />
                        <circle
                          cx={proj.x2}
                          cy={proj.y2}
                          r={3.5}
                          fill={palette.anchorFill}
                          stroke={strokeColor}
                          strokeWidth={1.75}
                        />
                      </g>
                    );
                  }

                  if (
                    d.type === 'range' &&
                    proj.x1 !== undefined &&
                    proj.x2 !== undefined &&
                    proj.y2 !== undefined
                  ) {
                    const isPositive = d.p2.price >= d.p1.price;
                    const color = isHoveredDelete
                      ? '#F6465D'
                      : isPositive
                        ? '#0ECB81'
                        : '#F6465D';
                    const fill = isHoveredDelete
                      ? 'rgba(246, 70, 93, 0.25)'
                      : isPositive
                        ? 'rgba(14, 203, 129, 0.14)'
                        : 'rgba(246, 70, 93, 0.14)';
                    const rx = Math.min(proj.x1, proj.x2);
                    const ry = Math.min(proj.y1, proj.y2);
                    const rw = Math.max(1, Math.abs(proj.x2 - proj.x1));
                    const rh = Math.max(1, Math.abs(proj.y2 - proj.y1));
                    const midX = (proj.x1 + proj.x2) / 2;
                    const midY = (proj.y1 + proj.y2) / 2;

                    return (
                      <g key={d.id}>
                        <rect
                          x={rx}
                          y={ry}
                          width={rw}
                          height={rh}
                          fill={fill}
                          stroke={color}
                          strokeWidth={isHoveredDelete ? 2 : 1.25}
                        />
                        <line
                          x1={rx}
                          y1={midY}
                          x2={rx + rw}
                          y2={midY}
                          stroke={color}
                          strokeWidth={1}
                          strokeDasharray="3 3"
                          opacity={0.75}
                        />
                        <line
                          x1={midX}
                          y1={ry}
                          x2={midX}
                          y2={ry + rh}
                          stroke={color}
                          strokeWidth={1}
                          strokeDasharray="3 3"
                          opacity={0.75}
                        />
                        <circle
                          cx={proj.x1}
                          cy={proj.y1}
                          r={3}
                          fill={palette.anchorFill}
                          stroke={color}
                          strokeWidth={1.5}
                        />
                        <circle
                          cx={proj.x2}
                          cy={proj.y2}
                          r={3}
                          fill={palette.anchorFill}
                          stroke={color}
                          strokeWidth={1.5}
                        />
                      </g>
                    );
                  }

                  return null;
                })}

                {/* Live Hover Previews while drawing */}
                {activeTool !== 'cursor' && activeTool !== 'eraser' && hoverPixel && (
                  <g opacity={0.35}>
                    <line
                      x1={hoverPixel.x}
                      y1={0}
                      x2={hoverPixel.x}
                      y2={paneSize.height}
                      stroke="#758696"
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={0}
                      y1={hoverPixel.y}
                      x2={paneSize.width}
                      y2={hoverPixel.y}
                      stroke="#758696"
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                  </g>
                )}

                {activeTool === 'hline' && hoverPixel && (
                  <line
                    x1={0}
                    y1={hoverPixel.y}
                    x2={paneSize.width}
                    y2={hoverPixel.y}
                    stroke={TOOL_COLORS.hline}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    opacity={0.9}
                  />
                )}

                {activeTool === 'hray' && hoverPixel && (
                  <g opacity={0.9}>
                    <line
                      x1={hoverPixel.x}
                      y1={hoverPixel.y}
                      x2={paneSize.width}
                      y2={hoverPixel.y}
                      stroke={TOOL_COLORS.hray}
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                    />
                    <circle
                      cx={hoverPixel.x}
                      cy={hoverPixel.y}
                      r={3.5}
                      fill={palette.anchorFill}
                      stroke={TOOL_COLORS.hray}
                      strokeWidth={1.75}
                    />
                  </g>
                )}

                {activeTool === 'trendline' && draftPixel && hoverPixel && (
                  <g opacity={0.9}>
                    <line
                      x1={draftPixel.x}
                      y1={draftPixel.y}
                      x2={hoverPixel.x}
                      y2={hoverPixel.y}
                      stroke={TOOL_COLORS.trendline}
                      strokeWidth={1.75}
                      strokeDasharray="4 4"
                    />
                    <circle
                      cx={draftPixel.x}
                      cy={draftPixel.y}
                      r={3.5}
                      fill={palette.anchorFill}
                      stroke={TOOL_COLORS.trendline}
                      strokeWidth={1.75}
                    />
                    <circle
                      cx={hoverPixel.x}
                      cy={hoverPixel.y}
                      r={3.5}
                      fill={palette.anchorFill}
                      stroke={TOOL_COLORS.trendline}
                      strokeWidth={1.75}
                    />
                  </g>
                )}

                {activeTool === 'range' &&
                  draftPoint &&
                  hoverPoint &&
                  draftPixel &&
                  hoverPixel && (() => {
                    const isPositive = hoverPoint.price >= draftPoint.price;
                    const color = isPositive ? '#0ECB81' : '#F6465D';
                    const fill = isPositive
                      ? 'rgba(14, 203, 129, 0.14)'
                      : 'rgba(246, 70, 93, 0.14)';
                    const rx = Math.min(draftPixel.x, hoverPixel.x);
                    const ry = Math.min(draftPixel.y, hoverPixel.y);
                    const rw = Math.max(1, Math.abs(hoverPixel.x - draftPixel.x));
                    const rh = Math.max(1, Math.abs(hoverPixel.y - draftPixel.y));
                    return (
                      <g opacity={0.95}>
                        <rect
                          x={rx}
                          y={ry}
                          width={rw}
                          height={rh}
                          fill={fill}
                          stroke={color}
                          strokeWidth={1.25}
                          strokeDasharray="4 3"
                        />
                        <circle
                          cx={draftPixel.x}
                          cy={draftPixel.y}
                          r={3}
                          fill={palette.anchorFill}
                          stroke={color}
                          strokeWidth={1.5}
                        />
                        <circle
                          cx={hoverPixel.x}
                          cy={hoverPixel.y}
                          r={3}
                          fill={palette.anchorFill}
                          stroke={color}
                          strokeWidth={1.5}
                        />
                      </g>
                    );
                  })()}
              </svg>

              {/* HTML Price Labels for HLine / HRay & Date-Price Range Info Cards */}
              {projectedDrawings.map((proj) => {
                const d = proj.drawing;
                const isHoveredDelete =
                  activeTool === 'eraser' && hoveredDrawingId === d.id;

                if (d.type === 'hline' || d.type === 'hray') {
                  const topPos = Math.max(2, Math.min(paneSize.height - 20, proj.y1 - 9));
                  return (
                    <div
                      key={`${d.id}-lbl`}
                      className="absolute right-1 pointer-events-none px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shadow"
                      style={{
                        top: `${topPos}px`,
                        backgroundColor: isHoveredDelete ? '#F6465D' : d.color,
                        color: isHoveredDelete ? '#FFFFFF' : '#0B0E11',
                      }}
                    >
                      {formatPrice(d.type === 'hline' ? d.price : d.p1.price, precision)}
                    </div>
                  );
                }

                if (
                  d.type === 'range' &&
                  proj.x1 !== undefined &&
                  proj.x2 !== undefined &&
                  proj.y2 !== undefined
                ) {
                  return renderRangeStatsBadge(
                    d.p1,
                    d.p2,
                    proj.x1,
                    proj.y1,
                    proj.x2,
                    proj.y2,
                    `${d.id}-badge`,
                    isHoveredDelete
                  );
                }

                return null;
              })}

              {/* Live hover price badge for hline / hray */}
              {(activeTool === 'hline' || activeTool === 'hray') &&
                hoverPixel &&
                hoverPoint && (
                  <div
                    className="absolute right-1 pointer-events-none px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shadow opacity-90"
                    style={{
                      top: `${Math.max(2, Math.min(paneSize.height - 20, hoverPixel.y - 9))}px`,
                      backgroundColor:
                        activeTool === 'hline' ? TOOL_COLORS.hline : TOOL_COLORS.hray,
                      color: '#0B0E11',
                    }}
                  >
                    {formatPrice(hoverPoint.price, precision)}
                  </div>
                )}

              {/* Live preview badge for active Range drawing */}
              {activeTool === 'range' &&
                draftPoint &&
                hoverPoint &&
                draftPixel &&
                hoverPixel &&
                renderRangeStatsBadge(
                  draftPoint,
                  hoverPoint,
                  draftPixel.x,
                  draftPixel.y,
                  hoverPixel.x,
                  hoverPixel.y,
                  'draft-range-badge',
                  false
                )}
            </div>
          )}

          {/* Right-edge horizontal resize handle */}
          <div
            onMouseDown={(e) => startResize('width', e)}
            title={t.resizeWidthTitle}
            className="absolute top-0 right-0 bottom-3 w-2 cursor-ew-resize hover:bg-[#F0B90B]/30 transition-colors z-20"
          />

          {/* Bottom-right corner resize handle (width + height) */}
          <div
            onMouseDown={(e) => startResize('both', e)}
            title={t.resizeBothTitle}
            className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize z-30 flex items-end justify-end p-0.5 group"
          >
            <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-[var(--text-muted)]/60 group-hover:border-[#F0B90B] transition-colors" />
          </div>
        </div>

        {/* Bottom vertical resize handle bar */}
        <div
          onMouseDown={(e) => startResize('height', e)}
          title={t.resizeHeightTitle}
          className="h-2.5 w-full bg-[var(--bg-card)] hover:bg-[var(--bg-surface)] border-t border-[var(--border-main)] rounded-b-2xl cursor-ns-resize flex items-center justify-center transition-colors group"
        >
          <span className="w-10 h-1 rounded-full bg-[var(--border-strong)] group-hover:bg-[#F0B90B] transition-colors" />
        </div>
      </div>
    </div>
  );
};
