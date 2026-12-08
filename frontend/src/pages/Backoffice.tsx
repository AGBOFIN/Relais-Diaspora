import { useState } from 'react';
import { useAuth } from '../lib/auth';
import {
  useAlerts,
  useDisputes,
  useHandleAlert,
  useManagerUsers,
  usePendingProviders,
  useResolveDispute,
  useSupervision,
  useUpdateUserStatus,
  useValidateProvider,
} from '../lib/hooks';
import { ApiError } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Card, Tag } from '../components/ui/Card';
import { Textarea } from '../components/ui/Field';
import { SkeletonList } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/States';
import { formatXof, formatDateTime } from '../lib/format';
import type { Alert, Role, UserStatus } from '../lib/types';

const ALERT_LABEL: Record<Alert['kind'], string> = {
  blocked_message: 'Message bloqué',
  masked_message: 'Message masqué',
  repeated_detection: 'Détections répétées — restriction',
};

type Tab = 'providers' | 'alerts' | 'disputes' | 'supervision' | 'users';

export default function Backoffice() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isManager = user?.role === 'manager' || isAdmin;
  const [tab, setTab] = useState<Tab>('providers');

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold text-encre">Gestion</h1>

      <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Sections">
        {(
          [
            ['providers', 'Intervenants'],
            ['alerts', 'Alertes'],
            ['disputes', 'Litiges'],
            ['supervision', 'Supervision'],
            ...(isAdmin ? ([['users', 'Utilisateurs']] as [Tab, string][]) : []),
          ] as [Tab, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${
              tab === value ? 'bg-vert text-white' : 'bg-white text-gris border border-ligne'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'providers' && isManager && <ProvidersTab />}
      {tab === 'alerts' && isManager && <AlertsTab />}
      {tab === 'disputes' && isManager && <DisputesTab />}
      {tab === 'supervision' && isManager && <SupervisionTab />}
      {tab === 'users' && isAdmin && <UsersTab />}
    </div>
  );
}

function ProvidersTab() {
  const { data: providers, isLoading, isError, refetch } = usePendingProviders(true);
  const validate = useValidateProvider();
  const [error, setError] = useState('');

  if (isLoading) return <SkeletonList rows={3} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!providers?.length)
    return (
      <EmptyState
        title="Aucun intervenant en attente"
        message="Les nouvelles demandes de validation apparaîtront ici."
      />
    );

  return (
    <ul className="flex flex-col gap-3">
      {providers.map((p) => (
        <li key={p.id}>
          <Card className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display font-bold text-encre">{p.user_pseudonym}</p>
                <p className="text-sm capitalize text-gris">{p.kind}</p>
              </div>
              <Tag tone="or">En attente</Tag>
            </div>
            {error && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                size="md"
                loading={validate.isPending}
                onClick={() =>
                  validate.mutate(
                    { id: p.id, decision: 'validated' },
                    { onError: (e) => setError(e instanceof ApiError ? e.message : 'Erreur') },
                  )
                }
              >
                Valider
              </Button>
              <Button
                variant="danger"
                size="md"
                onClick={() => validate.mutate({ id: p.id, decision: 'rejected' })}
              >
                Rejeter
              </Button>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function AlertsTab() {
  const { data: alerts, isLoading, isError, refetch } = useAlerts(true);
  const handleAlert = useHandleAlert();
  if (isLoading) return <SkeletonList rows={3} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!alerts?.length)
    return (
      <EmptyState title="Aucune alerte" message="Les détections de contacts apparaîtront ici." />
    );

  return (
    <ul className="flex flex-col gap-3">
      {alerts.map((a) => (
        <li key={a.id}>
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-encre">{a.user_pseudonym}</p>
                <p className="text-sm text-gris">
                  {ALERT_LABEL[a.kind]} · score {a.score} · {formatDateTime(a.created_at)}
                </p>
                {a.mission_id && (
                  <p className="text-xs text-gris">Mission {a.mission_id.slice(0, 8)}…</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Tag tone={a.status === 'open' ? 'rouge' : 'vert'}>
                  {a.status === 'open' ? 'À traiter' : 'Traité'}
                </Tag>
                {a.status === 'open' && (
                  <Button
                    variant="secondary"
                    className="min-h-11 !px-3 text-xs"
                    loading={handleAlert.isPending}
                    onClick={() => handleAlert.mutate(a.id)}
                  >
                    Marquer traitée
                  </Button>
                )}
              </div>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function DisputesTab() {
  const { data: disputes, isLoading, isError, refetch } = useDisputes(true);
  const resolve = useResolveDispute();
  const [motive, setMotive] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  if (isLoading) return <SkeletonList rows={3} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!disputes?.length)
    return (
      <EmptyState title="Aucun litige" message="Les contestations de paiement apparaîtront ici." />
    );

  return (
    <ul className="flex flex-col gap-3">
      {disputes.map((d) => (
        <li key={d.id}>
          <Card className="flex flex-col gap-3">
            <div>
              <p className="font-semibold text-encre">
                {formatXof(d.amount_xof)} — par {d.opened_by_pseudonym}
              </p>
              <p className="text-sm text-gris">« {d.reason} »</p>
              <p className="text-xs text-gris">{formatDateTime(d.created_at)}</p>
            </div>
            <Textarea
              label="Motif de la décision (obligatoire)"
              value={motive[d.id] ?? ''}
              onChange={(e) => setMotive((m) => ({ ...m, [d.id]: e.target.value }))}
              minLength={10}
              placeholder="Expliquez la décision pour le journal d'audit…"
            />
            {error && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                size="md"
                loading={resolve.isPending}
                disabled={(motive[d.id] ?? '').length < 10}
                onClick={() =>
                  resolve.mutate(
                    { id: d.id, decision: 'pay', motive: motive[d.id] ?? '' },
                    { onError: (e) => setError(e instanceof ApiError ? e.message : 'Erreur') },
                  )
                }
              >
                Verser à l'intervenant
              </Button>
              <Button
                variant="danger"
                size="md"
                loading={resolve.isPending}
                disabled={(motive[d.id] ?? '').length < 10}
                onClick={() =>
                  resolve.mutate(
                    { id: d.id, decision: 'refund', motive: motive[d.id] ?? '' },
                    { onError: (e) => setError(e instanceof ApiError ? e.message : 'Erreur') },
                  )
                }
              >
                Rembourser le client
              </Button>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

const DECISION_LABEL: Record<string, string> = {
  masked: 'Masqué',
  blocked: 'Bloqué',
};

function Kpi({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="flex flex-col gap-1 py-4">
      <span className="text-xs font-medium uppercase tracking-wide text-gris">{label}</span>
      <span className="font-display text-2xl font-bold text-encre">{value}</span>
    </Card>
  );
}

function SupervisionTab() {
  const { data, isLoading, isError, refetch } = useSupervision(true);
  if (isLoading) return <SkeletonList rows={4} />;
  if (isError || !data)
    return <ErrorState message="Supervision indisponible." onRetry={() => void refetch()} />;

  const { stats, detections, risky_users } = data;

  return (
    <div className="flex flex-col gap-5">
      {/* Indicateurs clés */}
      <section aria-label="Indicateurs">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Kpi label="Utilisateurs" value={stats.users_total} />
          <Kpi label="Comptes actifs" value={stats.users_active} />
          <Kpi label="Comptes restreints" value={stats.users_restricted} />
          <Kpi label="Demandes ouvertes" value={stats.requests_open} />
          <Kpi label="Missions en cours" value={stats.missions_active} />
          <Kpi label="Détections (7 j)" value={stats.detections_7d} />
          <Kpi label="Fonds séquestrés" value={formatXof(stats.payments_sequestre_xof)} />
          <Kpi label="Paiements clôturés" value={formatXof(stats.payments_cloture_xof)} />
          <Kpi label="Alertes ouvertes" value={stats.alerts_open} />
          <Kpi label="Litiges ouverts" value={stats.disputes_open} />
        </div>
      </section>

      {/* Utilisateurs à risque */}
      <section aria-label="Utilisateurs à risque">
        <h2 className="mb-2 font-display font-bold text-encre">Utilisateurs à risque</h2>
        {risky_users.length === 0 ? (
          <EmptyState title="Aucun signal" message="Aucune détection enregistrée." />
        ) : (
          <ul className="flex flex-col gap-2">
            {risky_users.map((u) => (
              <li key={u.user_pseudonym}>
                <Card className="flex items-center justify-between">
                  <p className="font-semibold text-encre">{u.user_pseudonym}</p>
                  <p className="text-sm text-gris">
                    {u.detections} détection{u.detections > 1 ? 's' : ''} · score max {u.last_score}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Journal de détection */}
      <section aria-label="Journal de détection">
        <h2 className="mb-2 font-display font-bold text-encre">Journal de détection</h2>
        {detections.length === 0 ? (
          <EmptyState title="Journal vide" message="Aucune détection pour le moment." />
        ) : (
          <ul className="flex flex-col gap-2">
            {detections.map((d) => (
              <li key={d.id}>
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-encre">{d.user_pseudonym}</p>
                      <p className="truncate text-xs text-gris" title={d.normalized}>
                        « {d.normalized} »
                      </p>
                      <p className="mt-1 text-xs text-gris">
                        {d.rule_hits.join(', ')} · score {d.score} · {formatDateTime(d.created_at)}
                      </p>
                    </div>
                    <Tag tone={d.decision === 'blocked' ? 'rouge' : 'or'}>
                      {DECISION_LABEL[d.decision] ?? d.decision}
                    </Tag>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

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

function UsersTab() {
  const { user: me } = useAuth();
  const { data: users, isLoading, isError, refetch } = useManagerUsers(true);
  const updateStatus = useUpdateUserStatus();
  const [error, setError] = useState('');

  function setStatus(id: string, status: 'active' | 'restricted') {
    setError('');
    let motive: string | undefined;
    if (status === 'restricted') {
      const input = window.prompt('Motif de la restriction (10 caractères min.) :');
      if (input === null) return;
      motive = input;
    }
    updateStatus.mutate(
      { id, status, ...(motive !== undefined ? { motive } : {}) },
      { onError: (e) => setError(e instanceof ApiError ? e.message : 'Erreur') },
    );
  }

  if (isLoading) return <SkeletonList rows={4} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-gris">
        Restreindre un compte bloque ses actions (demandes, offres, messages, paiements) — utilisé
        en cas de récidive de détection de contacts.
      </p>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {users?.map((u) => {
          const isSelf = u.id === me?.id;
          const restrictable = u.role === 'client' || u.role === 'provider';
          return (
            <li key={u.id}>
              <Card className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-encre">{u.pseudonym}</p>
                  <p className="text-xs text-gris">{u.status}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Tag
                    tone={
                      u.status === 'restricted' ? 'rouge' : u.status === 'pending' ? 'or' : 'vert'
                    }
                  >
                    {STATUS_LABEL[u.status]}
                  </Tag>
                  <Tag tone={u.role === 'admin' ? 'rouge' : u.role === 'manager' ? 'or' : 'vert'}>
                    {ROLE_LABEL[u.role]}
                  </Tag>
                  {restrictable &&
                    !isSelf &&
                    u.status !== 'pending' &&
                    (u.status === 'restricted' ? (
                      <Button
                        variant="secondary"
                        loading={updateStatus.isPending}
                        onClick={() => setStatus(u.id, 'active')}
                      >
                        Réactiver
                      </Button>
                    ) : (
                      <Button
                        variant="danger"
                        loading={updateStatus.isPending}
                        onClick={() => setStatus(u.id, 'restricted')}
                      >
                        Restreindre
                      </Button>
                    ))}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
