import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useMyProviderProfile, useProviderOnboarding } from '../lib/hooks';
import { Button } from '../components/ui/Button';
import { Card, Tag } from '../components/ui/Card';
import { Select } from '../components/ui/Field';
import { IconPaperclip } from '../components/ui/icons';
import { ApiError } from '../lib/api';
import { formatDate } from '../lib/format';
import { isAcceptedImage, MAX_IMAGE_BYTES } from '../lib/image';
import type { ProviderKind } from '../lib/types';

const KINDS: { value: ProviderKind; label: string }[] = [
  { value: 'livreur', label: 'Livreur / coursier' },
  { value: 'prestataire', label: 'Prestataire de service' },
  { value: 'gardien', label: 'Gardien de maison' },
];

export default function ProviderHome() {
  const { user, logout } = useAuth();
  const { data: profile, isLoading } = useMyProviderProfile(user?.role === 'provider');
  const onboarding = useProviderOnboarding();
  const [kind, setKind] = useState<ProviderKind>('livreur');
  const [city, setCity] = useState('');
  const [doc, setDoc] = useState<File | null>(null);
  const [docError, setDocError] = useState('');
  const [error, setError] = useState('');

  function pickDoc(f: File | null) {
    setDocError('');
    if (!f) return setDoc(null);
    if (!isAcceptedImage(f)) {
      setDocError('Format accepté : JPEG, PNG ou WebP.');
      return;
    }
    if (f.size > MAX_IMAGE_BYTES) {
      setDocError('Image trop lourde (max 5 Mo).');
      return;
    }
    setDoc(f);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    if (!doc) {
      setDocError('Joignez une image (pièce fictive).');
      return;
    }
    const fd = new FormData();
    fd.set('kind', kind);
    fd.set('city', city);
    fd.set('fictive_doc', doc);
    try {
      await onboarding.mutateAsync(fd);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Envoi impossible.');
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-encre">
            Bienvenue, {user?.pseudonym}
          </h1>
          <p className="text-sm text-gris">Espace intervenant</p>
        </div>
        <Button variant="ghost" size="md" onClick={() => void logout()}>
          Quitter
        </Button>
      </div>

      <Card>
        <h2 className="mb-2 font-display font-bold text-encre">Statut du profil</h2>
        {isLoading && <p className="text-sm text-gris">Chargement…</p>}
        {!isLoading && !profile && (
          <p className="text-sm text-gris">Aucun profil intervenant déclaré.</p>
        )}
        {profile && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Tag
                tone={
                  profile.status === 'validated'
                    ? 'vert'
                    : profile.status === 'rejected'
                      ? 'rouge'
                      : 'or'
                }
              >
                {profile.status === 'validated'
                  ? 'Validé'
                  : profile.status === 'rejected'
                    ? 'Rejeté'
                    : 'En attente de validation'}
              </Tag>
              <span className="text-sm text-gris capitalize">{profile.kind}</span>
            </div>
            {profile.status === 'pending' && <ValidationSteps step={1} />}
            {profile.status === 'validated' && <ValidationSteps step={2} />}
            {profile.status === 'rejected' && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                <p className="text-sm font-semibold text-red-800">
                  Dossier refusé — vous pouvez le corriger puis redéposer votre pièce fictive ci-dessous.
                </p>
                <p className="mt-1 text-sm text-red-700">
                  Corrigez les informations puis redéposez votre pièce fictive ci-dessous.
                </p>
              </div>
            )}
          </div>
        )}
      </Card>

      {(!profile || profile.status === 'rejected') && (
        <Card>
          <h2 className="mb-1 font-display font-bold text-encre">Déclarer un profil intervenant</h2>
          <p className="mb-3 text-xs text-gris">
            Pièce <strong>fictive</strong> uniquement — jamais de document réel. Le compte reste
            inactif jusqu'à validation par un responsable.
          </p>
          <form onSubmit={onSubmit} className="flex flex-col gap-3">
            <Select
              label="Type d'activité"
              value={kind}
              onChange={(e) => setKind(e.target.value as ProviderKind)}
              options={KINDS}
            />
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-encre">Ville</span>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-ligne bg-white px-4 py-3"
                placeholder="Lomé"
              />
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-encre">Pièce fictive (image)</span>
              <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-ligne bg-creme px-4 text-sm text-gris">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => pickDoc(e.target.files?.[0] ?? null)}
                />
                <IconPaperclip className="h-4 w-4" />
                {doc ? doc.name : 'Choisir une image'}
              </label>
              {docError && (
                <span role="alert" className="text-xs font-medium text-red-700">
                  {docError}
                </span>
              )}
            </div>
            {error && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {error}
              </p>
            )}
            <Button type="submit" loading={onboarding.isPending}>
              Soumettre pour validation
            </Button>
          </form>
        </Card>
      )}

      {profile?.status === 'validated' && (
        <Card>
          <h2 className="mb-2 font-display font-bold text-encre">Accès rapide</h2>
          <div className="flex flex-col gap-2">
            <Link
              to="/demandes"
              className="flex min-h-11 items-center rounded-xl bg-vert px-4 font-semibold text-white"
            >
              Voir les demandes ouvertes
            </Link>
            <Link
              to="/missions"
              className="flex min-h-11 items-center rounded-xl border border-vert px-4 font-semibold text-vert"
            >
              Mes missions
            </Link>
          </div>
          <p className="mt-3 text-xs text-gris">
            Membre depuis le {formatDate(profile.created_at)} ·Note{' '}
            {profile.rating_avg?.toFixed(1) ?? '—'}
          </p>
        </Card>
      )}
    </div>
  );
}

const STEPS = ['Reçu', 'En cours de vérification', 'Validé'] as const;

function ValidationSteps({ step }: { step: number }) {
  return (
    <ol className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-0" aria-label="Étapes de validation">
      {STEPS.map((label, i) => {
        const done = i < step;
        const current = i === step;
        return (
          <li key={label} className="flex items-center gap-2 sm:flex-1">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                done
                  ? 'bg-vert text-white'
                  : current
                    ? 'bg-or text-encre'
                    : 'bg-ligne text-gris'
              }`}
              aria-current={current ? 'step' : undefined}
            >
              {done ? '✓' : i + 1}
            </span>
            <span
              className={`text-sm ${current ? 'font-semibold text-encre' : done ? 'text-gris' : 'text-gris-clair'}`}
            >
              {label}
            </span>
            {i < STEPS.length - 1 && (
              <span className="mx-2 hidden h-px flex-1 bg-ligne sm:block" aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}
