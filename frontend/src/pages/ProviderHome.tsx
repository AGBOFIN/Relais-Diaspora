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
