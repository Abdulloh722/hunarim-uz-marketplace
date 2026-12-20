import { AlertCircle, CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

export function StatusLabel({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const colorMap: Record<Tone, string> = {
    success: 'text-[#15803d] dark:text-[#4ade80]',
    warning: 'text-[#b45309] dark:text-[#fbbf24]',
    danger: 'text-[#b91c1c] dark:text-[#f87171]',
    neutral: 'text-[#525866] dark:text-[#a1a7b3]',
    info: 'text-[#1d4e89] dark:text-[#7db3f5]',
  };

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
      ? Clock
      : tone === 'danger'
      ? XCircle
      : tone === 'info'
      ? ShieldCheck
      : AlertCircle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorMap[tone]}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
