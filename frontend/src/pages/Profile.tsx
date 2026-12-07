import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useMyProviderProfile, useDeleteAccount } from '../lib/hooks';
import { Card, Tag } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ApiError } from '../lib/api';

const ROLE_LABEL: Record<string, string> = {
  client: 'Client',
  provider: 'Intervenant',
  manager: 'Responsable',
  admin: 'Administrateur',
};

const STATUS_LABEL: Record<string, string> = {
  active: 'Actif',
  pending: 'En attente',
  restricted: 'Restreint',
};

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const { data: providerProfile } = useMyProviderProfile(user?.role === 'provider');
  const deleteAccount = useDeleteAccount();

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

  if (!user) return null;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold text-encre">Mon compte</h1>

      <Card>
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="flex h-16 w-16 items-center justify-center rounded-full bg-vert font-display text-2xl font-bold text-or"
          >
            {user.pseudonym.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="font-display text-lg font-bold text-encre">{user.pseudonym}</p>
            <Tag tone={user.role === 'admin' ? 'rouge' : user.role === 'manager' ? 'or' : 'vert'}>
              {ROLE_LABEL[user.role] ?? user.role}
            </Tag>
            <p className="mt-1 text-xs text-gris">
              Statut : {STATUS_LABEL[user.status] ?? user.status}
            </p>
            {user.status === 'restricted' && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                Compte restreint : vos actions sont suspendues. Contactez le support.
              </p>
            )}
          </div>
        </div>
      </Card>

      {user.role === 'provider' && (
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
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </p>
      )}

      <Button variant="danger" size="lg" onClick={() => setConfirmLogout(true)}>
        Se déconnecter
      </Button>

      <Modal open={confirmLogout} title="Déconnexion" onClose={() => setConfirmLogout(false)}>
        <p className="mb-4 text-sm text-gris">
          Voulez-vous vraiment vous déconnecter ? Vous devrez refait une vérification OTP à la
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
