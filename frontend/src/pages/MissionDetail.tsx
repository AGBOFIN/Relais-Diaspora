import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  useAddStep,
  useCancelMission,
  useConfirmPayment,
  useCreatePayment,
  useUploadProof,
  useDeliveryCode,
  useDisputePayment,
  useMessages,
  useMission,
  useMissionOffline,
  useOnline,
  usePayments,
  useReview,
  useSendMessage,
  useSubmitReport,
  useVerifyDeliveryCode,
} from '../lib/hooks';
import { ApiError, downloadFile } from '../lib/api';
import { useToast } from '../components/ui/Toast';
import { useMissionRealtime } from '../lib/useRealtime';
import { Button } from '../components/ui/Button';
import { Card, Tag } from '../components/ui/Card';
import { Stepper, type Step } from '../components/ui/Stepper';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/States';
import { RequestDetailsCard } from '../components/RequestDetailsCard';
import {
  IconAlertTriangle,
  IconCamera,
  IconFileText,
  IconHourglass,
  IconPaperclip,
  IconPhone,
  IconPin,
  IconReceipt,
  IconShield,
  IconStar,
} from '../components/ui/icons';
import { Input, Select, Textarea } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { SuccessCheck } from '../components/ui/SuccessCheck';
import { formatXof, formatDateTime } from '../lib/format';
import { isAcceptedImage, MAX_IMAGE_BYTES } from '../lib/image';
import { requestTypeLabel } from './MissionsHome';
import type { MissionStatus, PaymentState } from '../lib/types';

const PAYMENT_LABEL: Record<PaymentState, string> = {
  initie: 'Initié',
  attente_fonds: 'En attente des fonds',
  sequestre: 'Séquestré',
  verse: 'Versement envoyé',
  attente_confirmation: 'Attente confirmation',
  cloture: 'Clôturé',
  litige: 'Litige',
  echec: 'Échec',
  rembourse: 'Remboursé',
};

function stepsFromMission(
  status: MissionStatus,
  steps: { kind: string; created_at: string }[],
): Step[] {
  const order: { key: string; label: string; kinds: string[] }[] = [
    { key: 'attribuee', label: 'Attribuée', kinds: ['published', 'attributed'] },
    { key: 'en_cours', label: 'En cours', kinds: ['in_progress'] },
    { key: 'preuve_deposee', label: 'Preuve déposée', kinds: ['proof_deposited'] },
    { key: 'en_route', label: 'En route', kinds: ['on_the_way'] },
    { key: 'livree', label: 'Livrée', kinds: ['delivered'] },
    { key: 'confirmee', label: 'Confirmée', kinds: ['confirmed'] },
  ];
  const currentIndex = order.findIndex((o) => o.key === status);
  return order.map((o, i) => {
    const matching = steps.filter((s) => o.kinds.includes(s.kind));
    const done =
      o.key === 'attribuee'
        ? true
        : currentIndex > i ||
          matching.length > 0 ||
          ((status === 'annulee' || status === 'litige') && i <= currentIndex);
    const at = matching[0]?.created_at;
    return {
      key: o.key,
      label: o.label,
      done: done && status !== 'annulee' && status !== 'litige' ? done : done,
      current: i === currentIndex && status !== 'annulee' && status !== 'litige',
      at: at ? formatDateTime(at) : undefined,
    };
  });
}

// Bouton de téléchargement du reçu PDF : passe par fetch + Bearer
// (un <a href> nu n'enverrait pas le token → 401 sur la vraie API).
function ReceiptButton({ paymentId, label }: { paymentId: string; label: string }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="secondary"
      loading={loading}
      className="w-full"
      onClick={async () => {
        setLoading(true);
        try {
          await downloadFile(`/payments/${paymentId}/receipt`, `recu-${paymentId}.pdf`);
        } catch (e) {
          toast(e instanceof ApiError ? e.message : 'Téléchargement impossible', 'error');
        } finally {
          setLoading(false);
        }
      }}
    >
      <IconReceipt className="h-4 w-4" /> {label}
    </Button>
  );
}

