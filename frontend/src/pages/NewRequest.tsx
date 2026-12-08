import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCreateRequest } from '../lib/hooks';
import { ApiError } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input, Select, Textarea } from '../components/ui/Field';
import { IconLock } from '../components/ui/icons';
import type { RequestType } from '../lib/types';

const TYPES: { value: RequestType; label: string; hint: string }[] = [
  { value: 'course', label: 'Course', hint: "Liste d'articles, budget, lieu de livraison" },
  { value: 'service', label: 'Service', hint: 'Plomberie, coiffure, soutien scolaire…' },
  { value: 'maison', label: 'Maison', hint: 'Garde, jardin, surveillance pendant absence' },
  {
    value: 'construction',
    label: 'Construction',
    hint: 'Rénovation, maçonnerie, devis par jalons',
  },
];

export default function NewRequest() {
  const navigate = useNavigate();
  const create = useCreateRequest();
  const [type, setType] = useState<RequestType>('course');
  const [form, setForm] = useState({
    title: '',
    description: '',
    budget_cap_xof: '',
    location: '',
    deadline_at: '',
    // course
    itemsText: '',
    receipt_required: true,
    // service
    category: 'autre',
    appointment_at: '',
    report_expected: true,
    // maison
    period_start: '',
    period_end: '',
    tasksText: '',
    report_with_photos: true,
    address: '',
    // construction
    milestonesText: '',
  });
  const [error, setError] = useState('');

  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((f) => ({
        ...f,
        [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value,
      }));

  function buildDetails(): Record<string, unknown> {
    switch (type) {
      case 'course':
        return {
          items: form.itemsText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
            .map((l) => {
              const [label, qty] = l.split('x');
              return { label: (label ?? l).trim(), quantity: Number(qty ?? 1) || 1 };
            }),
          receipt_required: form.receipt_required,
        };
      case 'service':
        return {
          category: form.category,
          appointment_at: form.appointment_at || undefined,
          report_expected: form.report_expected,
        };
      case 'maison':
        return {
          period_start: form.period_start || undefined,
          period_end: form.period_end || undefined,
          tasks: form.tasksText
            .split('\n')
            .map((t) => t.trim())
            .filter(Boolean),
          report_with_photos: form.report_with_photos,
          address: form.address || undefined,
        };
      case 'construction':
        return {
          milestones: form.milestonesText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
            .map((l) => {
              const [label, amount] = l.split('|');
              return { label: (label ?? '').trim(), amount_xof: Number(amount ?? 0) || 0 };
            }),
          photos_dated: true,
        };
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const created = await create.mutateAsync({
        type,
        title: form.title,
        description: form.description || undefined,
        budget_cap_xof: form.budget_cap_xof ? Number(form.budget_cap_xof) : undefined,
        location: form.location || undefined,
        deadline_at: form.deadline_at ? new Date(form.deadline_at).toISOString() : undefined,
        details: buildDetails(),
      });
      navigate(`/demandes/${created.id}/offres`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Publication impossible.');
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link
          to="/missions"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-vert"
        >
          ← Retour
        </Link>
        <h1 className="mt-1 font-display text-2xl font-bold text-encre">Nouvelle demande</h1>
        <p className="text-sm text-gris">Publiable en moins de 3 minutes.</p>
      </div>

      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type de demande">
        {TYPES.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={type === t.value}
            onClick={() => setType(t.value)}
            className={`min-h-14 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${
              type === t.value
                ? 'border-orange bg-orange-doux text-orange-fonce shadow-soft'
                : 'border-ligne bg-white text-gris hover:border-gris-clair'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <p className="text-xs text-gris">{TYPES.find((t) => t.value === type)?.hint}</p>

          <Input
            label="Titre"
            required
            minLength={3}
            maxLength={150}
            value={form.title}
            onChange={set('title')}
            placeholder="Ex. : Courses au marché de Bè"
          />
          <Textarea
            label="Description"
            value={form.description}
            onChange={set('description')}
            placeholder="Précisez le contexte, les contraintes…"
          />

          {type === 'course' && (
            <>
              <Textarea
                label="Liste d'articles (un par ligne, ex. « Riz 5 kg x2 »)"
                value={form.itemsText}
                onChange={set('itemsText')}
                placeholder={'Riz 5 kg x1\nHuile x2\nTomate x1'}
              />
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.receipt_required}
                  onChange={set('receipt_required')}
                  className="h-5 w-5 accent-[#0B5D4B]"
                />
                Reçu d'achat obligatoire
              </label>
            </>
          )}

          {type === 'service' && (
            <>
              <Select
                label="Catégorie"
                value={form.category}
                onChange={set('category')}
                options={[
                  { value: 'plomberie', label: 'Plomberie' },
                  { value: 'electricite', label: 'Électricité' },
                  { value: 'coiffure', label: 'Coiffure / beauté' },
                  { value: 'soutien', label: 'Soutien scolaire' },
                  { value: 'menage', label: 'Ménage' },
                  { value: 'autre', label: 'Autre' },
                ]}
              />
              <Input
                label="Rendez-vous souhaité"
                type="datetime-local"
                value={form.appointment_at}
                onChange={set('appointment_at')}
              />
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.report_expected}
                  onChange={set('report_expected')}
                  className="h-5 w-5 accent-[#0B5D4B]"
                />
                Compte rendu après intervention
              </label>
            </>
          )}

          {type === 'maison' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Début"
                  type="date"
                  value={form.period_start}
                  onChange={set('period_start')}
                />
                <Input
                  label="Fin"
                  type="date"
                  value={form.period_end}
                  onChange={set('period_end')}
                />
              </div>
              <Textarea
                label="Tâches (une par ligne)"
                value={form.tasksText}
                onChange={set('tasksText')}
                placeholder={'Arroser le jardin\nRelever le courrier'}
              />
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.report_with_photos}
                  onChange={set('report_with_photos')}
                  className="h-5 w-5 accent-[#0B5D4B]"
                />
                Rapport avec photos
              </label>
              <Input
                label="Adresse exacte de la maison"
                value={form.address}
                onChange={set('address')}
                placeholder="Rue, repère, point de rendez-vous"
                hint="Cachée jusqu'au choix d'une offre — visible ensuite par l'intervenant retenu."
              />
              <p className="rounded-xl bg-or/15 px-3 py-2 text-xs text-encre">
                <IconLock className="mr-1 inline h-3.5 w-3.5 align-[-2px]" /> L'adresse exacte ne
                sera visible qu'après le choix d'une offre.
              </p>
            </>
          )}

          {type === 'construction' && (
            <>
              <Textarea
                label="Jalons de paiement (un par ligne : « libellé | montant FCFA »)"
                value={form.milestonesText}
                onChange={set('milestonesText')}
                placeholder={'Préparation | 40000\nPeinture | 60000'}
              />
              <p className="text-xs text-gris">
                Les preuves photo datées seront exigées à chaque jalon.
              </p>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Lieu"
              value={form.location}
              onChange={set('location')}
              placeholder="Quartier, ville"
            />
            <Input
              label="Délai souhaité"
              type="datetime-local"
              value={form.deadline_at}
              onChange={set('deadline_at')}
            />
          </div>
          <Input
            label="Budget plafond (FCFA)"
            type="number"
            min={0}
            inputMode="numeric"
            value={form.budget_cap_xof}
            onChange={set('budget_cap_xof')}
            placeholder="Ex. : 20000"
          />

          {error && (
            <p
              role="alert"
              className="animate-shake rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {error}
            </p>
          )}

          <Button type="submit" size="lg" loading={create.isPending}>
            Publier la demande
          </Button>
        </form>
      </Card>
    </div>
  );
}
