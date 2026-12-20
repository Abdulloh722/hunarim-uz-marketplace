import { Globe } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from '../../i18n/translations';

interface LanguageSwitcherProps {
  compact?: boolean;
  className?: string;
}

export function LanguageSwitcher({ compact = false, className = '' }: LanguageSwitcherProps) {
  const { language, setLanguage, t } = useLanguage();

  const hasDisplayOverride = /\b(hidden|flex|block|inline-block|grid)\b/.test(className);

  return (
    <div
      role="group"
      aria-label={t('nav.languageAria')}
      className={`${hasDisplayOverride ? '' : 'inline-flex '}items-center rounded-md border border-[#e4e2da] dark:border-[#272c36] bg-white dark:bg-[#171a20] p-0.5 shrink-0 ${className}`.trim()}
    >
      {!compact && (
        <span className="pl-2 pr-1 text-[#525866] dark:text-[#a1a7b3]" aria-hidden="true">
          <Globe className="w-3.5 h-3.5" />
        </span>
      )}
      {SUPPORTED_LANGUAGES.map((code) => {
        const isActive = language === code;
        const meta = LANGUAGE_LABELS[code];
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            aria-pressed={isActive}
            aria-label={meta.name}
            title={meta.name}
            data-testid={`lang-btn-${code}`}
            className={`px-2 py-1 min-h-8 rounded text-[11px] font-semibold tracking-wide transition-all active:scale-95 whitespace-nowrap ${
              isActive
                ? 'bg-[#1d4e89] text-white dark:bg-[#4b83c9] dark:text-[#0b1220]'
                : 'text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0] hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]'
            }`}
          >
            {meta.code}
          </button>
        );
      })}
    </div>
  );
}
