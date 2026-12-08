import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import {
  useDeleteAccount,
  useDeleteAvatar,
  useMe,
  useMyProviderProfile,
  useUpdateMe,
  useUploadAvatar,
  useVerifyOtp,
} from '../lib/hooks';
import { Card, Tag } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Field';
import { Avatar } from '../components/ui/Avatar';
import { OtpInput } from '../components/ui/OtpInput';
import { ApiError } from '../lib/api';
import { isAcceptedImage, MAX_AVATAR_BYTES, prepareAvatar } from '../lib/image';
import { useToast } from '../components/ui/Toast';
import type { AuthChallenge, Role, UserStatus } from '../lib/types';

const ROLE_LABEL: Record<Role, string> = {
  client: 'Client',
  provider: 'Intervenant',
  manager: 'Responsable',
  admin: 'Administrateur',
};

const STATUS_LABEL: Record<UserStatus, string> = {
  active: 'Actif',
  pending: 'En attente',
  restricted: 'Restreint',
};

function fieldErrors(e: unknown): Record<string, string> {
  if (e instanceof ApiError) {
    const body = e.body as { errors?: Record<string, string[]> } | undefined;
    if (body?.errors) {
      return Object.fromEntries(
        Object.entries(body.errors).map(([k, v]) => [k, v[0] ?? 'Donnée invalide.']),
      );
    }
    return { _global: e.message };
  }
  return { _global: 'Une erreur est survenue.' };
}

