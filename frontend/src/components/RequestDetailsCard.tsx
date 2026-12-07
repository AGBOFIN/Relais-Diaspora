import { Card } from './ui/Card';
import { IconCalendar, IconCamera, IconFileText, IconReceipt } from './ui/icons';
import { formatDateTime } from '../lib/format';
import type { Request } from '../lib/types';

const CATEGORY_LABEL: Record<string, string> = {
  plomberie: 'Plomberie',
  electricite: 'Électricité',
  coiffure: 'Coiffure / beauté',
  soutien: 'Soutien scolaire',
  menage: 'Ménage',
  autre: 'Autre',
};

// Détails métier d'une demande (articles d'une course, tâches d'une
// maison, jalons d'un chantier…) — affichés au client comme à
// l'intervenant pour qu'il puisse chiffrer son offre.
export function RequestDetailsCard({ request }: { request: Request }) {
  const d = request.details ?? {};
  const hasContent =
    (d.items?.length ?? 0) > 0 ||
    (d.tasks?.length ?? 0) > 0 ||
    (d.milestones?.length ?? 0) > 0 ||
    !!request.location ||
    !!request.deadline_at ||
    !!d.receipt_required ||
    !!d.appointment_at ||
    !!(d.period_start && d.period_end) ||
    !!d.category ||
    !!d.report_expected ||
    !!d.report_with_photos ||
    !!request.description;

  if (!hasContent) return null;

  return (
    <Card>
      <h2 className="mb-3 font-display font-bold text-encre">Détails de la demande</h2>
      {request.description && (
        <p className="mb-3 whitespace-pre-line text-sm text-encre">{request.description}</p>
      )}
      <dl className="flex flex-col gap-2 text-sm">
        {request.location && (
          <div className="flex gap-2">
            <dt className="w-28 shrink-0 font-medium text-gris">Lieu</dt>
            <dd className="text-encre">{request.location}</dd>
          </div>
        )}
        {d.category && (
          <div className="flex gap-2">
            <dt className="w-28 shrink-0 font-medium text-gris">Catégorie</dt>
            <dd className="text-encre">{CATEGORY_LABEL[d.category] ?? d.category}</dd>
          </div>
        )}
        {request.deadline_at && (
          <div className="flex gap-2">
            <dt className="w-28 shrink-0 font-medium text-gris">Délai souhaité</dt>
            <dd className="text-encre">{formatDateTime(request.deadline_at)}</dd>
          </div>
        )}
        {d.appointment_at && (
          <div className="flex gap-2">
            <dt className="w-28 shrink-0 font-medium text-gris">Rendez-vous</dt>
            <dd className="text-encre">{formatDateTime(d.appointment_at)}</dd>
          </div>
        )}
        {d.period_start && d.period_end && (
          <div className="flex gap-2">
            <dt className="w-28 shrink-0 font-medium text-gris">Période</dt>
            <dd className="text-encre">
              {formatDateTime(d.period_start)} → {formatDateTime(d.period_end)}
            </dd>
          </div>
        )}
      </dl>

      {d.items && d.items.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gris">
            Articles à acheter
          </p>
          <ul className="flex flex-col gap-1">
            {d.items.map((item, i) => (
              <li key={i} className="flex justify-between rounded-lg bg-creme px-3 py-1.5 text-sm">
                <span className="text-encre">{item.label}</span>
                <span className="font-semibold text-gris">× {item.quantity}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {d.tasks && d.tasks.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gris">Tâches</p>
          <ul className="list-disc pl-5 text-sm text-encre">
            {d.tasks.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {d.milestones && d.milestones.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gris">Jalons</p>
          <ul className="flex flex-col gap-1">
            {d.milestones.map((m, i) => (
              <li key={i} className="flex justify-between rounded-lg bg-creme px-3 py-1.5 text-sm">
                <span className="text-encre">{m.label}</span>
                <span className="font-semibold text-vert">
                  {m.amount_xof.toLocaleString('fr-FR')} FCFA
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {d.receipt_required && (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-or/15 px-3 py-2 text-xs font-medium text-encre">
          <IconReceipt className="h-4 w-4 shrink-0" /> Reçu d'achat exigé par le client.
        </p>
      )}
      {d.report_expected && (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-or/15 px-3 py-2 text-xs font-medium text-encre">
          <IconFileText className="h-4 w-4 shrink-0" /> Compte rendu exigé par le client après
          l'intervention.
        </p>
      )}
      {d.report_with_photos && (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-or/15 px-3 py-2 text-xs font-medium text-encre">
          <IconCamera className="h-4 w-4 shrink-0" /> Rapport avec photos exigé par le client.
        </p>
      )}
      {d.photos_dated && (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-or/15 px-3 py-2 text-xs font-medium text-encre">
          <IconCalendar className="h-4 w-4 shrink-0" /> Photos datées exigées pour justifier
          l'avancement du chantier.
        </p>
      )}
    </Card>
  );
}
