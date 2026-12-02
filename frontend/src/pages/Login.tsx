import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/ui/Layout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { AuthChallenge } from '../lib/types';

function destinationFor(role: string, fallback?: string): string {
  if (fallback) return fallback;
  if (role === 'client') return '/missions';
  if (role === 'provider') return '/demandes';
  return '/gestion';
}

export default function Login() {
  const { login, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState<AuthChallenge | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      setChallenge(await login(email, password));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Connexion impossible.');
    } finally {
      setLoading(false);
    }
  }

  async function onVerify(code: string) {
    if (!challenge) return;
    setError('');
    setLoading(true);
    try {
      const session = await verifyOtp(challenge.challenge_id, code);
      navigate(destinationFor(session.user.role, from));
    } catch (err) {
      if (err instanceof ApiError) {
        setError(
          err.status === 422
            ? 'Trop de tentatives. Recommencez la connexion.'
            : `Code incorrect. ${err.message}`,
        );
      } else {
        setError('Vérification impossible.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function onResend() {
    if (!challenge) return;
    try {
      setChallenge(await resendOtp(challenge.challenge_id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Renvoi impossible.');
    }
  }

  return (
    <AuthLayout>
      {!challenge ? (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <h2 className="font-display text-xl font-bold text-encre">Connexion</h2>
          <Input
            label="E-mail"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vous@exemple.com"
          />
          <Input
            label="Mot de passe"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {error}
            </p>
          )}
          <Button type="submit" size="lg" loading={loading}>
            Recevoir le code
          </Button>
          <p className="text-center text-sm text-gris">
            Pas encore de compte ?{' '}
            <Link to="/inscription" className="font-semibold text-vert underline">
              S'inscrire
            </Link>
          </p>
          <p className="text-center text-xs text-gris">
            Démo : client@demo.test · livreur@demo.test · responsable@demo.test · admin@demo.test —
            mot de passe <code>Demo#2026</code>, code OTP <code>000000</code>
          </p>
        </form>
      ) : (
        <OtpStep
          challenge={challenge}
          loading={loading}
          error={error}
          onVerify={(c) => void onVerify(c)}
          onResend={() => void onResend()}
        />
      )}
    </AuthLayout>
  );
}

export function OtpStep({
  challenge,
  loading,
  error,
  onVerify,
  onResend,
}: {
  challenge: AuthChallenge;
  loading: boolean;
  error: string;
  onVerify: (code: string) => void;
  onResend: () => void;
}) {
  const [code, setCode] = useState('');
  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-display text-xl font-bold text-encre">Vérification</h2>
      <p className="text-sm text-gris">
        Un code à 6 chiffres a été envoyé à <strong>{challenge.otp_sent_to_hint}</strong>. En démo,
        le code est{' '}
        <code className="rounded bg-ligne px-1">{challenge.simulated_code ?? '000000'}</code>.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 6) onVerify(code);
        }}
        className="flex flex-col gap-3"
      >
        <label htmlFor="otp" className="text-sm font-medium text-encre">
          Code à 6 chiffres
        </label>
        <input
          id="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          className="w-full rounded-xl border border-ligne bg-white px-4 py-3 text-center font-display text-2xl tracking-[0.5em]"
          placeholder="••••••"
        />
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {error}
          </p>
        )}
        <Button type="submit" size="lg" loading={loading} disabled={code.length !== 6}>
          Vérifier
        </Button>
        <Button type="button" variant="ghost" onClick={onResend}>
          Renvoyer le code
        </Button>
      </form>
    </div>
  );
}
