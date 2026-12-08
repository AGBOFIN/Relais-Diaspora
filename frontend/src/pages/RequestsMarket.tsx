import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequests } from '../lib/hooks';
import { Card, Tag } from '../components/ui/Card';
import { SkeletonList } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/States';
import { formatXof } from '../lib/format';
import { requestTypeLabel } from './MissionsHome';
import type { RequestType } from '../lib/types';

const FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'Toutes' },
  { value: 'course', label: 'Courses' },
  { value: 'service', label: 'Services' },
  { value: 'maison', label: 'Maisons' },
  { value: 'construction', label: 'Construction' },
];

export default function RequestsMarket({ mine = false }: { mine?: boolean }) {
  const [type, setType] = useState('');
  const {
    data: requests,
    isLoading,
    isError,
    refetch,
  } = useRequests({
    ...(type ? { type } : {}),
    ...(mine ? { mine: true } : {}),
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold text-encre">
        {mine ? 'Mes demandes' : 'Demandes ouvertes'}
      </h1>

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filtrer par type">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            role="tab"
            aria-selected={type === f.value}
            onClick={() => setType(f.value)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${
              type === f.value ? 'bg-vert text-white' : 'bg-white text-gris border border-ligne'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading && <SkeletonList rows={4} />}
      {isError && <ErrorState onRetry={() => void refetch()} />}
      {requests?.length === 0 && (
        <EmptyState
          title="Aucune demande"
          message={
            mine
              ? 'Vos demandes publiées apparaîtront ici.'
              : 'Revenez plus tard, de nouvelles demandes arrivent.'
          }
        />
      )}

      <ul className="stagger flex flex-col gap-3">
        {requests?.map((r) => (
          <li key={r.id}>
            <Link to={`/demandes/${r.id}/offres`} className="block">
              <Card className="transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display font-bold text-encre">{r.title}</p>
                    {r.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-gris">{r.description}</p>
                    )}
                    <p className="mt-1 text-xs text-gris">
                      {requestTypeLabel(r.type as RequestType)} · {r.client_pseudonym} ·{' '}
                      {r.location ?? 'Lieu à définir'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {r.budget_cap_xof != null && (
                      <p className="text-sm font-semibold text-encre">
                        max {formatXof(r.budget_cap_xof)}
                      </p>
                    )}
                    <Tag tone="vert">Ouverte</Tag>
                  </div>
                </div>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
