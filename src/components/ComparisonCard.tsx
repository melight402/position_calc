import React from 'react';
import { Scale, TrendingUp, HelpCircle } from 'lucide-react';
import { BinanceSymbolData, CalculationResult, Language, ThemeMode } from '../types';
import { formatUsdt, formatRisk } from '../services/binanceApi';
import { getTranslations } from '../i18n';

interface ComparisonCardProps {
  pair: BinanceSymbolData;
  calc: CalculationResult;
  riskAmount: number;
  language: Language;
  theme: ThemeMode;
}

export const ComparisonCard: React.FC<ComparisonCardProps> = ({
  pair,
  calc,
  riskAmount,
  language,
  theme,
}) => {
  const t = getTranslations(language);
  const safeRisk = Math.max(0.0001, Number(riskAmount) || 10);

  // BTC Benchmark (approx 3% vol, 50% fraction = 1.5% stop)
  const btcStopPercent = 1.5;
  const btcPos = safeRisk / (btcStopPercent / 100);

  const userPos = calc.positionSizeUsdt > 0 ? calc.positionSizeUsdt : 1;
  const total = btcPos + userPos;
  const btcWidth = total > 0 ? (btcPos / total) * 100 : 50;
  const userWidth = total > 0 ? (userPos / total) * 100 : 50;

  let ratioText: string = t.ratioEqual;
  if (userPos < btcPos) {
    const ratio = (btcPos / userPos).toFixed(1);
    ratioText = t.ratioBtcLarger(ratio, pair.symbol);
  } else if (userPos > btcPos) {
    const ratio = (userPos / btcPos).toFixed(1);
    ratioText = t.ratioUserLarger(ratio, pair.symbol);
  }

  const vol = typeof pair.volRangePercent === 'number' ? pair.volRangePercent : 0;
  const indigoTextClass = theme === 'light' ? 'text-indigo-600' : 'text-indigo-300';

  return (
    <div className="bg-[var(--bg-card)] rounded-2xl p-5 sm:p-6 space-y-4 border border-[var(--border-main)] shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--text-main)] flex items-center gap-2">
          <Scale className="w-4 h-4 text-[var(--accent-gold-text)]" />
          <span>{t.comparisonTitle}</span>
        </h3>
        <span className="text-[11px] text-[var(--text-muted)]">
          {t.fixedRiskLabel}{' '}
          <span className="text-[var(--text-main)] font-bold font-mono">
            {formatRisk(safeRisk)} $
          </span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Benchmark BTC Card */}
        <div className="p-4 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-strong)]/60 space-y-3 relative overflow-hidden">
          <div className="flex justify-between items-center">
            <span className={`text-xs font-bold ${indigoTextClass} flex items-center gap-1.5`}>
              <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
              {t.btcBenchmarkTitle}
            </span>
            <span
              className={`text-[10px] px-2 py-0.5 bg-indigo-500/15 ${indigoTextClass} border border-indigo-500/30 rounded font-medium`}
            >
              {t.volApprox3}
            </span>
          </div>

          <div className="space-y-1">
            <div className="text-xs text-[var(--text-muted)]">{t.safePosVolume}</div>
            <div className="text-xl font-bold text-[var(--text-main)] font-mono">
              {formatUsdt(btcPos)} USDT
            </div>
          </div>

          <div className="text-[11px] text-[var(--text-muted)] border-t border-[var(--border-strong)]/40 pt-2 flex justify-between">
            <span>
              {t.stopLabel} ({btcStopPercent}%):
            </span>
            <span className="text-[var(--text-main)] font-semibold font-mono">
              {formatRisk(safeRisk)} $ {t.lossWord}
            </span>
          </div>
        </div>

        {/* Current Selected Pair Card */}
        <div className="p-4 rounded-xl bg-[#F0B90B]/[0.04] border border-[#F0B90B]/35 space-y-3 relative overflow-hidden">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-[var(--accent-gold-text)] flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              {pair.symbol}
            </span>
            <span className="text-[10px] px-2 py-0.5 bg-[#F0B90B]/15 text-[var(--accent-gold-text)] border border-[#F0B90B]/30 rounded font-medium font-mono">
              {t.volPrefix} ±{vol.toFixed(1)}%
            </span>
          </div>

          <div className="space-y-1">
            <div className="text-xs text-[var(--text-muted)]">{t.safePosVolume}</div>
            <div className="text-xl font-bold text-[var(--accent-gold-text)] font-mono">
              {formatUsdt(calc.positionSizeUsdt)} USDT
            </div>
          </div>

          <div className="text-[11px] text-[var(--text-muted)] border-t border-[var(--border-strong)]/40 pt-2 flex justify-between">
            <span>
              {t.stopLabel} ({calc.effectiveStopPercent.toFixed(2)}%):
            </span>
            <span className="text-[var(--text-main)] font-semibold font-mono">
              {formatRisk(safeRisk)} $ {t.lossWord}
            </span>
          </div>
        </div>
      </div>

      {/* Visual Comparison Bar */}
      <div className="space-y-2 pt-1">
        <div className="flex justify-between text-[11px] text-[var(--text-muted)] gap-2">
          <span>{t.ratioBarLabel}</span>
          <span className="text-[var(--text-main)] font-medium text-right">{ratioText}</span>
        </div>

        <div className="h-2.5 w-full bg-[var(--bg-surface)] rounded-full overflow-hidden flex">
          <div
            className="h-full bg-indigo-500 transition-all duration-300"
            style={{ width: `${btcWidth}%` }}
            title={`${t.btcBenchmarkShort}: ${btcWidth.toFixed(1)}%`}
          ></div>
          <div
            className="h-full bg-[#F0B90B] transition-all duration-300"
            style={{ width: `${userWidth}%` }}
            title={`${pair.symbol}: ${userWidth.toFixed(1)}%`}
          ></div>
        </div>

        <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] px-0.5">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-indigo-500 inline-block"></span>
            {t.btcVolumeLegend} ({btcWidth.toFixed(0)}%)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#F0B90B] inline-block"></span>
            {pair.symbol} {t.pairVolumeLegend} ({userWidth.toFixed(0)}%)
          </span>
        </div>
      </div>

      {/* Educational Note */}
      <div className="p-3 rounded-xl bg-[var(--bg-surface-faint)] border border-[var(--border-main)] text-[11px] text-[var(--text-muted)] flex items-center gap-2">
        <HelpCircle className="w-3.5 h-3.5 text-[var(--accent-gold-text)] shrink-0" />
        <span>
          <strong>{t.ruleEssence}</strong> {t.ruleDesc(formatRisk(safeRisk))}
        </span>
      </div>
    </div>
  );
};
