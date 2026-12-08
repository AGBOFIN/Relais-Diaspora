import { Link } from 'react-router-dom';
import { useMissions } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { Card, Tag } from '../components/ui/Card';
import { SkeletonList } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/States';
import { formatXof, formatDateTime } from '../lib/format';
import type { MissionStatus, RequestType } from '../lib/types';

const TYPE_LABEL: Record<RequestType, string> = {
  course: 'Course',
  service: 'Service',
  maison: 'Maison',
  construction: 'Construction',
};

const STATUS_LABEL: Record<MissionStatus, string> = {
  attribuee: 'Attribuée',
  en_cours: 'En cours',
  preuve_deposee: 'Preuve déposée',
  en_route: 'En route',
  livree: 'Livrée',
  confirmee: 'Confirmée',
  annulee: 'Annulée',
  litige: 'Litige',
};

export function missionStatusLabel(s: MissionStatus): string {
  return STATUS_LABEL[s] ?? s;
}

export function requestTypeLabel(t: RequestType): string {
  return TYPE_LABEL[t] ?? t;
}

export default function MissionsHome() {
  const { user } = useAuth();
  const isProvider = user?.role === 'provider';
  const {
    data: missions,
    isLoading,
    isError,
    refetch,
  } = useMissions(isProvider ? 'provider' : 'client');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-encre">
          {isProvider ? 'Mes missions' : 'Mes missions'}
        </h1>
        {!isProvider && (
          <Link
            to="/missions/nouvelle"
            className="flex min-h-11 items-center rounded-xl bg-vert px-4 text-sm font-semibold text-white hover:bg-vert-fonce"
          >
            ＋ Nouvelle demande
          </Link>
        )}
      </div>

      {isLoading && <SkeletonList rows={4} />}
      {isError && (
        <ErrorState message="Impossible de charger vos missions." onRetry={() => void refetch()} />
      )}
      {missions && missions.length === 0 && (
        <EmptyState
          title={isProvider ? 'Aucune mission pour le moment' : 'Aucune mission'}
          message={
            isProvider
              ? 'Parcourez les demandes ouvertes pour proposer vos services.'
              : 'Publiez votre première demande : course, service, maison ou construction.'
          }
          action={
            isProvider ? (
              <Link to="/demandes" className="text-sm font-semibold text-vert underline">
                Voir les demandes ouvertes
              </Link>
            ) : (
              <Link
                to="/missions/nouvelle"
                className="flex min-h-11 items-center rounded-xl bg-vert px-4 text-sm font-semibold text-white"
              >
                Publier une demande
              </Link>
            )
          }
        />
      )}

      <ul className="stagger flex flex-col gap-3">
        {missions?.map((m) => (
          <li key={m.id}>
            <Link to={`/missions/${m.id}`} className="block">
              <Card className="flex items-center justify-between gap-3 transition-shadow hover:shadow-md">
                <div className="min-w-0">
                  <p className="truncate font-display font-bold text-encre">{m.title}</p>
                  <p className="text-sm text-gris">
                    {requestTypeLabel(m.type)} · {m.counterparty_pseudonym}
                  </p>
                  <p className="text-xs text-gris">{formatDateTime(m.created_at)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Tag
                    tone={
                      m.status === 'confirmee' ? 'vert' : m.status === 'litige' ? 'rouge' : 'or'
                    }
                  >
                    {missionStatusLabel(m.status)}
                  </Tag>
                  {m.price_xof != null && (
                    <span className="text-sm font-semibold text-encre">
                      {formatXof(m.price_xof)}
                    </span>
                  )}
                </div>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