export default function MissionDetail() {
  const { id } = useParams<{ id: string }>();
  const online = useOnline();
  const { data: missionLive, isLoading, refetch } = useMission(id);
  // Hors connexion : repli sur la copie IndexedDB (mise en cache à la
  // dernière consultation en ligne).
  const { data: missionCached } = useMissionOffline(online ? undefined : id);
  const mission = missionLive ?? missionCached;
  const offlineView = !online && !!missionCached && !missionLive;
  useMissionRealtime(id);
  const { data: payments } = usePayments(id);
  const paymentsList = payments ?? [];
  const { data: messages } = useMessages(id);
  const sendMessage = useSendMessage(id ?? '');
  const [draft, setDraft] = useState('');
  const [chatError, setChatError] = useState('');
  const rulesKey = `rd-chat-rules-${id}`;
  const [rulesAccepted, setRulesAccepted] = useState(
    () => sessionStorage.getItem(rulesKey) === '1',
  );
  function acceptRules() {
    sessionStorage.setItem(rulesKey, '1');
    setRulesAccepted(true);
  }

  const isClient = mission?.my_role === 'client';
  const isProvider = mission?.my_role === 'provider';

  // Paiement « actif » : premier non clôturé, sinon le dernier.
  const payment =
    paymentsList.find((p) => p.state !== 'cloture' && p.state !== 'rembourse') ??
    paymentsList.at(-1);
  const milestones = mission?.milestones ?? [];
  // Index du premier jalon non clôturé (les jalons se paient dans l'ordre).
  const currentMilestoneIdx = milestones.findIndex(
    (_, i) => paymentsList.find((p) => p.milestone_index === i)?.state !== 'cloture',
  );
  const currentMilestonePayment = paymentsList.find(
    (p) => p.milestone_index === currentMilestoneIdx,
  );
  const canPayMilestone =
    !!isClient &&
    currentMilestoneIdx >= 0 &&
    !currentMilestonePayment &&
    ['attribuee', 'en_cours', 'preuve_deposee', 'en_route', 'livree'].includes(
      mission?.status ?? '',
    );

  // --- Actions selon rôle et état ---
  const createPayment = useCreatePayment(id ?? '');
  const confirmPayment = useConfirmPayment(payment?.id ?? '');
  const disputePayment = useDisputePayment(payment?.id ?? '');
  const verifyCode = useVerifyDeliveryCode(id ?? '');
  const addStep = useAddStep(id ?? '');
  const uploadProof = useUploadProof(id ?? '');
  const review = useReview(id ?? '');
  const [otp, setOtp] = useState('');
  const [deliveryCode, setDeliveryCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reportText, setReportText] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const submitReport = useSubmitReport(id ?? '');
  const cancelMission = useCancelMission(id ?? '');
  // Compte rendu attendu pour les services et le gardiennage de maison.
  const reportExpected = !!(
    mission?.request?.details?.report_expected || mission?.request?.details?.report_with_photos
  );
  const reportClosable = !['confirmee', 'annulee', 'livree'].includes(mission?.status ?? '');
  const [actionError, setActionError] = useState('');

  const steps = useMemo(
    () => (mission ? stepsFromMission(mission.status, mission.steps) : []),
    [mission],
  );

  const { data: delivery } = useDeliveryCode(
    id ?? '',
    !!mission && isClient && mission.status === 'en_route',
  );

  if (isLoading && !mission) return <SkeletonList rows={6} />;
  if (!mission)
    return (
      <ErrorState
        message={
          online
            ? 'Mission introuvable ou accès refusé.'
            : 'Cette mission n’est pas en cache. Connectez-vous une fois avec réseau pour la précharger.'
        }
        onRetry={() => void refetch()}
      />
    );

  async function sendChat() {
    if (!draft.trim()) return;
    setChatError('');
    try {
      await sendMessage.mutateAsync(draft.trim());
      setDraft('');
    } catch (e) {
      setChatError(e instanceof ApiError ? e.message : 'Envoi impossible.');
    }
  }

  function paymentButton() {
    if (!isClient || !payment) return null;
    if (payment.state === 'sequestre') {
      return (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-gris">
            Le montant est séquestré. Confirmez le versement à {mission.counterparty_pseudonym}.
          </p>
          <Input
            label="Code OTP de confirmation"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            placeholder="000000"
          />
          <Button
            loading={confirmPayment.isPending}
            disabled={otp.length !== 6}
            onClick={() =>
              confirmPayment.mutate(otp, {
                onError: (e) => setActionError(e instanceof ApiError ? e.message : 'Erreur'),
              })
            }
          >
            Confirmer le versement
            {payment.milestone_label ? ` « ${payment.milestone_label} »` : ''} ·{' '}
            {formatXof(payment.amount_xof)}
          </Button>
        </div>
      );
    }
    if (payment.state === 'cloture') {
      return (
        <div className="flex items-center gap-3">
          <SuccessCheck label={`Paiement clôturé · ${formatXof(payment.amount_xof)}`} />
        </div>
      );
    }
    if (payment.state === 'litige') {
      return <Tag tone="rouge">Litige en cours de traitement</Tag>;
    }
    return <Tag tone="gris">{PAYMENT_LABEL[payment.state]}</Tag>;
  }

  return (
    <div className="flex flex-col gap-5">
      {/* En-tête */}
      <div>
        <Link
          to="/missions"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-vert"
        >
          ← Retour
        </Link>
        <h1 className="mt-1 font-display text-xl font-bold text-encre">{mission.title}</h1>
        <p className="text-sm text-gris">
          {requestTypeLabel(mission.type)} · {mission.counterparty_pseudonym}
          {mission.price_xof != null && ` · ${formatXof(mission.price_xof)}`}
        </p>
        {mission.address && (
          <p className="mt-1 rounded-xl bg-or/15 px-3 py-2 text-sm font-medium text-encre">
            <IconPin className="mr-1 inline h-4 w-4 align-[-2px]" /> Adresse : {mission.address}
          </p>
        )}
        {offlineView && (
          <p className="mt-2">
            <Tag tone="or">Hors connexion — version en cache</Tag>
          </p>
        )}
      </div>

      {mission.request && <RequestDetailsCard request={mission.request} />}

      {/* Compte rendu post-intervention */}
      {(mission.report || (reportExpected && reportClosable)) && (
        <Card>
          <h2 className="mb-2 flex items-center gap-2 font-display font-bold text-encre">
            <IconFileText className="h-5 w-5" /> Compte rendu
          </h2>
          {mission.report ? (
            <div className="rounded-xl bg-creme p-3">
              <p className="whitespace-pre-line text-sm text-encre">{mission.report.body}</p>
              <p className="mt-2 text-xs text-gris">
                Déposé le {formatDateTime(mission.report.created_at)}
              </p>
            </div>
          ) : isProvider ? (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                submitReport.mutate(reportText.trim(), {
                  onSuccess: () => setReportText(''),
                  onError: (err) =>
                    setActionError(err instanceof ApiError ? err.message : 'Envoi impossible.'),
                });
              }}
            >
              <Textarea
                label="Décrivez le travail réalisé"
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                rows={4}
                minLength={10}
                maxLength={2000}
                placeholder="Ex. : robinetterie remplacée, test d'étanchéité OK…"
                required
              />
              <Button
                type="submit"
                loading={submitReport.isPending}
                disabled={reportText.trim().length < 10}
              >
                Déposer le compte rendu
              </Button>
            </form>
          ) : (
            <p className="text-sm text-gris">
              <IconHourglass className="mr-1 inline h-4 w-4 align-[-2px]" /> Le compte rendu de{' '}
              {mission.counterparty_pseudonym} n'est pas encore déposé.
            </p>
          )}
        </Card>
      )}

      {/* Frise */}
      <Card>
        <h2 className="mb-3 font-display font-bold text-encre">Suivi</h2>
        <Stepper steps={steps} />
        {mission.status === 'annulee' && <Tag tone="rouge">Mission annulée</Tag>}
        {mission.status === 'litige' && <Tag tone="rouge">Litige en cours</Tag>}
      </Card>

      {/* Paiement */}
      {isClient && (
        <Card>
          <h2 className="mb-2 font-display font-bold text-encre">Paiement</h2>
          {milestones.length > 0 ? (
            <div className="flex flex-col gap-3">
              <ul className="flex flex-col gap-2">
                {milestones.map((ms, i) => {
                  const p = paymentsList.find((x) => x.milestone_index === i);
                  const done = p?.state === 'cloture';
                  return (
                    <li
                      key={i}
                      className="flex items-center justify-between gap-3 rounded-xl bg-creme px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-encre">
                          {i + 1}. {ms.label}
                        </p>
                        <p className="text-xs text-gris">{formatXof(ms.amount_xof)}</p>
                      </div>
                      <Tag
                        tone={done ? 'vert' : p?.state === 'litige' ? 'rouge' : p ? 'or' : 'gris'}
                      >
                        {done ? 'Payé' : p ? PAYMENT_LABEL[p.state] : 'À payer'}
                      </Tag>
                    </li>
                  );
                })}
              </ul>
              {canPayMilestone && (
                <Button
                  loading={createPayment.isPending}
                  onClick={() =>
                    createPayment.mutate(
                      { milestone_index: currentMilestoneIdx },
                      {
                        onError: (e) =>
                          setActionError(e instanceof ApiError ? e.message : 'Erreur'),
                      },
                    )
                  }
                >
                  Séquestrer « {milestones[currentMilestoneIdx]!.label} » ·{' '}
                  {formatXof(milestones[currentMilestoneIdx]!.amount_xof)}
                </Button>
              )}
              {payment && payment.state !== 'cloture' && paymentButton()}
              {payment &&
                ['sequestre', 'attente_confirmation', 'litige'].includes(payment.state) && (
                  <Button
                    variant="ghost"
                    size="md"
                    className="mt-2 text-red-700"
                    onClick={() => {
                      const reason = window.prompt('Motif du litige (10 caractères min.) :');
                      if (reason) disputePayment.mutate(reason);
                    }}
                  >
                    Ouvrir un litige
                  </Button>
                )}
              {paymentsList
                .filter((p) => p.state === 'cloture')
                .map((p) => (
                  <ReceiptButton
                    key={p.id}
                    paymentId={p.id}
                    label={`Reçu${p.milestone_label ? ` — ${p.milestone_label}` : ''}`}
                  />
                ))}
            </div>
          ) : (
            <>
              {!payment && ['attribuee', 'en_cours', 'preuve_deposee'].includes(mission.status) && (
                <Button
                  loading={createPayment.isPending}
                  onClick={() =>
                    createPayment.mutate(
                      {},
                      {
                        onError: (e) =>
                          setActionError(e instanceof ApiError ? e.message : 'Erreur'),
                      },
                    )
                  }
                >
                  Payer {formatXof(mission.price_xof)}
                </Button>
              )}
              {payment && paymentButton()}
              {payment &&
                ['sequestre', 'attente_confirmation', 'litige'].includes(payment.state) && (
                  <Button
                    variant="ghost"
                    size="md"
                    className="mt-2 text-red-700"
                    onClick={() => {
                      const reason = window.prompt('Motif du litige (10 caractères min.) :');
                      if (reason) disputePayment.mutate(reason);
                    }}
                  >
                    Ouvrir un litige
                  </Button>
                )}
              {payment?.state === 'cloture' && (
                <ReceiptButton paymentId={payment.id} label="Télécharger le reçu" />
              )}
            </>
          )}
        </Card>
      )}

      {/* Code de remise */}
      {isClient && mission.status === 'en_route' && delivery && (
        <Card className="border-or bg-or/10">
          <h2 className="font-display font-bold text-encre">Code de remise</h2>
          <p className="text-sm text-gris">Communiquez ce code à l'intervenant à la livraison.</p>
          <p className="my-2 font-display text-3xl font-bold tracking-widest text-vert">
            {delivery.code}
          </p>
          <p className="text-xs text-gris">
            Usage unique · expire {formatDateTime(delivery.expires_at)}
          </p>
        </Card>
      )}

      {/* Saisie code intervenant */}
      {isProvider && mission.status === 'en_route' && (
        <Card>
          <h2 className="mb-2 font-display font-bold text-encre">Code de remise</h2>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setCodeError('');
              verifyCode.mutate(deliveryCode, {
                onError: (e) =>
                  setCodeError(
                    e instanceof ApiError
                      ? `${e.message} (${(e.body as { attempts_left?: number })?.attempts_left ?? '?'} essais restants)`
                      : 'Erreur',
                  ),
              });
            }}
          >
            <Input
              label="Code remis par le client"
              value={deliveryCode}
              onChange={(e) => setDeliveryCode(e.target.value)}
              className="flex-1"
            />
            <div className="flex items-end">
              <Button
                type="submit"
                loading={verifyCode.isPending}
                disabled={deliveryCode.length < 4}
              >
                Valider
              </Button>
            </div>
          </form>
          {codeError && (
            <p role="alert" className="animate-shake mt-2 text-sm font-medium text-red-700">
              {codeError}
            </p>
          )}
        </Card>
      )}

      {/* Étapes intervenant */}
      {isProvider && !['livree', 'confirmee', 'annulee'].includes(mission.status) && (
        <Card>
          <h2 className="mb-2 font-display font-bold text-encre">Déclarer une étape</h2>
          <StepForm
            loading={addStep.isPending || uploadProof.isPending}
            onSubmit={async (kind, note, file) => {
              try {
                // La photo part sur /proofs (elle crée l'étape « Preuve déposée ») ;
                // une étape différente est déclarée en plus si nécessaire.
                if (file) {
                  await uploadProof.mutateAsync({ file, note: note || undefined });
                }
                if (!file || kind !== 'proof_deposited') {
                  addStep.mutate(
                    { kind, ...(note ? { note } : {}) },
                    {
                      onError: (e) => setActionError(e instanceof ApiError ? e.message : 'Erreur'),
                    },
                  );
                }
              } catch (e) {
                setActionError(e instanceof ApiError ? e.message : 'Envoi impossible. Réessayez.');
              }
            }}
          />
        </Card>
      )}

      {/* Réception du versement : visible tant que le paiement attend la
          confirmation de l'intervenant, même après livraison (statut
          « livree » masque le formulaire d'étapes mais pas ce bloc). */}
      {isProvider && payment?.state === 'attente_confirmation' && (
        <Card>
          <h2 className="mb-2 font-display font-bold text-encre">Réception du versement</h2>
          <Input
            label="Code OTP de réception du versement"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
          />
          <Button
            className="mt-2"
            loading={confirmPayment.isPending}
            disabled={otp.length !== 6}
            onClick={() =>
              confirmPayment.mutate(otp, {
                onError: (e) => setActionError(e instanceof ApiError ? e.message : 'Erreur'),
              })
            }
          >
            Confirmer la réception
            {payment.milestone_label ? ` « ${payment.milestone_label} »` : ''} ·{' '}
            {formatXof(payment.amount_xof)}
          </Button>
        </Card>
      )}

      {/* Appel */}
      <Card>
        <h2 className="mb-2 font-display font-bold text-encre">Appel</h2>
        <Link to={`/missions/${mission.id}/appel`}>
          <Button variant="secondary" className="w-full">
            <IconPhone className="mr-1 inline h-4 w-4 align-[-2px]" /> Appeler{' '}
            {mission.counterparty_pseudonym}
          </Button>
        </Link>
        <p className="mt-1 text-xs text-gris">Aucun numéro n'est visible ni nécessaire.</p>
      </Card>

      {/* Preuves */}
      {(mission.proofs.length > 0 || mission.request?.details?.receipt_required) && (
        <Card>
          <h2 className="mb-2 font-display font-bold text-encre">Preuves</h2>
          {mission.request?.details?.receipt_required && (
            <p className="mb-2 rounded-xl bg-or/15 px-3 py-2 text-xs font-medium text-encre">
              <IconReceipt className="mr-1 inline h-3.5 w-3.5 align-[-2px]" /> Reçu d'achat exigé
              par le client — joignez-le avec la photo de livraison.
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {mission.proofs.map((p) => (
              <li key={p.id} className="rounded-xl bg-creme p-3 text-sm">
                <IconCamera className="mr-1 inline h-4 w-4 align-[-2px]" />{' '}
                {p.note ?? 'Preuve déposée'} · {formatDateTime(p.taken_at)} ·{' '}
                {(p.size / 1024).toFixed(0)} Ko
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Avis déposé */}
      {mission.review && (
        <Card>
          <h2 className="mb-2 font-display font-bold text-encre">Avis</h2>
          <p
            className="flex text-lg text-vert"
            aria-label={`Note : ${mission.review.rating} sur 5`}
          >
            {Array.from({ length: 5 }, (_, i) => (
              <IconStar
                key={i}
                filled={i < mission.review!.rating}
                className={i < mission.review!.rating ? 'h-5 w-5' : 'h-5 w-5 text-ligne'}
              />
            ))}
          </p>
          {mission.review.comment && (
            <p className="mt-1 text-sm text-encre">« {mission.review.comment} »</p>
          )}
          <p className="mt-2 text-xs text-gris">
            {mission.review.author_pseudonym} · {formatDateTime(mission.review.created_at)}
          </p>
        </Card>
      )}

      {/* Avis */}
      {isClient && mission.status === 'confirmee' && !mission.review && (
        <Card>
          <h2 className="mb-2 font-display font-bold text-encre">Votre avis</h2>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              review.mutate(
                { rating, comment: reviewComment || undefined },
                { onError: (er) => setActionError(er instanceof ApiError ? er.message : 'Erreur') },
              );
            }}
          >
            <Select
              label="Note"
              value={String(rating)}
              onChange={(e) => setRating(Number(e.target.value))}
              options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n}/5` }))}
            />
            <Input
              label="Commentaire (facultatif)"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              maxLength={1000}
            />
            <Button type="submit" loading={review.isPending}>
              Envoyer l'avis
            </Button>
          </form>
        </Card>
      )}

      {/* Annulation (client, avant la mise en route) */}
      {isClient && ['attribuee', 'en_cours', 'preuve_deposee'].includes(mission.status) && (
        <Card className="border-red-200">
          <h2 className="mb-1 font-display font-bold text-encre">Annuler la mission</h2>
          <p className="mb-3 text-sm text-gris">
            Possible avant la mise en route. Un paiement déjà séquestré sera remboursé.
          </p>
          <Button variant="danger" onClick={() => setConfirmCancel(true)}>
            Annuler la mission
          </Button>
        </Card>
      )}

      <Modal
        open={confirmCancel}
        title="Annuler la mission"
        onClose={() => setConfirmCancel(false)}
      >
        <p className="mb-4 text-sm text-gris">
          La mission « {mission.title} » sera annulée définitivement.{' '}
          {mission.counterparty_pseudonym} en sera informé
          {mission.price_xof != null && ' et le montant séquestré remboursé'}.
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmCancel(false)}>
            Retour
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            loading={cancelMission.isPending}
            onClick={() =>
              cancelMission.mutate(undefined, {
                onSuccess: () => setConfirmCancel(false),
                onError: (e) => setActionError(e instanceof ApiError ? e.message : 'Erreur'),
              })
            }
          >
            Confirmer l'annulation
          </Button>
        </div>
      </Modal>

      {/* Chat */}
      <Card>
        <h2 className="mb-1 font-display font-bold text-encre">Discussion</h2>
        <p className="mb-3 rounded-xl bg-or/15 px-3 py-2 text-xs text-encre">
          <IconAlertTriangle className="mr-1 inline h-4 w-4 align-[-2px]" /> Les coordonnées
          (téléphone, e-mail, réseaux) sont interdites sur la plateforme. Les messages concernés
          sont bloqués automatiquement.
        </p>
        {!rulesAccepted ? (
          <label className="mb-3 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-ligne bg-creme px-3 py-2.5 text-sm text-encre">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 accent-[#0B5D4B]"
              onChange={(e) => e.target.checked && acceptRules()}
            />
            <span>
              J'ai lu et j'accepte la règle : <strong>aucune coordonnée</strong> ne sera
              échangée via cette discussion.
            </span>
          </label>
        ) : (
          <p className="mb-3 text-xs font-semibold text-vert">
            ✓ Règle « aucun contact échangé » acceptée pour cette mission.
          </p>
        )}
        <ul
          aria-live="polite"
          aria-label="Messages"
          className="mb-3 flex max-h-72 flex-col gap-2 overflow-y-auto"
        >
          {messages?.map((msg) => (
            <li
              key={msg.id}
              className={`max-w-[85%] animate-bubble rounded-2xl px-3 py-2 text-sm ${
                msg.is_mine ? 'self-end bg-vert text-white' : 'self-start bg-creme text-encre'
              }`}
            >
              <span className="mr-1 text-[10px] font-semibold uppercase opacity-70">
                {msg.sender_pseudonym}
              </span>
              {msg.masked && (
                <IconShield
                  className="mr-0.5 inline h-3.5 w-3.5 align-[-2px]"
                  aria-label="message masqué"
                />
              )}
              {msg.body}
            </li>
          ))}
          {messages?.length === 0 && (
            <li className="text-sm text-gris">Aucun message. Commencez la conversation.</li>
          )}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void sendChat();
          }}
        >
          <Input
            label="Votre message"
            hideLabel
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={rulesAccepted ? 'Écrire un message…' : 'Acceptez la règle pour écrire…'}
            maxLength={2000}
            disabled={!rulesAccepted}
            className="flex-1"
          />
          <Button
            type="submit"
            loading={sendMessage.isPending}
            disabled={!draft.trim() || !rulesAccepted}
          >
            Envoyer
          </Button>
        </form>
        {chatError && (
          <p role="alert" className="animate-shake mt-2 text-sm font-medium text-red-700">
            {chatError}
          </p>
        )}
      </Card>

      {actionError && (
        <p
          role="alert"
          className="animate-shake rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {actionError}
        </p>
      )}
    </div>
  );
}

function StepForm({
  onSubmit,
  loading,
}: {
  onSubmit: (kind: string, note: string, file: File | null) => void;
  loading: boolean;
}) {
  const [kind, setKind] = useState('in_progress');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');

  function pickFile(f: File | null) {
    setFileError('');
    if (!f) return setFile(null);
    if (!isAcceptedImage(f)) {
      setFileError('Format accepté : JPEG, PNG ou WebP.');
      return;
    }
    if (f.size > MAX_IMAGE_BYTES) {
      setFileError('Image trop lourde (max 5 Mo avant compression).');
      return;
    }
    setFile(f);
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(kind, note, file);
        setNote('');
        setFile(null);
      }}
    >
      <Select
        label="Étape"
        value={kind}
        onChange={(e) => setKind(e.target.value)}
        options={[
          { value: 'in_progress', label: 'En cours' },
          { value: 'proof_deposited', label: 'Preuve déposée' },
          { value: 'on_the_way', label: 'En route' },
          { value: 'delivered', label: 'Livrée' },
          { value: 'confirmed', label: 'Confirmée' },
          { value: 'cancelled', label: 'Annulée' },
        ]}
      />
      <Input label="Note (facultatif)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex flex-col gap-2">
        <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-ligne bg-creme px-4 text-sm text-gris">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
          />
          {file ? (
            <>
              <IconPaperclip className="h-4 w-4" /> Changer la photo / reçu
            </>
          ) : (
            <>
              <IconPaperclip className="h-4 w-4" /> Joindre une photo / reçu
            </>
          )}
        </label>
        {file && (
          <p className="flex items-center justify-between rounded-xl bg-creme px-3 py-2 text-xs text-encre">
            <span className="truncate">
              {file.name} · {(file.size / 1024).toFixed(0)} Ko
            </span>
            <button
              type="button"
              className="ml-2 font-semibold text-vert"
              onClick={() => setFile(null)}
            >
              Retirer
            </button>
          </p>
        )}
        <p className="text-xs text-gris">
          JPEG, PNG ou WebP — 5 Mo max. Les métadonnées (EXIF/GPS) sont supprimées avant envoi.
        </p>
        {fileError && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {fileError}
          </p>
        )}
      </div>
      <Button type="submit" loading={loading}>
        Déclarer l'étape
      </Button>
    </form>
  );
}
