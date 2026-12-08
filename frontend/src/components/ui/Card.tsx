import type { ReactNode } from 'react';

export function Card({
  children,
  className = '',
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const cls = `animate-fade-up rounded-2xl border border-ligne bg-white p-4 text-left shadow-soft ${className}`;
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${cls} w-full cursor-pointer`}>
        {children}
      </button>
    );
  }
  return <div className={cls}>{children}</div>;
}

export function Tag({
  children,
  tone = 'vert',
}: {
  children: ReactNode;
  tone?: 'vert' | 'or' | 'gris' | 'rouge' | 'bleu';
}) {
  const tones = {
    vert: 'bg-vert/10 text-vert',
    or: 'bg-or/20 text-encre',
    gris: 'bg-gris/10 text-gris',
    rouge: 'bg-red-100 text-red-800',
    bleu: 'bg-sky-100 text-sky-900',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
