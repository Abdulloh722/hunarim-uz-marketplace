import type { ReactNode } from 'react';

interface GlowingFieldProps {
  children: ReactNode;
  className?: string;
  rounded?: 'md' | 'lg' | 'full';
}

const ROUNDED_CLASSES: Record<NonNullable<GlowingFieldProps['rounded']>, string> = {
  md: 'rounded-md',
  lg: 'rounded-lg',
  full: 'rounded-full',
};

export function GlowingField({
  children,
  className = '',
  rounded = 'md',
}: GlowingFieldProps) {
  return (
    <div className={`ai-glow-shell ${ROUNDED_CLASSES[rounded]} ${className}`.trim()}>
      {children}
    </div>
  );
}
