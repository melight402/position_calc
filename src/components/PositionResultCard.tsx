import React from 'react';
import { Shield, ShieldAlert, ShieldCheck, Flame, AlertCircle, Info } from 'lucide-react';
import { BinanceSymbolData, CalculationResult, Language } from '../types';
import { formatPrice, formatUsdt, formatRisk } from '../services/binanceApi';
import { getTranslations } from '../i18n';
import { CopyValueButton } from './CopyValueButton';

interface PositionResultCardProps {
  pair: BinanceSymbolData;
  calc: CalculationResult;
  riskAmount: number;
  isManualMode?: boolean;
  language: Language;
}

export const PositionResultCard: React.FC<PositionResultCardProps> = ({
  pair,
  calc,
  riskAmount,
  isManualMode = false,
  language,
}) => {
  const t = getTranslations(language);

  // Badge styling according to riskCategory
  const getBadgeConfig = () => {
    switch (calc.riskCategory) {
      case 'EXTREME':
        return {
          icon: <Flame className="w-3.5 h-3.5 text-[#F6465D]" />,
          text: t.riskCatExtreme,
          className: 'bg-[#F6465D]/15 text-[#F6465D] border-[#F6465D]/30',
          boxBorder: 'border-l-[#F6465D]',
          calloutBg: 'bg-[#F6465D]/10 border-[#F6465D]/30',
        };
      case 'HIGH':
        return {
          icon: <ShieldAlert className="w-3.5 h-3.5 text-[#F0B90B]" />,
          text: t.riskCatHigh,
          className: 'bg-[#F0B90B]/15 text-[var(--accent-gold-text)] border-[#F0B90B]/30',
          boxBorder: 'border-l-[#F0B90B]',
          calloutBg: 'bg-[#F0B90B]/10 border-[#F0B90B]/30',
        };
      case 'MEDIUM':
        return {
          icon: <Shield className="w-3.5 h-3.5 text-[#F0B90B]" />,
          text: t.riskCatMedium,
          className: 'bg-[#F0B90B]/15 text-[var(--accent-gold-text)] border-[#F0B90B]/30',
          boxBorder: 'border-l-[#F0B90B]',
          calloutBg: 'bg-[#F0B90B]/10 border-[#F0B90B]/30',
        };
      default:
        return {
          icon: <ShieldCheck className="w-3.5 h-3.5 text-[#0ECB81]" />,
          text: t.riskCatLow,
          className: 'bg-[#0ECB81]/15 text-[#0ECB81] border-[#0ECB81]/30',
          boxBorder: 'border-l-[#0ECB81]',
          calloutBg: 'bg-[#0ECB81]/10 border-[#0ECB81]/30',
        };
    }
  };

  const badge = getBadgeConfig();
  const manualAccentBorder = calc.isValid
    ? calc.direction === 'LONG'
      ? 'border-l-[#0ECB81]'
      : 'border-l-[#F6465D]'
    : 'border-l-[#F0B90B]';

  return (
    <div
      className={`bg-[var(--bg-card)] rounded-2xl p-5 sm:p-6 space-y-6 border border-[var(--border-main)] border-l-4 ${
        isManualMode ? manualAccentBorder : badge.boxBorder
      } shadow-xl relative`}
    >
      {/* Top Header & Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
            {t.safeEntryHeader}
          </span>
          {calc.isValid && (
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                calc.direction === 'LONG'
                  ? 'bg-[#0ECB81]/15 text-[#0ECB81] border-[#0ECB81]/30'
                  : 'bg-[#F6465D]/15 text-[#F6465D] border-[#F6465D]/30'
              }`}
            >
              {calc.direction}
            </span>
          )}
        </div>
        {!isManualMode && (
          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border ${badge.className}`}
          >
            {badge.icon}
            <span>{badge.text}</span>
          </div>
        )}
      </div>

      {/* Main Hero Output */}
      <div className="space-y-1.5">
        <div className="text-xs text-[var(--text-muted)]">
          {isManualMode ? t.posSizeManual : t.posSizeApi}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-3xl sm:text-4xl font-extrabold text-[var(--accent-gold-text)] tracking-tight font-mono">
            {calc.isValid ? formatUsdt(calc.positionSizeUsdt) : '—'}
          </span>
          <span className="text-lg font-bold text-[var(--text-main)]">USDT</span>
          {calc.isValid && (
            <CopyValueButton
              value={calc.positionSizeUsdt.toFixed(2)}
              title={t.copyValueTitle}
              copiedTitle={t.valueCopiedTitle}
              className="ml-0.5"
            />
          )}
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] pt-0.5">
          <Info className="w-3.5 h-3.5 text-[var(--accent-gold-text)] shrink-0" />
          <span>
            {t.stopLossLossPrefix}{' '}
            <strong className="text-[var(--text-main)] font-bold font-mono">
              {formatRisk(riskAmount)} USDT
            </strong>
            .
          </span>
        </div>
      </div>

      {/* Breakdown Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <div className="bg-[var(--bg-surface-soft)] rounded-xl p-3 border border-[var(--border-strong)]/60">
          <div className="text-[11px] text-[var(--text-muted)] mb-1">{t.stopLossSizePct}</div>
          <div className="text-base font-bold text-[var(--text-main)] font-mono">
            {calc.effectiveStopPercent.toFixed(2)}%
          </div>
          <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{t.distFromEntry}</div>
        </div>

        <div className="bg-[var(--bg-surface-soft)] rounded-xl p-3 border border-[var(--border-strong)]/60">
          <div className="text-[11px] text-[var(--text-muted)] mb-1">
            {isManualMode ? t.distDollarOnly : t.distDollarTicks}
          </div>
          <div className="text-base font-bold text-[var(--text-main)] font-mono">
            {formatPrice(calc.stopDistDollars, pair.pricePrecision)} $
          </div>
          {!isManualMode && (
            <div className="text-[10px] text-[var(--text-muted)] mt-0.5 font-mono">
              {calc.ticksCount.toLocaleString(language === 'en' ? 'en-US' : 'ru-RU')} {t.ticksWord}
            </div>
          )}
        </div>

        <div className="bg-[var(--bg-surface-soft)] rounded-xl p-3 border border-[var(--border-strong)]/60">
          <div className="text-[11px] text-[var(--text-muted)] mb-1">
            {isManualMode ? t.coinsQtyManual : t.coinsQtyApi}
          </div>
          <div className="text-base font-bold text-[var(--accent-gold-text)] font-mono truncate">
            {calc.formattedCoinQty}
          </div>
          {!isManualMode && (
            <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
              {pair.baseAsset} {t.lotStepNote}
            </div>
          )}
        </div>

        <div className="bg-[var(--bg-surface-soft)] rounded-xl p-3 border border-[var(--border-strong)]/60">
          <div className="text-[11px] text-[var(--text-muted)] mb-1">{t.estFeeTitle}</div>
          <div className="text-base font-bold text-[var(--text-main)] font-mono">
            {calc.isValid
              ? `${
                  calc.positionSizeUsdt * 0.01 >= 1
                    ? formatUsdt(calc.positionSizeUsdt * 0.01)
                    : formatRisk(calc.positionSizeUsdt * 0.01)
                } $`
              : '—'}
          </div>
          <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{t.estFeeSub}</div>
        </div>
      </div>

      {/* Collateral & Leverage Quick Table + Guidance Warning Box (API list mode only) */}
      {!isManualMode && (
        <>
          <div className="space-y-2 bg-[var(--bg-surface-subtle)] p-3.5 rounded-xl border border-[var(--border-main)]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)]">{t.recLeverageLabel}</span>
              <span className="text-[#0ECB81] font-bold font-mono">
                {t.upToSafe(calc.recommendedLeverageMax)}
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              {t.marginDependsNote}
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {[2, 5, 10].map((lev) => {
                const margin = calc.positionSizeUsdt / lev;
                const isSafe = lev <= calc.recommendedLeverageMax;
                return (
                  <div
                    key={lev}
                    className={`p-2 rounded-lg border text-center ${
                      isSafe
                        ? 'bg-[var(--bg-card)] border-[var(--border-strong)]'
                        : 'bg-[#F6465D]/5 border-[#F6465D]/20 opacity-60'
                    }`}
                  >
                    <div className="text-[10px] text-[var(--text-muted)] font-semibold">
                      {lev}x {t.leverageSuffix}
                    </div>
                    <div className="text-xs font-bold text-[var(--text-main)] font-mono mt-0.5">
                      {formatUsdt(margin)} $
                    </div>
                    <div className="text-[9px] text-[var(--text-muted)] mt-0.5">
                      {t.marginLabel}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            className={`p-3.5 rounded-xl border text-xs text-[var(--text-main)] flex items-start gap-2.5 ${badge.calloutBg}`}
          >
            <AlertCircle className="w-4 h-4 text-[var(--accent-gold-text)] shrink-0 mt-0.5" />
            <div className="space-y-0.5 leading-relaxed">
              <span className="font-bold">{t.tradeRecLabel} </span>
              <span>{calc.warningMessage}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
