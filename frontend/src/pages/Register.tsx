import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/ui/Layout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { AuthChallenge } from '../lib/types';
import { OtpStep } from './Login';

export default function Register() {
  const { register, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    pseudonym: '',
    email: '',
    password: '',
    password_confirmation: '',
    consent: false,
    role_hint: 'client' as 'client' | 'provider',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [challenge, setChallenge] = useState<AuthChallenge | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({
      ...f,
      [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
    }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setError('');
    setLoading(true);
    try {
      setChallenge(await register(form));
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as { errors?: Record<string, string[]> } | undefined;
        if (body?.errors) {
          setErrors(
            Object.fromEntries(Object.entries(body.errors).map(([k, v]) => [k, v[0] ?? ''])),
          );
        } else {
          setError(err.message);
        }
      } else setError('Inscription impossible.');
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
      navigate(session.user.role === 'client' ? '/missions' : '/demandes');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Vérification impossible.');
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

  if (challenge) {
    return (
      <AuthLayout>
        <OtpStep
          challenge={challenge}
          loading={loading}
          error={error}
          onVerify={(c) => void onVerify(c)}
          onResend={() => void onResend()}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold text-encre">Créer un compte</h2>

        <fieldset className="flex gap-2">
          <legend className="mb-1 text-sm font-medium text-encre">Je suis…</legend>
          {(
            [
              ['client', 'Un client (je commande)'],
              ['provider', "Un intervenant (j'exécute)"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border px-3 text-sm font-semibold ${
                form.role_hint === value
                  ? 'border-vert bg-vert/10 text-vert'
                  : 'border-ligne bg-white text-gris'
              }`}
            >
              <input
                type="radio"
                name="role_hint"
                value={value}
                checked={form.role_hint === value}
                onChange={() => setForm((f) => ({ ...f, role_hint: value }))}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </fieldset>

        <Input
          label="Pseudonyme"
          required
          minLength={3}
          maxLength={40}
          value={form.pseudonym}
          onChange={set('pseudonym')}
          error={errors.pseudonym}
          placeholder="Ex. : Afi"
        />
        <Input
          label="E-mail"
          type="email"
          required
          autoComplete="email"
          value={form.email}
          onChange={set('email')}
          error={errors.email}
        />
        <Input
          label="Mot de passe"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
          hint="8 caractères minimum."
        />
        <Input
          label="Confirmer le mot de passe"
          type="password"
          required
          autoComplete="new-password"
          value={form.password_confirmation}
          onChange={set('password_confirmation')}
          error={errors.password_confirmation}
        />

        <label className="flex min-h-11 items-start gap-3 rounded-xl border border-ligne bg-white p-3 text-sm">
          <input
            type="checkbox"
            checked={form.consent}
            onChange={set('consent')}
            className="mt-0.5 h-5 w-5 accent-[#0B5D4B]"
          />
          <span>
            J'accepte que mes données soient utilisées pour faire fonctionner le service (compte,
            missions, paiement séquestré) et soient conservées le temps de la relation
            contractuelle, conformément à la loi togolaise n° 2019-014. Je peux demander leur
            suppression depuis mon profil. Règle absolue : <strong>aucune coordonnée</strong>{' '}
            (téléphone, e-mail, réseau social) ne doit être partagée sur la plateforme.
          </span>
        </label>
        {errors.consent && (
          <p role="alert" className="text-xs font-medium text-red-700">
            {errors.consent}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {error}
          </p>
        )}

        <Button type="submit" size="lg" loading={loading} disabled={!form.consent}>
          S'inscrire
        </Button>
        <p className="text-center text-sm text-gris">
          Déjà inscrit ?{' '}
          <Link to="/connexion" className="font-semibold text-vert underline">
            Se connecter
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
