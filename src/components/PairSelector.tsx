import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  Coins,
  ArrowUpDown,
  DollarSign,
  Percent,
} from 'lucide-react';
import { BinanceSymbolData, Language } from '../types';
import {
  formatPrice,
  formatVolumeCompact,
  fetchBtcCorrelation,
  type BtcCorrelationResult,
} from '../services/binanceApi';
import { getTranslations } from '../i18n';
import { CopyValueButton } from './CopyValueButton';
import { PairDropdown } from './PairDropdown';

interface PairSelectorProps {
  selectedPair: BinanceSymbolData | null;
  allPairs: Record<string, BinanceSymbolData>;
  onSelectPair: (symbol: string) => void;
  isManualMode: boolean;
  onToggleManualMode: (enabled: boolean) => void;
  manualPrice: number;
  onManualPriceChange: (price: number, rawText: string) => void;
  manualVolatility: number;
  onManualVolatilityChange: (vol: number) => void;
  language: Language;
}

export const PairSelector: React.FC<PairSelectorProps> = ({
  selectedPair,
  allPairs,
  onSelectPair,
  isManualMode,
  onToggleManualMode,
  manualPrice,
  onManualPriceChange,
  manualVolatility,
  onManualVolatilityChange,
  language,
}) => {
  const t = getTranslations(language);

  const [rawManualPrice, setRawManualPrice] = useState(() =>
    manualPrice > 0 ? String(manualPrice) : ''
  );
  const [rawManualVol, setRawManualVol] = useState(() => String(manualVolatility));
  const [btcCorr, setBtcCorr] = useState<BtcCorrelationResult | null>(null);
  const [isCorrLoading, setIsCorrLoading] = useState(false);

  useEffect(() => {
    if (isManualMode || !selectedPair?.symbol) {
      setBtcCorr(null);
      setIsCorrLoading(false);
      return;
    }

    let cancelled = false;
    setIsCorrLoading(true);

    fetchBtcCorrelation(selectedPair, allPairs['BTCUSDT'])
      .then((res) => {
        if (!cancelled) {
          setBtcCorr(res);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsCorrLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isManualMode, selectedPair?.symbol, allPairs['BTCUSDT']]);

  useEffect(() => {
    const parsed = parseFloat(rawManualPrice.replace(',', '.'));
    if (parsed !== manualPrice && manualPrice > 0) {
      setRawManualPrice(String(manualPrice));
    }
  }, [manualPrice]);

  useEffect(() => {
    const parsed = parseFloat(rawManualVol.replace(',', '.'));
    if (parsed !== manualVolatility && !isNaN(manualVolatility)) {
      setRawManualVol(String(manualVolatility));
    }
  }, [manualVolatility]);

  const pairsCount = Object.keys(allPairs).length;

  const handleManualPriceInput = (text: string) => {
    const clean = text.replace(/[^0-9.,]/g, '');
    setRawManualPrice(clean);

    if (clean === '') {
      onManualPriceChange(0, clean);
      return;
    }

    const num = parseFloat(clean.replace(',', '.'));
    if (!isNaN(num) && num >= 0) {
      onManualPriceChange(num, clean);
    }
  };

  const handleManualPriceBlur = () => {
    const num = parseFloat(rawManualPrice.replace(',', '.'));
    if (isNaN(num) || num <= 0) {
      setRawManualPrice('100');
      onManualPriceChange(100, '100');
    } else {
      const normalizedStr = String(num);
      setRawManualPrice(normalizedStr);
      onManualPriceChange(num, normalizedStr);
    }
  };

  const handleManualVolInput = (text: string) => {
    const clean = text.replace(/[^0-9.,]/g, '');
    if (clean === '') {
      setRawManualVol('');
      onManualVolatilityChange(0);
      return;
    }

    const num = parseFloat(clean.replace(',', '.'));
    if (!isNaN(num)) {
      if (num > 100) {
        setRawManualVol('100');
        onManualVolatilityChange(100);
      } else if (num < 0) {
        setRawManualVol('0');
        onManualVolatilityChange(0);
      } else {
        setRawManualVol(clean);
        onManualVolatilityChange(num);
      }
    } else {
      setRawManualVol(clean);
    }
  };

  const handleManualVolBlur = () => {
    if (rawManualVol.trim() === '') {
      setRawManualVol('20');
      onManualVolatilityChange(20);
      return;
    }
    const num = parseFloat(rawManualVol.replace(',', '.'));
    if (isNaN(num)) {
      setRawManualVol('20');
      onManualVolatilityChange(20);
    } else {
      const clamped = Math.max(0, Math.min(100, num));
      setRawManualVol(String(clamped));
      onManualVolatilityChange(clamped);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-main)] pb-3">
        <h2 className="text-base font-semibold text-[var(--text-main)] flex items-center gap-2 min-w-0">
          <Coins className="w-4 h-4 text-[var(--accent-gold-text)] shrink-0" />
          <span className="truncate">{t.block1Title}</span>
        </h2>

        {/* Manual Mode Toggle Switch (ON = not in list, OFF = in list) */}
        <div className="relative group shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={isManualMode}
            onClick={() => onToggleManualMode(!isManualMode)}
            title={isManualMode ? t.toggleAriaTitleOn : t.toggleAriaTitleOff}
            className="flex items-center gap-2 cursor-pointer select-none py-0.5 px-1 rounded-lg hover:bg-[var(--bg-surface-soft)] transition"
          >
            <span
              className={`text-[11px] font-medium transition-colors ${
                isManualMode
                  ? 'text-[var(--accent-gold-text)]'
                  : 'text-[var(--text-muted)] group-hover:text-[var(--text-main)]'
              }`}
            >
              {t.notInList}
            </span>
            <span
              className={`relative inline-flex items-center w-9 h-5 rounded-full transition-colors border ${
                isManualMode
                  ? 'bg-[#F0B90B] border-[#F0B90B]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-strong)]'
              }`}
            >
              <span
                className={`inline-block w-3.5 h-3.5 rounded-full transition-transform shadow ${
                  isManualMode
                    ? 'translate-x-4.5 bg-[#0B0E11]'
                    : 'translate-x-0.5 bg-[var(--text-muted)]'
                }`}
              />
            </span>
          </button>

          {/* Hover Tooltip */}
          <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute right-0 top-full mt-2 w-60 p-2.5 rounded-xl bg-[var(--bg-tooltip)] border border-[var(--border-strong)] shadow-2xl z-50 text-[11px] leading-relaxed text-[var(--text-main)]">
            {isManualMode ? (
              <>
                <span className="font-bold text-[var(--accent-gold-text)]">ON:</span>{' '}
                {t.toggleTooltipOn}
              </>
            ) : (
              <>
                <span className="font-bold text-[#0ECB81]">OFF:</span> {t.toggleTooltipOff}
              </>
            )}
          </div>
        </div>
      </div>

      {isManualMode ? (
        /* Manual Market Price & Daily Volatility Inputs */
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="manualMarketPriceInput"
                className="font-medium text-[var(--text-main)] flex items-center gap-1.5"
              >
                <DollarSign className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                <span>{t.manualMarketPrice}</span>
              </label>
              <span className="text-[11px] text-[var(--text-muted)]">{t.currentQuoteHint}</span>
            </div>
            <div className="relative rounded-xl overflow-hidden border border-[var(--border-strong)] focus-within:border-[#F0B90B] transition">
              <input
                id="manualMarketPriceInput"
                type="text"
                inputMode="decimal"
                value={rawManualPrice}
                onChange={(e) => handleManualPriceInput(e.target.value)}
                onBlur={handleManualPriceBlur}
                placeholder={t.manualPricePlaceholder}
                className="w-full bg-[var(--bg-surface)] text-[var(--text-main)] px-3.5 py-2.5 pr-16 outline-none text-sm font-bold font-mono"
              />
              <span className="absolute right-3.5 top-2.5 text-xs text-[var(--text-muted)] font-semibold">
                USDT
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="manualVolatilityInput"
                className="font-medium text-[var(--text-main)] flex items-center gap-1.5"
              >
                <Percent className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                <span>{t.dailyVolatility}</span>
              </label>
              <span className="text-[11px] text-[var(--text-muted)] font-mono">0 – 100%</span>
            </div>
            <div className="relative rounded-xl overflow-hidden border border-[var(--border-strong)] focus-within:border-[#F0B90B] transition">
              <input
                id="manualVolatilityInput"
                type="text"
                inputMode="decimal"
                value={rawManualVol}
                onChange={(e) => handleManualVolInput(e.target.value)}
                onBlur={handleManualVolBlur}
                placeholder="20"
                className="w-full bg-[var(--bg-surface)] text-[var(--text-main)] px-3.5 py-2.5 pr-12 outline-none text-sm font-bold font-mono"
              />
              <span className="absolute right-3.5 top-2.5 text-xs text-[var(--text-muted)] font-semibold">
                %
              </span>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Reusable Dropdown Container */}
          <div>
            <label className="text-xs font-medium text-[var(--text-muted)] flex items-center justify-between mb-1.5">
              <span>{t.contractLabel}</span>
              <span className="text-[11px] text-[var(--accent-gold-text)] font-mono">
                {pairsCount} {t.pairsWord} · {t.perpetualLabel}
              </span>
            </label>

            <PairDropdown
              selectedPair={selectedPair}
              allPairs={allPairs}
              onSelectPair={onSelectPair}
              language={language}
              renderTrigger={({ isOpen, toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  className="w-full bg-[var(--bg-surface-soft)] hover:bg-[var(--bg-surface)] border border-[var(--border-strong)] hover:border-[#F0B90B] px-3.5 py-2.5 rounded-xl transition duration-150 flex items-center justify-between gap-2 text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#F0B90B]/15 border border-[#F0B90B]/30 flex items-center justify-center font-bold text-xs text-[var(--accent-gold-text)] shrink-0">
                      {selectedPair?.baseAsset ? selectedPair.baseAsset.slice(0, 3) : '---'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <span className="font-bold text-sm text-[var(--text-main)] group-hover:text-[var(--accent-gold-text)] transition-colors truncate">
                          {selectedPair?.symbol || t.loadingLabel}
                        </span>
                        {selectedPair && typeof selectedPair.priceChangePercent === 'number' && (
                          <span
                            className={`text-[11px] font-mono font-medium flex items-center shrink-0 ${
                              selectedPair.priceChangePercent >= 0
                                ? 'text-[#0ECB81]'
                                : 'text-[#F6465D]'
                            }`}
                          >
                            {selectedPair.priceChangePercent >= 0 ? '+' : ''}
                            {(selectedPair.priceChangePercent || 0).toFixed(2)}%
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] font-mono truncate">
                        {t.priceLabel}{' '}
                        {selectedPair
                          ? formatPrice(selectedPair.price || 0, selectedPair.pricePrecision) + ' $'
                          : '---'}
                      </div>
                    </div>
                  </div>

                  {/* Right-side inside plate: 24h Volume & BTC Correlation */}
                  <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                    {selectedPair && (
                      <div className="flex flex-col items-end gap-0.5 font-mono">
                        <div className="flex items-center gap-1 text-[10px] sm:text-[11px]">
                          <span className="text-[var(--text-muted)]">{t.plateVolLabel}</span>
                          <span className="font-bold text-[var(--text-main)]">
                            {formatVolumeCompact(selectedPair.quoteVolume || 0)}
                          </span>
                        </div>

                        <div
                          className="flex items-center gap-1 text-[10px] sm:text-[11px]"
                          title={
                            btcCorr
                              ? t.corrTooltip(btcCorr.correlationPct, btcCorr.sampleSize)
                              : undefined
                          }
                        >
                          <span className="text-[var(--text-muted)]">{t.plateBtcCorrLabel}</span>
                          {isCorrLoading ? (
                            <span className="text-[var(--text-muted)]">{t.corrLoading}</span>
                          ) : btcCorr ? (
                            (() => {
                              const absCorr = Math.abs(btcCorr.correlationPct);
                              const isBtc = selectedPair.symbol === 'BTCUSDT';
                              let label: string = t.corrIndependent;
                              let badgeClass =
                                'bg-sky-500/15 text-sky-500 border-sky-500/30';

                              if (isBtc) {
                                label = t.corrBenchmark;
                                badgeClass =
                                  'bg-[#F0B90B]/15 text-[var(--accent-gold-text)] border-[#F0B90B]/30';
                              } else if (absCorr >= 70) {
                                label = t.corrFollowsBtc;
                                badgeClass =
                                  btcCorr.correlationPct >= 0
                                    ? 'bg-[#0ECB81]/15 text-[#0ECB81] border-[#0ECB81]/30'
                                    : 'bg-[#F6465D]/15 text-[#F6465D] border-[#F6465D]/30';
                              } else if (absCorr >= 40) {
                                label = t.corrModerate;
                                badgeClass =
                                  'bg-[#F0B90B]/15 text-[var(--accent-gold-text)] border-[#F0B90B]/30';
                              }

                              return (
                                <span className="flex items-center gap-1">
                                  <span className="font-bold text-[var(--text-main)]">
                                    {btcCorr.correlationPct > 0
                                      ? `+${btcCorr.correlationPct}%`
                                      : `${btcCorr.correlationPct}%`}
                                  </span>
                                  <span
                                    className={`text-[9px] px-1.5 py-0.5 rounded font-sans font-semibold border leading-none ${badgeClass}`}
                                  >
                                    {label}
                                  </span>
                                </span>
                              );
                            })()
                          ) : (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </div>
                      </div>
                    )}

                    <ChevronDown
                      className={`w-4 h-4 text-[var(--text-muted)] transition-transform duration-200 shrink-0 ${
                        isOpen ? 'rotate-180 text-[var(--accent-gold-text)]' : ''
                      }`}
                    />
                  </div>
                </button>
              )}
            />
          </div>

          {/* Live Market Metrics Card */}
          {selectedPair && (
            <div className="grid grid-cols-2 gap-2.5 bg-[var(--bg-surface-subtle)] p-3 rounded-xl border border-[var(--border-main)]">
              <div>
                <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                  <span>{t.metricCurrentPrice}</span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-sm font-bold text-[var(--text-main)] font-mono">
                    {formatPrice(selectedPair.price || 0, selectedPair.pricePrecision)} $
                  </span>
                  <CopyValueButton
                    value={
                      selectedPair.price > 0
                        ? formatPrice(selectedPair.price, selectedPair.pricePrecision)
                        : ''
                    }
                    title={t.copyValueTitle}
                    copiedTitle={t.valueCopiedTitle}
                    iconSize="xs"
                  />
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                  <span>{t.metric24hVol}</span>
                </div>
                <div className="text-sm font-bold text-[var(--accent-gold-text)] mt-0.5 font-mono flex items-center gap-1">
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>±{(selectedPair.volRangePercent || 0).toFixed(2)}%</span>
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[var(--text-muted)]">{t.metric24hMinMax}</div>
                <div className="text-[11px] text-[var(--text-main)] font-semibold mt-0.5 font-mono truncate">
                  {formatPrice(selectedPair.low || 0, selectedPair.pricePrecision)} /{' '}
                  {formatPrice(selectedPair.high || 0, selectedPair.pricePrecision)}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[var(--text-muted)]">{t.metric24hVolTick}</div>
                <div className="text-[11px] text-[var(--text-main)] font-semibold mt-0.5 font-mono">
                  {formatVolumeCompact(selectedPair.quoteVolume || 0)} / {selectedPair.tickSize ?? 0.01}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
