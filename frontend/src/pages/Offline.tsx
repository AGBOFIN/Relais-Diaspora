import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/ui/Logo';
import { listCachedMissions } from '../lib/offline';
import { useEffect, useState } from 'react';
import type { MissionDetail } from '../lib/types';

export default function Offline() {
  const [cached, setCached] = useState<MissionDetail[]>([]);

  useEffect(() => {
    void listCachedMissions().then((items) =>
      setCached(items.map((i) => i.data as MissionDetail)),
    );
  }, []);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center gap-5 px-6 py-12 text-center">
      <Logo size={72} />
      <h1 className="font-display text-2xl font-bold text-encre">Vous êtes hors connexion</h1>
      <p className="text-sm text-gris">
        Les missions déjà consultées restent lisibles ci-dessous. Vos actions seront envoyées
        automatiquement au retour du réseau.
      </p>

      {cached.length > 0 ? (
        <ul className="flex w-full flex-col gap-2 text-left">
          {cached.map((m) => (
            <li key={m.id}>
              <Link
                to={`/missions/${m.id}`}
                className="block rounded-xl border border-ligne bg-white p-3"
              >
                <p className="font-semibold text-encre">{m.title}</p>
                <p className="text-xs text-gris">{m.status}</p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-creme p-4 text-sm text-gris">
          Aucune mission en cache. Connectez-vous une fois avec réseau pour précharger vos missions.
        </p>
      )}

      <Link to="/">
        <Button variant="secondary">Réessayer</Button>
      </Link>
    </div>
  );
}
