import React from 'react';
import {
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  Sun,
  Moon,
  Languages,
} from 'lucide-react';
import { ApiConnectionState } from '../services/binanceApi';
import { Language, ThemeMode } from '../types';
import { getTranslations } from '../i18n';

interface HeaderProps {
  status: ApiConnectionState;
  statusMessage: string;
  pairsCount: number;
  isLoading: boolean;
  onRefresh: () => void;
  isManualMode?: boolean;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
}

export const Header: React.FC<HeaderProps> = ({
  status,
  pairsCount,
  isLoading,
  onRefresh,
  isManualMode = false,
  language,
  onLanguageChange,
  theme,
  onThemeChange,
}) => {
  const t = getTranslations(language);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
      {/* Left: API Status + Language & Theme Controls right beside it */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {isManualMode ? (
          <span className="flex items-center gap-1.5 text-[var(--accent-gold-text)] font-medium">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{t.manualModeStatus}</span>
          </span>
        ) : isLoading ? (
          <span className="flex items-center gap-1.5 text-[var(--accent-gold-text)] font-medium">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>{t.syncingStatus}</span>
          </span>
        ) : status === 'live' ? (
          <span className="flex items-center gap-1.5 text-[#0ECB81] font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{t.apiTitle}</span>
            <span className="text-[11px] text-[var(--text-muted)]">
              ({pairsCount} {t.pairsWord})
            </span>
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-[var(--accent-gold-text)] font-medium">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>
              {t.offlineMode} ({pairsCount} {t.pairsWord})
            </span>
          </span>
        )}

        {/* Language Switcher (RU / EN) & Theme Switcher (Dark / Light) */}
        <div className="flex items-center gap-1.5 pl-2 border-l border-[var(--border-main)]">
          <div
            className="flex items-center bg-[var(--bg-card)] border border-[var(--border-strong)] rounded-lg p-0.5"
            title={t.switchLanguageTitle}
          >
            <Languages className="w-3 h-3 text-[var(--text-muted)] ml-1.5 mr-1 shrink-0" />
            <button
              type="button"
              onClick={() => onLanguageChange('ru')}
              className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                language === 'ru'
                  ? 'bg-[#F0B90B] text-[#0B0E11]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              RU
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                language === 'en'
                  ? 'bg-[#F0B90B] text-[#0B0E11]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
            title={theme === 'dark' ? t.switchToLight : t.switchToDark}
            className="p-1.5 rounded-lg bg-[var(--bg-card)] hover:bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--accent-gold-text)] transition cursor-pointer flex items-center gap-1 shadow-sm"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-[#F0B90B]" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#475569]" />
            )}
          </button>
        </div>
      </div>

      {/* Right: Refresh Quotes button (when API is active) */}
      {!isManualMode && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-strong)] text-[var(--text-main)] hover:text-[var(--accent-gold-text)] font-medium text-xs transition duration-150 flex items-center gap-1.5 disabled:opacity-60 cursor-pointer shadow-sm"
          title={t.refreshQuotes}
        >
          <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin text-[#F0B90B]' : ''}`} />
          <span>{t.refreshQuotes}</span>
        </button>
      )}
    </div>
  );
};
