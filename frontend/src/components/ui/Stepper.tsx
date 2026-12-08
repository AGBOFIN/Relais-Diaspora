import { useEffect, useRef } from 'react';

export interface Step {
  key: string;
  label: string;
  done: boolean;
  current?: boolean;
  at?: string;
}

// Frise horodatée : étapes passées remplies, étape courante en or, futures en pointillés.
// La ligne de progression se remplit et chaque étape apparaît avec un rebond.
export function Stepper({ steps, title }: { steps: Step[]; title?: string }) {
  const doneCount = steps.filter((s) => s.done).length;
  const ratio = steps.length ? doneCount / steps.length : 0;
  return (
    <div>
      {/* Progression globale : fine barre animée (transform only). */}
      <div
        aria-hidden="true"
        className="mb-4 h-1.5 overflow-hidden rounded-full bg-ligne"
      >
        <div
          className="h-full origin-left rounded-full bg-vert transition-transform duration-700 ease-out"
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
      <ol aria-label={title ?? 'Étapes de la mission'} className="flex flex-col">
        {steps.map((step, i) => (
          <li
            key={step.key}
            className="relative flex animate-pop gap-3 pb-5 last:pb-0"
            style={{ animationDelay: `${Math.min(i, 6) * 70}ms` }}
          >
            {i < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={`absolute left-[9px] top-5 h-full w-0.5 origin-top animate-grow-y ${
                  step.done ? 'bg-vert' : 'bg-ligne'
                }`}
                style={{ animationDuration: '0.5s', animationDelay: `${i * 90}ms` }}
              />
            )}
            <span
              aria-hidden="true"
              className={`mt-1 h-[19px] w-[19px] shrink-0 rounded-full border-2 ${
                step.done
                  ? 'border-vert bg-vert'
                  : step.current
                    ? 'border-or bg-or'
                    : 'border-ligne bg-white'
              }`}
            />
            <div className="min-w-0">
              <p
                className={`text-sm font-medium ${
                  step.done || step.current ? 'text-encre' : 'text-gris'
                }`}
              >
                {step.label}
                {step.at && <span className="ml-2 text-xs font-normal text-gris">{step.at}</span>}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function useAnnounce(): (message: string) => void {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!ref.current) {
      ref.current = document.createElement('div');
      ref.current.setAttribute('aria-live', 'polite');
      ref.current.className = 'sr-only';
      document.body.appendChild(ref.current);
    }
    return () => {
      ref.current?.remove();
      ref.current = null;
    };
  }, []);
  return (message: string) => {
    if (ref.current) ref.current.textContent = message;
  };
}
