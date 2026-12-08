import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useOffers, useRequest, useChooseOffer, useCreateOffer } from '../lib/hooks';
import { ApiError } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Card, Tag } from '../components/ui/Card';
import { IconStar } from '../components/ui/icons';
import { Input } from '../components/ui/Field';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState, EmptyState } from '../components/ui/States';
import { useAuth } from '../lib/auth';
import { formatXof, formatDelay } from '../lib/format';
import { requestTypeLabel } from './MissionsHome';
import { RequestDetailsCard } from '../components/RequestDetailsCard';

export default function RequestOffers() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: request } = useRequest(id);
  const { data: offers, isLoading, isError, refetch } = useOffers(id);
  const choose = useChooseOffer(id ?? '');
  const createOffer = useCreateOffer(id ?? '');
  const [error, setError] = useState('');
  const [offerForm, setOfferForm] = useState({ price_xof: '', delay_hours: '', note: '' });
  const [offerError, setOfferError] = useState('');

  const isClient = user?.role === 'client';

  async function onChoose(offerId: string) {
    setError('');
    try {
      const mission = await choose.mutateAsync(offerId);
      navigate(`/missions/${mission.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Choix impossible.');
    }
  }

  async function onPropose(e: React.FormEvent) {
    e.preventDefault();
    setOfferError('');
    try {
      await createOffer.mutateAsync({
        price_xof: Number(offerForm.price_xof),
        delay_hours: Number(offerForm.delay_hours),
        note: offerForm.note || undefined,
      });
      setOfferForm({ price_xof: '', delay_hours: '', note: '' });
    } catch (err) {
      setOfferError(err instanceof ApiError ? err.message : 'Offre impossible.');
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link
          to={isClient ? '/missions' : '/demandes'}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-vert"
        >
          ← Retour
        </Link>
        <h1 className="mt-1 font-display text-2xl font-bold text-encre">
          {request ? request.title : 'Offres reçues'}
        </h1>
        {request && (
          <p className="text-sm text-gris">
            {requestTypeLabel(request.type)} · budget max {formatXof(request.budget_cap_xof)}
          </p>
        )}
      </div>

      {request && <RequestDetailsCard request={request} />}

      {isLoading && <SkeletonList rows={3} />}
      {isError && <ErrorState onRetry={() => void refetch()} />}
      {offers?.length === 0 && (
        <EmptyState
          title="Aucune offre pour le moment"
          message="Les intervenants peuvent proposer leurs prix et délais."
        />
      )}

      <ul className="stagger flex flex-col gap-3">
        {offers?.map((o) => (
          <li key={o.id}>
            <Card className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display font-bold text-encre">{o.provider_pseudonym}</p>
                  <p className="text-sm text-gris">
                    <IconStar filled className="mr-0.5 inline h-3.5 w-3.5 align-[-1px] text-or" />{' '}
                    {o.provider_rating?.toFixed(1) ?? '—'} · délai {formatDelay(o.delay_hours)}
                  </p>
                  {o.note && <p className="mt-1 text-sm text-encre">« {o.note} »</p>}
                </div>
                <div className="text-right">
                  <p className="font-display text-lg font-bold text-vert">
                    {formatXof(o.price_xof)}
                  </p>
                  <Tag
                    tone={o.status === 'chosen' ? 'vert' : o.status === 'rejected' ? 'gris' : 'or'}
                  >
                    {o.status === 'chosen'
                      ? 'Choisie'
                      : o.status === 'rejected'
                        ? 'Non retenue'
                        : 'Proposée'}
                  </Tag>
                </div>
              </div>
              {isClient && o.status === 'proposed' && request?.status === 'published' && (
                <Button loading={choose.isPending} onClick={() => void onChoose(o.id)}>
                  Choisir cette offre
                </Button>
              )}
            </Card>
          </li>
        ))}
      </ul>

      {error && (
        <p
          role="alert"
          className="animate-shake rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </p>
      )}

      {/* Formulaire d'offre pour l'intervenant */}
      {!isClient && request?.status === 'published' && (
        <Card>
          <h2 className="mb-3 font-display font-bold text-encre">Proposer une offre</h2>
          <form onSubmit={onPropose} className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Prix (FCFA)"
                type="number"
                min={1}
                required
                inputMode="numeric"
                value={offerForm.price_xof}
                onChange={(e) => setOfferForm((f) => ({ ...f, price_xof: e.target.value }))}
                placeholder="12000"
              />
              <Input
                label="Délai (heures)"
                type="number"
                min={1}
                max={720}
                required
                inputMode="numeric"
                value={offerForm.delay_hours}
                onChange={(e) => setOfferForm((f) => ({ ...f, delay_hours: e.target.value }))}
                placeholder="6"
              />
            </div>
            <Input
              label="Note (facultatif)"
              value={offerForm.note}
              onChange={(e) => setOfferForm((f) => ({ ...f, note: e.target.value }))}
              maxLength={1000}
            />
            {offerError && (
              <p role="alert" className="animate-shake text-sm font-medium text-red-700">
                {offerError}
              </p>
            )}
            <Button type="submit" loading={createOffer.isPending}>
              Envoyer l'offre
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