export default function Profile() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: me } = useMe();
  const profile = me ?? user;

  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const { data: providerProfile } = useMyProviderProfile(user?.role === 'provider');
  const deleteAccount = useDeleteAccount();

  // --- Photo de profil ---
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState('');
  const uploadAvatar = useUploadAvatar();
  const deleteAvatar = useDeleteAvatar();

  // --- Édition pseudonyme / e-mail ---
  const [pseudonym, setPseudonym] = useState('');
  const [email, setEmail] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formMessage, setFormMessage] = useState('');
  const [emailChallenge, setEmailChallenge] = useState<AuthChallenge | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpDone, setOtpDone] = useState(false);
  const updateMe = useUpdateMe();
  const verifyOtp = useVerifyOtp();

  async function doLogout() {
    setError('');
    try {
      await logout();
      navigate('/');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Déconnexion impossible.');
    }
  }

  async function doDelete() {
    setError('');
    try {
      await deleteAccount.mutateAsync();
      await logout();
      navigate('/');
    } catch (e) {
      setConfirmDelete(false);
      setError(e instanceof ApiError ? e.message : 'Suppression impossible.');
    }
  }

  // L'aperçu montre le RÉSULTAT réel : recadrage carré 512 px appliqué
  // localement (le backend refera le même traitement à l'upload).
  async function pickAvatar(f: File | null) {
    setAvatarError('');
    if (!f) return;
    if (!isAcceptedImage(f)) {
      setAvatarError('Format accepté : JPEG, PNG ou WebP.');
      return;
    }
    if (f.size > MAX_AVATAR_BYTES) {
      setAvatarError('Image trop lourde (max 2 Mo).');
      return;
    }
    try {
      const prepared = await prepareAvatar(f);
      setAvatarFile(prepared);
      setAvatarPreview(URL.createObjectURL(prepared));
    } catch {
      setAvatarError('Image illisible ou trop lourde après compression (max 2 Mo).');
    }
  }

  async function saveAvatar() {
    if (!avatarFile) return;
    setAvatarError('');
    try {
      await uploadAvatar.mutateAsync(avatarFile);
      setAvatarFile(null);
      setAvatarPreview(null);
      if (fileRef.current) fileRef.current.value = '';
      await refreshUser();
      toast('Photo de profil mise à jour.', 'success');
    } catch (e) {
      setAvatarError(fieldErrors(e)._global ?? 'Envoi impossible.');
    }
  }

  async function removeAvatar() {
    setAvatarError('');
    try {
      await deleteAvatar.mutateAsync();
      await refreshUser();
      toast('Photo de profil supprimée.', 'success');
    } catch (e) {
      setAvatarError(fieldErrors(e)._global ?? 'Suppression impossible.');
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setFormErrors({});
    setFormMessage('');
    const body: { pseudonym?: string; email?: string } = {};
    const pseudo = pseudonym.trim();
    const mail = email.trim();
    if (pseudo && pseudo !== profile?.pseudonym) body.pseudonym = pseudo;
    if (mail && mail !== (profile?.email ?? '')) body.email = mail;
    if (Object.keys(body).length === 0) {
      setFormMessage('Aucune modification à enregistrer.');
      return;
    }
    try {
      const result = await updateMe.mutateAsync(body);
      if ('challenge_id' in result) {
        // Changement d'e-mail : vérification OTP sur la nouvelle adresse.
        setEmailChallenge(result);
        setOtpCode('');
      } else {
        setPseudonym('');
        setEmail('');
        await refreshUser();
        toast('Profil mis à jour.', 'success');
      }
    } catch (err) {
      setFormErrors(fieldErrors(err));
    }
  }

  async function confirmEmailOtp() {
    if (!emailChallenge || otpCode.length !== 6) return;
    setFormErrors({});
    try {
      await verifyOtp.mutateAsync({ challengeId: emailChallenge.challenge_id, code: otpCode });
      // Confirmation visuelle : coche de succès ~900 ms puis fermeture.
      setOtpDone(true);
      window.setTimeout(() => {
        setEmailChallenge(null);
        setOtpDone(false);
        setOtpCode('');
        setEmail('');
        void refreshUser();
        toast('Adresse e-mail vérifiée et mise à jour.', 'success');
      }, 900);
    } catch (err) {
      setFormErrors(fieldErrors(err));
    }
  }

  if (!profile) return null;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold text-encre">Mon compte</h1>

      {/* Identité */}
      <Card>
        <div className="flex items-center gap-4">
          <Avatar name={profile.pseudonym} src={profile.avatar_url} size={64} />
          <div>
            <p className="font-display text-lg font-bold text-encre">{profile.pseudonym}</p>
            <Tag tone={profile.role === 'admin' ? 'rouge' : profile.role === 'manager' ? 'or' : 'vert'}>
              {ROLE_LABEL[profile.role] ?? profile.role}
            </Tag>
            <p className="mt-1 text-xs text-gris">Statut : {STATUS_LABEL[profile.status] ?? profile.status}</p>
            {profile.status === 'restricted' && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                Compte restreint : vos actions sont suspendues. Contactez le support.
              </p>
            )}
          </div>
        </div>
      </Card>

      {/* Photo de profil */}
      <Card>
        <h2 className="mb-3 font-display font-bold text-encre">Photo de profil</h2>
        <div className="flex items-center gap-4">
          <Avatar
            name={profile.pseudonym}
            src={avatarPreview ?? profile.avatar_url}
            size={72}
          />
          <div className="flex flex-1 flex-col gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Choisir une photo de profil"
              onChange={(e) => pickAvatar(e.target.files?.[0] ?? null)}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => fileRef.current?.click()}
              >
                {avatarPreview ? 'Changer la photo' : 'Ajouter une photo'}
              </Button>
              {profile.avatar_url && !avatarPreview && (
                <Button
                  variant="ghost"
                  size="md"
                  loading={deleteAvatar.isPending}
                  onClick={() => void removeAvatar()}
                >
                  Supprimer
                </Button>
              )}
            </div>
            <p className="text-xs text-gris">
              JPEG, PNG ou WebP — 2 Mo max. Recadrage carré automatique, métadonnées supprimées.
            </p>
          </div>
        </div>
        {avatarPreview && (
          <div className="mt-3 flex gap-2">
            <Button size="md" loading={uploadAvatar.isPending} onClick={() => void saveAvatar()}>
              Enregistrer la photo
            </Button>
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                setAvatarFile(null);
                setAvatarPreview(null);
                if (fileRef.current) fileRef.current.value = '';
              }}
            >
              Annuler
            </Button>
          </div>
        )}
        {avatarError && (
          <p role="alert" className="animate-shake mt-2 text-sm font-medium text-red-700">
            {avatarError}
          </p>
        )}
      </Card>

      {/* Édition du profil */}
      <Card>
        <h2 className="mb-1 font-display font-bold text-encre">Modifier mon profil</h2>
        <p className="mb-3 text-xs text-gris">
          Votre e-mail actuel : <strong>{profile.email ?? 'non communiqué'}</strong>. Les autres
          utilisateurs ne voient jamais votre e-mail ni votre téléphone — seulement votre
          pseudonyme et votre avatar.
        </p>
        <form onSubmit={(e) => void saveProfile(e)} className="flex flex-col gap-3">
          <Input
            label="Pseudonyme"
            value={pseudonym}
            onChange={(e) => setPseudonym(e.target.value)}
            placeholder={profile.pseudonym}
            minLength={3}
            maxLength={40}
            error={formErrors.pseudonym}
            hint="Laissé vide = inchangé."
          />
          <Input
            label="Nouvel e-mail"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={formErrors.email}
            hint="Laissé vide = inchangé. Tout changement déclenche une nouvelle vérification OTP."
          />
          {formErrors._global && (
            <p role="alert" className="animate-shake text-sm font-medium text-red-700">
              {formErrors._global}
            </p>
          )}
          {formMessage && <p className="text-sm text-gris">{formMessage}</p>}
          <Button type="submit" loading={updateMe.isPending}>
            Enregistrer
          </Button>
        </form>

        {/* Étape OTP du changement d'e-mail */}
        {emailChallenge && (
          <div className="mt-4 rounded-xl border border-or/50 bg-or-doux p-4">
            <p className="mb-3 text-sm text-encre">
              Un code à 6 chiffres a été envoyé à{' '}
              <strong>{emailChallenge.otp_sent_to_hint}</strong> pour confirmer le changement
              d'adresse.
              {emailChallenge.simulated_code && (
                <>
                  {' '}
                  (démo : <code>{emailChallenge.simulated_code}</code>)
                </>
              )}
            </p>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <OtpInput
                length={6}
                disabled={verifyOtp.isPending || otpDone}
                success={otpDone}
                invalid={!!formErrors._global}
                onChange={setOtpCode}
                onComplete={setOtpCode}
              />
              <Button
                loading={verifyOtp.isPending}
                disabled={otpCode.length !== 6 || otpDone}
                onClick={() => void confirmEmailOtp()}
              >
                Confirmer
              </Button>
            </div>
            {formErrors._global && (
              <p role="alert" className="animate-shake mt-2 text-sm font-medium text-red-700">
                {formErrors._global}
              </p>
            )}
          </div>
        )}
      </Card>

      {user?.role === 'provider' && (
        <Card>
          <h2 className="mb-2 font-display font-bold text-encre">Profil intervenant</h2>
          {providerProfile ? (
            <div className="flex items-center gap-2">
              <Tag
                tone={
                  providerProfile.status === 'validated'
                    ? 'vert'
                    : providerProfile.status === 'rejected'
                      ? 'rouge'
                      : 'or'
                }
              >
                {providerProfile.status === 'validated'
                  ? 'Validé'
                  : providerProfile.status === 'rejected'
                    ? 'Rejeté'
                    : 'En attente'}
              </Tag>
              <span className="text-sm capitalize text-gris">{providerProfile.kind}</span>
            </div>
          ) : (
            <Link to="/intervenant" className="text-sm font-semibold text-vert underline">
              Déclarer mon profil intervenant →
            </Link>
          )}
        </Card>
      )}

      <Card>
        <h2 className="mb-2 font-display font-bold text-encre">Confidentialité</h2>
        <ul className="list-disc pl-5 text-sm text-gris">
          <li>
            Votre e-mail et téléphone ne sont <strong>jamais affichés</strong> aux autres.
          </li>
          <li>Les coordonnées partagées dans le chat sont bloquées automatiquement.</li>
          <li>Le jeton de session est conservé en mémoire uniquement (jamais en localStorage).</li>
          <li>
            Conformément à la loi togolaise n° 2019-014, vous pouvez demander la suppression de vos
            données à tout moment depuis cette page.
          </li>
        </ul>
      </Card>

      <Card className="border-red-200">
        <h2 className="mb-1 font-display font-bold text-encre">Zone dangereuse</h2>
        <p className="mb-3 text-sm text-gris">
          La suppression du compte est <strong>définitive</strong> : vos données personnelles sont
          effacées. Elle est impossible tant qu'une mission est en cours ou une demande est publiée.
        </p>
        <Button variant="danger" onClick={() => setConfirmDelete(true)}>
          Supprimer mon compte
        </Button>
      </Card>

      {error && (
        <p
          role="alert"
          className="animate-shake rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </p>
      )}

      <Button variant="danger" size="lg" onClick={() => setConfirmLogout(true)}>
        Se déconnecter
      </Button>

      <Modal open={confirmLogout} title="Déconnexion" onClose={() => setConfirmLogout(false)}>
        <p className="mb-4 text-sm text-gris">
          Voulez-vous vraiment vous déconnecter ? Vous devrez refaire une vérification OTP à la
          prochaine connexion.
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmLogout(false)}>
            Annuler
          </Button>
          <Button variant="danger" className="flex-1" onClick={() => void doLogout()}>
            Déconnexion
          </Button>
        </div>
      </Modal>

      <Modal
        open={confirmDelete}
        title="Supprimer le compte"
        onClose={() => setConfirmDelete(false)}
      >
        <p className="mb-4 text-sm text-gris">
          Cette action est <strong>irréversible</strong>. Toutes vos données personnelles seront
          supprimées conformément à la loi togolaise n° 2019-014. Les missions en cours et demandes
          publiées bloqueront la suppression.
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmDelete(false)}>
            Annuler
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            loading={deleteAccount.isPending}
            onClick={() => void doDelete()}
          >
            Supprimer définitivement
          </Button>
        </div>
      </Modal>
    </div>
  );
}
