import React from 'react';
import { Link } from 'react-router-dom';
import { Search, Sparkles, Hammer, Palette, Scissors, Layers } from 'lucide-react';

interface EmptyArtisanCategoriesStateProps {
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaTo?: string;
}

export const EmptyArtisanCategoriesState: React.FC<EmptyArtisanCategoriesStateProps> = ({
  title = 'Hozircha hech qanday mahsulot topilmadi',
  subtitle = 'Usta kabineti orqali birinchi hunarmandchilik mahsuloti yoki kategoriyasini qo‘shishingiz mumkin.',
  ctaLabel = 'Usta bo‘lish',
  ctaTo = '/artisan/apply',
}) => {
  return (
    <div className="mt-6 rounded-2xl border border-slate-800/80 bg-slate-900/50 px-6 py-14 text-center shadow-sm">
      <div className="relative mx-auto mb-6 flex h-32 w-32 items-center justify-center">
        {/* Orbiting / floating craft icons */}
        <span className="craft-orbit craft-orbit-1 flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/10 text-amber-300">
          <Palette className="h-4 w-4" />
        </span>
        <span className="craft-orbit craft-orbit-2 flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/10 text-sky-300">
          <Hammer className="h-4 w-4" />
        </span>
        <span className="craft-orbit craft-orbit-3 flex h-9 w-9 items-center justify-center rounded-xl border border-rose-400/30 bg-rose-500/10 text-rose-300">
          <Scissors className="h-4 w-4" />
        </span>
        <span className="craft-orbit craft-orbit-4 flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300">
          <Layers className="h-4 w-4" />
        </span>

        {/* Center magnifying glass */}
        <div className="craft-lens relative z-10 flex h-16 w-16 items-center justify-center rounded-full border border-slate-700 bg-slate-950 text-amber-400 shadow-lg">
          <Search className="h-7 w-7" />
          <Sparkles className="absolute -right-1 -top-1 h-4 w-4 text-amber-300 animate-pulse" />
        </div>
      </div>

      <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">{subtitle}</p>

      {ctaTo && (
        <div className="mt-6 flex justify-center">
          <Link
            to={ctaTo}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-medium text-slate-950 transition hover:bg-amber-400"
          >
            {ctaLabel}
          </Link>
        </div>
      )}

      <style>{`
        .craft-lens {
          animation: craftPulse 2.8s ease-in-out infinite;
        }
        .craft-orbit {
          position: absolute;
          animation: craftFloat 4.2s ease-in-out infinite;
        }
        .craft-orbit-1 { top: 2px; left: 10px; animation-delay: 0s; }
        .craft-orbit-2 { top: 10px; right: 4px; animation-delay: 1.05s; }
        .craft-orbit-3 { bottom: 6px; left: 14px; animation-delay: 2.1s; }
        .craft-orbit-4 { bottom: 8px; right: 12px; animation-delay: 3.15s; }

        @keyframes craftFloat {
          0%, 100% { transform: translateY(0px) scale(1); opacity: 0.85; }
          50% { transform: translateY(-6px) scale(1.06); opacity: 1; }
        }
        @keyframes craftPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
      `}</style>
    </div>
  );
};