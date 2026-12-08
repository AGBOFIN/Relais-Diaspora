import { useRef, useState } from 'react';
import { Button } from './Button';
import { SuccessCheck } from './SuccessCheck';

// OTP en six cases : un seul <input> invisible couvre les cases (collage,
// auto-complétion et tests e2e préservés) ; les cases n'affichent que les
// chiffres et déplacent l'anneau de focus visuellement.
export function OtpInput({
  length = 6,
  onComplete,
  onChange,
  disabled,
  demoCode,
  success = false,
  invalid = false,
}: {
  length?: number;
  onComplete?: (code: string) => void;
  onChange?: (code: string) => void;
  disabled?: boolean;
  demoCode?: string;
  success?: boolean;
  invalid?: boolean;
}) {
  const [digits, setDigits] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  function update(raw: string) {
    const next = raw.replace(/\D/g, '').slice(0, length);
    setDigits(next);
    onChange?.(next);
    if (next.length === length) onComplete?.(next);
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <label htmlFor="otp" className="text-sm font-medium text-encre">
        Code à {length} chiffres
      </label>
      <div className="relative">
        {/* Cases visuelles */}
        <div
          aria-hidden="true"
          className={`flex gap-2 ${invalid ? 'animate-shake' : ''}`}
          onClick={() => inputRef.current?.focus()}
        >
          {Array.from({ length }, (_, i) => {
            const active = !success && !disabled && i === digits.length;
            return (
              <span
                key={i}
                className={`otp-box flex h-12 w-10 items-center justify-center rounded-xl border-2 bg-white font-display text-xl font-bold ${
                  success
                    ? 'border-vert bg-vert-doux text-vert'
                    : invalid
                      ? 'border-red-400 text-encre'
                      : active
                        ? 'border-vert text-encre'
                        : 'border-ligne text-encre'
                }`}
              >
                {success ? '✓' : digits[i] ?? ''}
              </span>
            );
          })}
        </div>
        {success && (
          <span className="absolute -bottom-9 left-1/2 -translate-x-1/2">
            <SuccessCheck size={34} />
          </span>
        )}
        {/* Champ réel : invisible mais focalisable (collage, autofill, tests). */}
        <input
          ref={inputRef}
          id="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={length}
          value={digits}
          disabled={disabled || success}
          onChange={(e) => update(e.target.value)}
          onPaste={(e) => {
            e.preventDefault();
            update(e.clipboardData.getData('text'));
          }}
          aria-invalid={invalid || undefined}
          aria-describedby={demoCode ? 'otp-aide' : undefined}
          className="absolute inset-0 h-full w-full cursor-text text-transparent opacity-0"
        />
      </div>
      {demoCode && (
        <span id="otp-aide" className="text-xs text-gris">
          Code simulé en démonstration : <strong>{demoCode}</strong>
        </span>
      )}
    </div>
  );
}

export function OtpForm({
  onSubmit,
  loading,
  error,
}: {
  onSubmit: (code: string) => void;
  loading: boolean;
  error?: string;
}) {
  const [code, setCode] = useState('');
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === 6) onSubmit(code);
      }}
    >
      <OtpInput length={6} disabled={loading} onChange={setCode} onComplete={setCode} invalid={!!error} />
      {error && (
        <p role="alert" className="text-center text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" loading={loading} disabled={code.length !== 6}>
        Vérifier le code
      </Button>
    </form>
  );
}
