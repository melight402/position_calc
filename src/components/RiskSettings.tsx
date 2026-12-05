import React, { useState, useEffect, useRef } from 'react';
import {
  Sliders,
  ShieldAlert,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
} from 'lucide-react';
import { BinanceSymbolData, CalculationResult, Language } from '../types';
import { formatPrice, formatRisk } from '../services/binanceApi';
import { getTranslations } from '../i18n';
import { CopyValueButton } from './CopyValueButton';

interface RiskSettingsProps {
  pair: BinanceSymbolData;
  calc: CalculationResult;
  stopLossPrice: number;
  onStopLossPriceChange: (val: number) => void;
  riskAmount: number;
  onRiskChange: (val: number) => void;
  isManualMode?: boolean;
  language: Language;
}

const RISK_PRESETS = [0.01, 0.1, 1, 10, 25, 50, 100, 200, 500, 1000];

export const RiskSettings: React.FC<RiskSettingsProps> = ({
  pair,
  calc,
  stopLossPrice,
  onStopLossPriceChange,
  riskAmount,
  onRiskChange,
  isManualMode = false,
  language,
}) => {
  const t = getTranslations(language);

  const precision =
    typeof pair?.pricePrecision === 'number' && pair.pricePrecision >= 0
      ? pair.pricePrecision
      : 4;
  const safeVol = isManualMode
    ? typeof pair?.volRangePercent === 'number' && !isNaN(pair.volRangePercent)
      ? Math.max(0, Math.min(100, pair.volRangePercent))
      : 20
    : typeof pair?.volRangePercent === 'number' && pair.volRangePercent > 0.01
      ? pair.volRangePercent
      : 4;

  const [rawStopText, setRawStopText] = useState(() =>
    stopLossPrice > 0 ? formatPrice(stopLossPrice, precision) : ''
  );
  const [sliderShare, setSliderShare] = useState<number>(0);
  const [rawRiskText, setRawRiskText] = useState(() => String(riskAmount));
  const isDraggingSliderRef = useRef(false);

  // Sync rawStopText & sliderShare when switching symbol or receiving external stopLossPrice updates
  useEffect(() => {
    if (isDraggingSliderRef.current) return;

    const currentNum = parseFloat(rawStopText.replace(',', '.'));
    if (currentNum !== stopLossPrice) {
      setRawStopText(stopLossPrice > 0 ? formatPrice(stopLossPrice, precision) : '');
    }

    if (pair.price > 0 && stopLossPrice > 0 && safeVol > 0) {
      const pctDiff = ((stopLossPrice - pair.price) / pair.price) * 100;
      const derived = (pctDiff / safeVol) * 100;
      const clamped = Math.max(-40, Math.min(40, derived));
      setSliderShare(Math.abs(pctDiff) < 1e-6 ? 0 : clamped);
    } else {
      setSliderShare(0);
    }
  }, [pair.symbol, pair.price, stopLossPrice, precision, safeVol]);

  // Sync rawRiskText when riskAmount changes externally (e.g., storage or presets)
  useEffect(() => {
    const currentNum = parseFloat(rawRiskText.replace(',', '.'));
    if (currentNum !== riskAmount && !isNaN(riskAmount)) {
      setRawRiskText(String(riskAmount));
    }
  }, [riskAmount]);

  const handleSliderChange = (rawVal: string) => {
    if (pair.price <= 0) return;
    isDraggingSliderRef.current = true;
    const share = parseFloat(rawVal);
    setSliderShare(share);

    if (Math.abs(share) < 0.001 || safeVol <= 0) {
      const exactMarket = Number(pair.price.toFixed(precision));
      setRawStopText(formatPrice(pair.price, precision));
      onStopLossPriceChange(exactMarket);
    } else {
      const deltaPct = (safeVol * share) / 100;
      const rawNext = pair.price * (1 + deltaPct / 100);
      const minTick = pair.tickSize > 0 ? pair.tickSize : 0.00000001;
      const nextPrice = Math.max(minTick, Number(rawNext.toFixed(precision)));
      setRawStopText(nextPrice.toFixed(precision));
      onStopLossPriceChange(nextPrice);
    }

    requestAnimationFrame(() => {
      isDraggingSliderRef.current = false;
    });
  };

  const handleResetToCenter = () => {
    setSliderShare(0);
    if (pair.price <= 0) return;
    const exactMarket = Number(pair.price.toFixed(precision));
    setRawStopText(formatPrice(pair.price, precision));
    onStopLossPriceChange(exactMarket);
  };

  const handleStopInputChange = (text: string) => {
    const clean = text.replace(/[^0-9.,]/g, '');
    setRawStopText(clean);

    if (clean === '') {
      setSliderShare(0);
      onStopLossPriceChange(0);
      return;
    }

    const normalized = clean.replace(',', '.');
    const num = parseFloat(normalized);
    if (!isNaN(num) && num >= 0) {
      onStopLossPriceChange(num);
      if (pair.price > 0 && num > 0 && safeVol > 0) {
        const pctDiff = ((num - pair.price) / pair.price) * 100;
        const derived = (pctDiff / safeVol) * 100;
        setSliderShare(Math.max(-40, Math.min(40, derived)));
      } else {
        setSliderShare(0);
      }
    }
  };

  const handleStopBlur = () => {
    const normalized = rawStopText.replace(',', '.');
    const num = parseFloat(normalized);
    if (!isNaN(num) && num > 0) {
      setRawStopText(String(num));
      onStopLossPriceChange(num);
    }
  };

  const handleRiskInputChange = (text: string) => {
    const clean = text.replace(/[^0-9.,]/g, '');
    setRawRiskText(clean);

    const normalized = clean.replace(',', '.');
    const num = parseFloat(normalized);
    if (!isNaN(num) && num > 0) {
      onRiskChange(num);
    }
  };

  const handleRiskBlur = () => {
    const normalized = rawRiskText.replace(',', '.');
    const num = parseFloat(normalized);
    if (isNaN(num) || num <= 0) {
      setRawRiskText('10');
      onRiskChange(10);
    } else {
      setRawRiskText(String(num));
      onRiskChange(num);
    }
  };

  const isLong = calc.direction === 'LONG';

  return (
    <div className="space-y-5 pt-1">
      {/* Section Header with Auto-Detected Direction */}
      <div className="flex items-center justify-between border-b border-[var(--border-main)] pb-3 gap-2">
        <h2 className="text-base font-semibold text-[var(--text-main)] flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[var(--accent-gold-text)]" />
          <span>{t.block2Title}</span>
        </h2>

        {calc.isValid ? (
          <span
            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 border ${
              isLong
                ? 'bg-[#0ECB81]/15 text-[#0ECB81] border-[#0ECB81]/30'
                : 'bg-[#F6465D]/15 text-[#F6465D] border-[#F6465D]/30'
            }`}
            title={t.autoDirectionTitle}
          >
            {isLong ? (
              <ArrowUpRight className="w-3.5 h-3.5" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5" />
            )}
            <span>
              {t.autoPrefix} {calc.direction}
            </span>
          </span>
        ) : (
          <span className="text-[11px] text-[var(--text-muted)]">
            {t.autoDirectionPlaceholder}
          </span>
        )}
      </div>

      {/* 1. Stop-Loss Price Input + Bi-directional Volatility Slider */}
      <div className="space-y-2.5">
        <div className="flex justify-between items-center text-xs">
          <label
            htmlFor="stopLossPriceInput"
            className="font-medium text-[var(--text-main)] flex items-center gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-[#F6465D]" />
            <span>{t.stopLossPriceLabel}</span>
          </label>
          <span className="text-[11px] text-[var(--text-muted)] font-mono flex items-center gap-1">
            <span>
              {t.marketLabel} {formatPrice(pair.price, precision)} $
            </span>
            <CopyValueButton
              value={pair.price > 0 ? formatPrice(pair.price, precision) : ''}
              title={t.copyValueTitle}
              copiedTitle={t.valueCopiedTitle}
              iconSize="xs"
            />
          </span>
        </div>

        <div className="relative rounded-xl overflow-hidden border border-[var(--border-strong)] focus-within:border-[#F0B90B] transition">
          <input
            id="stopLossPriceInput"
            type="text"
            inputMode="decimal"
            value={rawStopText}
            onChange={(e) => handleStopInputChange(e.target.value)}
            onBlur={handleStopBlur}
            placeholder={formatPrice(pair.price, precision)}
            className="w-full bg-[var(--bg-surface)] text-[var(--text-main)] px-3.5 py-2.5 pr-24 outline-none text-sm font-bold font-mono"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            <CopyValueButton
              value={
                stopLossPrice > 0
                  ? formatPrice(stopLossPrice, precision)
                  : rawStopText.replace(',', '.')
              }
              title={t.copyValueTitle}
              copiedTitle={t.valueCopiedTitle}
              iconSize="xs"
            />
            <span className="text-xs text-[var(--text-muted)] font-semibold">USDT</span>
          </div>
        </div>

        {/* Bi-directional Volatility Slider (-40% left for LONG / +40% right for SHORT) */}
        <div className="bg-[var(--bg-surface-subtle)] p-3 rounded-xl border border-[var(--border-main)] space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[var(--text-muted)]">{t.stopOffsetLabel}</span>
            <span
              className={`font-mono font-bold ${
                sliderShare < 0
                  ? 'text-[#0ECB81]'
                  : sliderShare > 0
                    ? 'text-[#F6465D]'
                    : 'text-[var(--text-muted)]'
              }`}
            >
              {sliderShare > 0 ? `+${sliderShare.toFixed(1)}%` : `${sliderShare.toFixed(1)}%`}
            </span>
          </div>

          <div className="relative flex items-center h-5">
            {/* Dual-zone track (left green LONG, right red SHORT, center divider) */}
            <div className="absolute inset-x-0 h-1.5 rounded-full overflow-hidden flex pointer-events-none">
              <div className="w-1/2 h-full bg-[#0ECB81]/30" />
              <div className="w-1/2 h-full bg-[#F6465D]/30" />
            </div>
            <div className="absolute left-1/2 -translate-x-1/2 w-0.5 h-3 bg-[var(--text-main)]/40 rounded pointer-events-none" />

            <input
              type="range"
              min="-40"
              max="40"
              step="0.5"
              value={sliderShare}
              onChange={(e) => handleSliderChange(e.target.value)}
              aria-label={t.sliderAria}
              className="relative z-10 w-full bg-transparent cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between text-[10px]">
            <span className="text-[#0ECB81] font-medium">← LONG (-40%)</span>
            <button
              type="button"
              onClick={handleResetToCenter}
              className="text-[var(--text-muted)] hover:text-[var(--accent-gold-text)] transition cursor-pointer font-medium"
            >
              {t.centerMarket}
            </button>
            <span className="text-[#F6465D] font-medium">SHORT (+40%) →</span>
          </div>
        </div>

        {/* Auto-calculated Stop Info / Validation */}
        {calc.isValid ? (
          <div className="flex items-center justify-between text-[11px] px-1">
            <span className="text-[var(--text-muted)]">
              {isLong ? t.stopBelowMarket : t.stopAboveMarket}{' '}
              <span className="text-[var(--text-main)] font-mono font-semibold">
                {calc.effectiveStopPercent.toFixed(2)}%
              </span>
            </span>
            <span className="text-[var(--text-muted)] font-mono">
              {isManualMode
                ? `${t.distancePrefix} ${formatPrice(calc.stopDistDollars, precision)} $`
                : `${calc.ticksCount.toLocaleString(language === 'en' ? 'en-US' : 'ru-RU')} ${t.ticksWord} (${formatPrice(calc.stopDistDollars, precision)} $)`}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent-gold-text)] px-1">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{t.enterStopHint}</span>
          </div>
        )}
      </div>

      {/* 2. Risk Amount Input ($) */}
      <div className="space-y-2">
        <div className="flex justify-between items-center text-xs">
          <label
            htmlFor="riskAmountInput"
            className="font-medium text-[var(--text-main)] flex items-center gap-1.5"
          >
            <DollarSign className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
            <span>{t.riskPerTradeLabel}</span>
          </label>
          <span className="text-[var(--accent-gold-text)] font-bold text-sm font-mono">
            {formatRisk(riskAmount)} $
          </span>
        </div>

        <div className="relative rounded-xl overflow-hidden border border-[var(--border-strong)] focus-within:border-[#F0B90B] transition">
          <input
            id="riskAmountInput"
            type="text"
            inputMode="decimal"
            value={rawRiskText}
            onChange={(e) => handleRiskInputChange(e.target.value)}
            onBlur={handleRiskBlur}
            placeholder={t.riskPlaceholder}
            className="w-full bg-[var(--bg-surface)] text-[var(--text-main)] px-3.5 py-2.5 pr-16 outline-none text-sm font-bold font-mono"
          />
          <span className="absolute right-3.5 top-2.5 text-xs text-[var(--text-muted)] font-semibold">
            USDT
          </span>
        </div>

        {/* Quick Risk Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {RISK_PRESETS.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                setRawRiskText(String(val));
                onRiskChange(val);
              }}
              className={`px-2 py-1 rounded-lg text-xs font-semibold transition cursor-pointer font-mono ${
                riskAmount === val
                  ? 'bg-[#F0B90B] text-[#0B0E11]'
                  : 'bg-[var(--bg-surface-soft)] text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)]'
              }`}
            >
              ${formatRisk(val)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
