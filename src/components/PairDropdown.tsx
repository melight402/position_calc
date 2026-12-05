import React, { useState, useRef, useEffect } from 'react';
import { Search, X, BarChart2 } from 'lucide-react';
import { BinanceSymbolData, Language } from '../types';
import { formatPrice, formatVolumeCompact } from '../services/binanceApi';
import { getTranslations } from '../i18n';

type VolumeUnit = 'K' | 'M';

export interface PairDropdownTriggerProps {
  isOpen: boolean;
  toggle: () => void;
}

interface PairDropdownProps {
  selectedPair: BinanceSymbolData | null;
  allPairs: Record<string, BinanceSymbolData>;
  onSelectPair: (symbol: string) => void;
  language: Language;
  renderTrigger: (props: PairDropdownTriggerProps) => React.ReactNode;
  className?: string;
  menuClassName?: string;
}

const TOP_SYMBOLS = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'DOGEUSDT',
  'SUIUSDT',
  'ADAUSDT',
  'AVAXUSDT',
  'NEARUSDT',
  'LINKUSDT',
];

export const PairDropdown: React.FC<PairDropdownProps> = ({
  selectedPair,
  allPairs,
  onSelectPair,
  language,
  renderTrigger,
  className = '',
  menuClassName = 'left-0 right-0',
}) => {
  const t = getTranslations(language);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'top' | 'volatile'>('all');
  const [volumeUnit, setVolumeUnit] = useState<VolumeUnit>('M');
  const [minVolumeText, setMinVolumeText] = useState('');

  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  const parsedMinVol = parseFloat(minVolumeText.replace(',', '.'));
  const hasVolumeFilter = !isNaN(parsedMinVol) && parsedMinVol > 0;
  const minVolumeUsdt = hasVolumeFilter
    ? parsedMinVol * (volumeUnit === 'M' ? 1_000_000 : 1_000)
    : 0;

  const symbolList = Object.keys(allPairs);

  const filteredSymbols = symbolList
    .filter((sym) => {
      const pair = allPairs[sym];
      if (!pair) return false;

      // 1. Search query
      const matchQuery =
        sym.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pair.baseAsset.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchQuery) return false;

      // 2. Minimum 24h USDT volume filter (combined with any active tab)
      if (hasVolumeFilter) {
        const volUsdt = typeof pair.quoteVolume === 'number' ? pair.quoteVolume : 0;
        if (volUsdt < minVolumeUsdt) return false;
      }

      // 3. Tab filter
      if (filterTab === 'top') {
        return TOP_SYMBOLS.includes(sym);
      }
      if (filterTab === 'volatile') {
        return pair.volRangePercent >= 15;
      }
      return true;
    })
    .sort((a, b) => {
      if (filterTab === 'volatile') {
        return (allPairs[b]?.volRangePercent || 0) - (allPairs[a]?.volRangePercent || 0);
      }
      if (hasVolumeFilter) {
        return (allPairs[b]?.quoteVolume || 0) - (allPairs[a]?.quoteVolume || 0);
      }
      return a.localeCompare(b);
    });

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
      {renderTrigger({
        isOpen,
        toggle: () => setIsOpen((prev) => !prev),
      })}

      {isOpen && (
        <div
          className={`absolute top-full mt-2 bg-[var(--bg-card)] border border-[var(--border-strong)] rounded-xl shadow-2xl z-50 p-2.5 space-y-2 backdrop-blur-xl ${menuClassName}`}
        >
          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--text-muted)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full bg-[var(--bg-surface)] text-[var(--text-main)] pl-8 pr-8 py-1.5 text-xs rounded-lg border border-[var(--border-strong)] outline-none focus:border-[#F0B90B] transition placeholder:text-[var(--text-muted)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Filter Tabs */}
          <div className="flex items-center justify-between gap-1 border-b border-[var(--border-main)] pb-1.5 text-[11px]">
            <div className="flex gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  filterTab === 'all'
                    ? 'bg-[#F0B90B] text-[#0B0E11] font-bold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                {t.tabAll} ({symbolList.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('top')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  filterTab === 'top'
                    ? 'bg-[#F0B90B] text-[#0B0E11] font-bold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                {t.tabTop}
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('volatile')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  filterTab === 'volatile'
                    ? 'bg-[#F0B90B] text-[#0B0E11] font-bold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                {t.tabVolatile}
              </button>
            </div>
            <span className="text-[10px] text-[var(--text-muted)] font-mono pr-1 shrink-0">
              {filteredSymbols.length} {t.pcsUnit}
            </span>
          </div>

          {/* 24h USDT Volume Filter Row */}
          <div className="flex items-center gap-1.5 bg-[var(--bg-surface-subtle)] p-1.5 rounded-lg border border-[var(--border-main)]">
            <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] shrink-0 pl-1">
              <BarChart2 className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
              <span>{t.volFromLabel}</span>
            </div>

            <div className="relative flex-1 min-w-0">
              <input
                type="text"
                inputMode="decimal"
                value={minVolumeText}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9.,]/g, '');
                  setMinVolumeText(clean);
                }}
                placeholder={volumeUnit === 'M' ? t.volPlaceholderM : t.volPlaceholderK}
                aria-label={t.volFilterAria}
                className="w-full bg-[var(--bg-card)] text-[var(--text-main)] pl-2.5 pr-6 py-1 text-xs rounded-md border border-[var(--border-strong)] outline-none focus:border-[#F0B90B] font-mono transition placeholder:text-[var(--text-muted)]/60"
              />
              {minVolumeText && (
                <button
                  type="button"
                  onClick={() => setMinVolumeText('')}
                  aria-label={t.clearVolAria}
                  className="absolute right-1.5 top-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="flex items-center bg-[var(--bg-card)] p-0.5 rounded-md border border-[var(--border-strong)] shrink-0 text-[11px]">
              <button
                type="button"
                onClick={() => setVolumeUnit('K')}
                className={`px-2 py-0.5 rounded transition cursor-pointer ${
                  volumeUnit === 'K'
                    ? 'bg-[#F0B90B] text-[#0B0E11] font-bold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {t.unitK}
              </button>
              <button
                type="button"
                onClick={() => setVolumeUnit('M')}
                className={`px-2 py-0.5 rounded transition cursor-pointer ${
                  volumeUnit === 'M'
                    ? 'bg-[#F0B90B] text-[#0B0E11] font-bold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {t.unitM}
              </button>
            </div>
          </div>

          {/* Symbols List */}
          <div className="max-h-64 overflow-y-auto custom-scrollbar space-y-1 pr-1">
            {filteredSymbols.length === 0 ? (
              <div className="text-center py-6 space-y-2">
                <div className="text-xs text-[var(--text-muted)]">{t.noPairsFound}</div>
                {(searchQuery || hasVolumeFilter || filterTab !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setMinVolumeText('');
                      setFilterTab('all');
                    }}
                    className="text-[11px] text-[var(--accent-gold-text)] hover:underline cursor-pointer"
                  >
                    {t.resetFilters}
                  </button>
                )}
              </div>
            ) : (
              filteredSymbols.map((sym) => {
                const pair = allPairs[sym];
                if (!pair) return null;
                const isSelected = selectedPair?.symbol === sym;
                const changePercent =
                  typeof pair.priceChangePercent === 'number' ? pair.priceChangePercent : 0;
                const isUp = changePercent >= 0;
                const vol = typeof pair.volRangePercent === 'number' ? pair.volRangePercent : 0;

                return (
                  <div
                    key={sym}
                    onClick={() => {
                      onSelectPair(sym);
                      setIsOpen(false);
                    }}
                    className={`p-2 rounded-lg text-xs cursor-pointer flex justify-between items-center transition ${
                      isSelected
                        ? 'bg-[#F0B90B]/15 border border-[#F0B90B]/40 text-[var(--accent-gold-text)] font-bold'
                        : 'text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold truncate">{sym}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                          isUp
                            ? 'bg-[#0ECB81]/15 text-[#0ECB81]'
                            : 'bg-[#F6465D]/15 text-[#F6465D]'
                        }`}
                      >
                        {isUp ? '+' : ''}
                        {changePercent.toFixed(1)}%
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className="text-[10px] text-[var(--text-muted)] font-mono hidden sm:inline"
                        title={t.quoteVolTooltip}
                      >
                        {formatVolumeCompact(pair.quoteVolume || 0)}
                      </span>
                      <span className="text-[var(--text-main)] font-mono">
                        {formatPrice(pair.price || 0, pair.pricePrecision)} $
                      </span>
                      <span
                        className={`font-mono text-[11px] ${
                          vol >= 35
                            ? 'text-[#F6465D] font-bold'
                            : vol >= 15
                              ? 'text-[var(--accent-gold-text)]'
                              : 'text-[#0ECB81]'
                        }`}
                        title={t.dailyRangeTooltip}
                      >
                        ±{vol.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
