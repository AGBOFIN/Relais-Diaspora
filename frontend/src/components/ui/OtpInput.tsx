import { useRef, useState } from 'react';
import { Button } from './Button';

// Champ OTP 6 chiffres : une seule saisie, auto-focus, collage géré.
export function OtpInput({
  length = 6,
  onComplete,
  disabled,
}: {
  length?: number;
  onComplete: (code: string) => void;
  disabled?: boolean;
}) {
  const [digits, setDigits] = useState<string[]>(Array(length).fill(''));
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  function update(next: string[]) {
    setDigits(next);
    setError('');
    if (next.every((d) => d !== '') && next.join('').length === length) {
      onComplete(next.join(''));
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/\D/g, '').slice(0, length);
    update(raw.split('').concat(Array(length).fill('')).slice(0, length) as string[]);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && e.currentTarget.value === '') {
      // rien : la valeur est centralisée dans l'input unique
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <label htmlFor="otp" className="text-sm font-medium text-encre">
        Code à {length} chiffres
      </label>
      <input
        ref={inputRef}
        id="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={length}
        value={digits.join('')}
        disabled={disabled}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        aria-invalid={!!error}
        aria-describedby="otp-aide"
        className="w-full rounded-xl border border-ligne bg-white px-4 py-3 text-center font-display text-2xl tracking-[0.5em] text-encre disabled:bg-creme"
        placeholder={'•'.repeat(length)}
      />
      <span id="otp-aide" className="text-xs text-gris">
        Code simulé en démo : <strong>000000</strong>
      </span>
      {error && (
        <span role="alert" className="text-xs font-medium text-red-700">
          {error}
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
      <OtpInput length={6} disabled={loading} onComplete={setCode} />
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
