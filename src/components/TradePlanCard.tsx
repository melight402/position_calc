import React, { useState } from 'react';
import {
  Target,
  Copy,
  Check,
  TrendingUp,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { BinanceSymbolData, CalculationResult, Language } from '../types';
import { formatPrice, formatUsdt, formatRisk } from '../services/binanceApi';
import { getTranslations } from '../i18n';
import { CopyValueButton } from './CopyValueButton';

interface TradePlanCardProps {
  pair: BinanceSymbolData;
  calc: CalculationResult;
  riskAmount: number;
  isManualMode?: boolean;
  language: Language;
}

export const TradePlanCard: React.FC<TradePlanCardProps> = ({
  pair,
  calc,
  riskAmount,
  isManualMode = false,
  language,
}) => {
  const t = getTranslations(language);
  const [copied, setCopied] = useState(false);

  const isLong = calc.direction === 'LONG';
  const numRisk = Number(riskAmount) || 0;

  const copyOrderDetails = () => {
    if (!calc.isValid) return;
    const text = isManualMode
      ? `
${t.copyManualTitle}
${t.copyDirection} ${calc.direction}
${t.copyEntry} ${formatPrice(calc.entryPrice, pair.pricePrecision)} $
${t.copyPosSize} ${formatUsdt(calc.positionSizeUsdt)} USDT (${calc.formattedCoinQty} ${t.coinsWord})
${t.copySl} ${formatPrice(calc.stopLossPrice, pair.pricePrecision)} $ (-${formatRisk(numRisk)} USDT / -${calc.effectiveStopPercent.toFixed(2)}%)
${t.copyTp(1, '1:1.5')} ${formatPrice(calc.tp1Price, pair.pricePrecision)} $ (+${formatRisk(numRisk * 1.5)} USDT)
${t.copyTp(2, '1:2.0')} ${formatPrice(calc.tp2Price, pair.pricePrecision)} $ (+${formatRisk(numRisk * 2.0)} USDT)
${t.copyTp(3, '1:3.0')} ${formatPrice(calc.tp3Price, pair.pricePrecision)} $ (+${formatRisk(numRisk * 3.0)} USDT)
`.trim()
      : `
${t.copyApiTitle}
${t.copyInstrument} ${pair.symbol} (${calc.direction})
${t.copyEntry} ${formatPrice(calc.entryPrice, pair.pricePrecision)} $
${t.copyPosSize} ${formatUsdt(calc.positionSizeUsdt)} USDT (${calc.formattedCoinQty} ${pair.baseAsset})
${t.copySl} ${formatPrice(calc.stopLossPrice, pair.pricePrecision)} $ (-${formatRisk(numRisk)} USDT / -${calc.effectiveStopPercent.toFixed(2)}%)
${t.copyTp(1, '1:1.5')} ${formatPrice(calc.tp1Price, pair.pricePrecision)} $ (+${formatRisk(numRisk * 1.5)} USDT)
${t.copyTp(2, '1:2.0')} ${formatPrice(calc.tp2Price, pair.pricePrecision)} $ (+${formatRisk(numRisk * 2.0)} USDT)
${t.copyTp(3, '1:3.0')} ${formatPrice(calc.tp3Price, pair.pricePrecision)} $ (+${formatRisk(numRisk * 3.0)} USDT)
${t.copyRecLev} ${calc.recommendedLeverageMax}x
`.trim();

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-[var(--bg-card)] rounded-2xl p-5 sm:p-6 space-y-5 border border-[var(--border-main)] shadow-xl">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--text-main)] flex items-center gap-2">
          <Target className="w-4 h-4 text-[var(--accent-gold-text)]" />
          <span>{t.tradePlanTitle}</span>
        </h3>
        <span
          className={`text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0 ${
            isLong
              ? 'bg-[#0ECB81]/15 text-[#0ECB81] border border-[#0ECB81]/30'
              : 'bg-[#F6465D]/15 text-[#F6465D] border border-[#F6465D]/30'
          }`}
        >
          {isLong ? (
            <ArrowUpRight className="w-3.5 h-3.5" />
          ) : (
            <ArrowDownRight className="w-3.5 h-3.5" />
          )}
          <span>{calc.direction}</span>
        </span>
      </div>

      {/* Target Price Levels Table */}
      <div className="space-y-2">
        {/* Entry Level */}
        <div className="p-3 rounded-xl bg-[var(--bg-surface-soft)] border border-[var(--border-strong)]/60 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#F0B90B]"></span>
            <span className="font-medium text-[var(--text-muted)]">{t.entryPriceLabel}</span>
          </div>
          <div className="flex items-center gap-1.5 font-mono font-bold text-sm text-[var(--text-main)]">
            <span>{formatPrice(calc.entryPrice, pair.pricePrecision)} $</span>
            <CopyValueButton
              value={calc.entryPrice > 0 ? formatPrice(calc.entryPrice, pair.pricePrecision) : ''}
              title={t.copyValueTitle}
              copiedTitle={t.valueCopiedTitle}
              iconSize="xs"
            />
          </div>
        </div>

        {/* Stop Loss Level */}
        <div className="p-3 rounded-xl bg-[#F6465D]/10 border border-[#F6465D]/30 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#F6465D]" />
            <div>
              <span className="font-bold text-[#F6465D]">{t.slLevelLabel}</span>
              <span className="text-[10px] text-[var(--text-muted)] block">
                {t.fixedLossLabel} -{formatRisk(numRisk)} USDT
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 font-mono font-bold text-sm text-[#F6465D]">
              <span>
                {calc.isValid ? `${formatPrice(calc.stopLossPrice, pair.pricePrecision)} $` : '—'}
              </span>
              {calc.isValid && (
                <CopyValueButton
                  value={formatPrice(calc.stopLossPrice, pair.pricePrecision)}
                  title={t.copyValueTitle}
                  copiedTitle={t.valueCopiedTitle}
                  iconSize="xs"
                />
              )}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] font-mono">
              -{calc.effectiveStopPercent.toFixed(2)}%
            </div>
          </div>
        </div>

        {/* Take Profit 1 */}
        <div className="p-3 rounded-xl bg-[#0ECB81]/5 border border-[#0ECB81]/25 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0ECB81]" />
            <div>
              <span className="font-semibold text-[#0ECB81]">{t.tpLabel(1, '1 : 1.5')}</span>
              <span className="text-[10px] text-[var(--text-muted)] block">
                {t.profitLabel} +{formatRisk(numRisk * 1.5)} USDT
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 font-mono font-bold text-sm text-[#0ECB81]">
              <span>
                {calc.isValid ? `${formatPrice(calc.tp1Price, pair.pricePrecision)} $` : '—'}
              </span>
              {calc.isValid && (
                <CopyValueButton
                  value={formatPrice(calc.tp1Price, pair.pricePrecision)}
                  title={t.copyValueTitle}
                  copiedTitle={t.valueCopiedTitle}
                  iconSize="xs"
                />
              )}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] font-mono">
              +{(calc.effectiveStopPercent * 1.5).toFixed(2)}%
            </div>
          </div>
        </div>

        {/* Take Profit 2 */}
        <div className="p-3 rounded-xl bg-[#0ECB81]/5 border border-[#0ECB81]/25 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0ECB81]" />
            <div>
              <span className="font-semibold text-[#0ECB81]">{t.tpLabel(2, '1 : 2.0')}</span>
              <span className="text-[10px] text-[var(--text-muted)] block">
                {t.profitLabel} +{formatRisk(numRisk * 2.0)} USDT
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 font-mono font-bold text-sm text-[#0ECB81]">
              <span>
                {calc.isValid ? `${formatPrice(calc.tp2Price, pair.pricePrecision)} $` : '—'}
              </span>
              {calc.isValid && (
                <CopyValueButton
                  value={formatPrice(calc.tp2Price, pair.pricePrecision)}
                  title={t.copyValueTitle}
                  copiedTitle={t.valueCopiedTitle}
                  iconSize="xs"
                />
              )}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] font-mono">
              +{(calc.effectiveStopPercent * 2.0).toFixed(2)}%
            </div>
          </div>
        </div>

        {/* Take Profit 3 */}
        <div className="p-3 rounded-xl bg-[#0ECB81]/5 border border-[#0ECB81]/25 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0ECB81]" />
            <div>
              <span className="font-semibold text-[#0ECB81]">{t.tpLabel(3, '1 : 3.0')}</span>
              <span className="text-[10px] text-[var(--text-muted)] block">
                {t.profitLabel} +{formatRisk(numRisk * 3.0)} USDT
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 font-mono font-bold text-sm text-[#0ECB81]">
              <span>
                {calc.isValid ? `${formatPrice(calc.tp3Price, pair.pricePrecision)} $` : '—'}
              </span>
              {calc.isValid && (
                <CopyValueButton
                  value={formatPrice(calc.tp3Price, pair.pricePrecision)}
                  title={t.copyValueTitle}
                  copiedTitle={t.valueCopiedTitle}
                  iconSize="xs"
                />
              )}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] font-mono">
              +{(calc.effectiveStopPercent * 3.0).toFixed(2)}%
            </div>
          </div>
        </div>
      </div>

      {/* Copy Order Action */}
      <div className="pt-1">
        <button
          type="button"
          onClick={copyOrderDetails}
          className="w-full py-2.5 px-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:text-[var(--accent-gold-text)] flex items-center justify-center gap-2 transition cursor-pointer shadow"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-[#0ECB81]" />
              <span className="text-[#0ECB81]">{t.copiedMsg}</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>{isManualMode ? t.copyBtnLabelManual : t.copyBtnLabel}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
