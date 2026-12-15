import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthScaffold } from '../components/ui/AuthScaffold';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { IconClipboardList, IconPackage } from '../components/ui/icons';
import { ApiError, retryAfterSeconds } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { AuthChallenge } from '../lib/types';
import { OtpStep } from './Login';

export default function Register() {
  const { register, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    pseudonym: '',
    email: '',
    phone: '',
    password: '',
    password_confirmation: '',
    consent: false,
    role_hint: 'client' as 'client' | 'provider',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [challenge, setChallenge] = useState<AuthChallenge | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const strength = (() => {
    const p = form.password;
    if (!p) return '';
    let score = 0;
    if (p.length >= 10) score++;
    if (p.length >= 14) score++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++;
    if (/\d/.test(p) || /[^a-zA-Z0-9]/.test(p)) score++;
    return ['Faible', 'Moyen', 'Bon', 'Fort'][Math.min(score, 3)];
  })();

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
        if (err.status === 429) {
          setCooldown(retryAfterSeconds(err) ?? 60);
          setError('Trop de tentatives. Patientez avant de réessayer.');
        }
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
      const isClient = session.user.role === 'client';
      navigate(isClient ? '/bienvenue' : '/intervenant');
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
      <AuthScaffold>
        <StepIndicator current={2} />
        <OtpStep
          challenge={challenge}
          loading={loading}
          error={error}
          onVerify={(c) => void onVerify(c)}
          onResend={() => void onResend()}
        />
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold>
      <StepIndicator current={1} />
      <form onSubmit={onSubmit} className="stagger mt-4 flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold text-encre">Créer un compte</h2>

        <fieldset className="stagger flex gap-2">
          <legend className="mb-1 text-sm font-medium text-encre">Je suis…</legend>
          {(
            [
              ['client', 'Un client', 'Je commande courses et services', IconPackage],
              [
                'provider',
                'Un intervenant',
                "J'exécute les missions",
                IconClipboardList,
              ],
            ] as const
          ).map(([value, label, hint, Icon]) => (
            <label
              key={value}
              className={`flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-3 py-2 text-center transition-all duration-200 active:scale-[0.98] ${
                form.role_hint === value
                  ? 'border-orange bg-orange-doux shadow-soft'
                  : 'border-ligne bg-white text-gris hover:border-gris-clair'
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
              <Icon
                className={`h-5 w-5 ${form.role_hint === value ? 'text-orange' : 'text-gris'}`}
              />
              <span
                className={`text-sm font-bold ${form.role_hint === value ? 'text-orange-fonce' : ''}`}
              >
                {label}
              </span>
              <span className="text-[11px] leading-tight opacity-80">{hint}</span>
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
          label="Téléphone (facultatif)"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={form.phone}
          onChange={set('phone')}
          error={errors.phone}
          placeholder="+228 …"
        />
        <Input
          label="Mot de passe"
          type="password"
          required
          minLength={10}
          autoComplete="new-password"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
          hint={
            form.password
              ? `Robustesse : ${strength}. 10 caractères minimum.`
              : '10 caractères minimum.'
          }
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
            suppression depuis mon profil.{" "}
            <Link to="/confidentialite" className="font-semibold text-vert underline">
              Politique de confidentialité
            </Link>
            . Règle absolue : <strong>aucune coordonnée</strong> (téléphone, e-mail, réseau
            social) ne sera jamais visible par les autres utilisateurs.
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
            className="animate-shake rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {error}
          </p>
        )}

        <Button type="submit" size="lg" variant="gold" loading={loading} disabled={!form.consent || cooldown > 0}>
          {cooldown > 0 ? `Réessayer dans ${cooldown} s` : 'S’inscrire'}
        </Button>
        <p className="text-center text-sm text-gris">
          Déjà inscrit ?{' '}
          <Link
            to="/connexion"
            className="inline-flex min-h-11 items-center font-semibold text-vert underline"
          >
            Se connecter
          </Link>
        </p>
      </form>
    </AuthScaffold>
  );
}

// Indicateur d'étapes de l'inscription : 1 = formulaire, 2 = code OTP.
function StepIndicator({ current }: { current: 1 | 2 }) {
  const steps = ['Compte', 'Vérification'];
  return (
    <ol className="flex items-center gap-2" aria-label="Étapes de l'inscription">
      {steps.map((label, i) => {
        const n = i + 1;
        const active = n === current;
        const done = n < current;
        return (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                done
                  ? 'bg-vert text-white'
                  : active
                    ? 'bg-orange text-white'
                    : 'bg-ligne text-gris'
              }`}
              aria-current={active ? 'step' : undefined}
            >
              {done ? '✓' : n}
            </span>
            <span
              className={`text-xs font-semibold ${active ? 'text-encre' : 'text-gris'}`}
            >
              {label}
            </span>
            {i < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={`h-0.5 flex-1 rounded-full ${done ? 'bg-vert' : 'bg-ligne'}`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
