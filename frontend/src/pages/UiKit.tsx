import { Button } from '../components/ui/Button';
import { Card, Tag } from '../components/ui/Card';
import { Input, Select, Textarea } from '../components/ui/Field';
import { Stepper } from '../components/ui/Stepper';
import { Modal } from '../components/ui/Modal';
import { ToastProvider, useToast } from '../components/ui/Toast';
import { Skeleton, SkeletonList } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/States';
import { useState } from 'react';
import { OtpInput } from '../components/ui/OtpInput';

// Page de démonstration du kit UI (accessible sur /dev/ui-kit).
function Demo() {
  const toast = useToast();
  const [modal, setModal] = useState(false);
  const [otp, setOtp] = useState('');

  return (
    <div className="flex flex-col gap-6 pb-10">
      <h1 className="font-display text-2xl font-bold">Kit UI — démo</h1>

      <Card>
        <h2 className="mb-3 font-display font-bold">Boutons</h2>
        <div className="flex flex-wrap gap-2">
          <Button>Primaire</Button>
          <Button variant="secondary">Secondaire</Button>
          <Button variant="ghost">Fantôme</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="gold">Or</Button>
          <Button loading>Chargement</Button>
          <Button disabled>Désactivé</Button>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 font-display font-bold">Champs</h2>
        <div className="flex flex-col gap-4">
          <Input label="Texte" placeholder="Saisir…" />
          <Input label="Avec erreur" error="Ce champ est requis" defaultValue="x" />
          <Input label="Avec aide" hint="Information complémentaire" />
          <Textarea label="Zone de texte" />
          <Select
            label="Choix"
            options={[
              { value: 'a', label: 'Option A' },
              { value: 'b', label: 'Option B' },
            ]}
          />
          <OtpInput onComplete={setOtp} />
          {otp && <p className="text-sm">OTP reçu : {otp}</p>}
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 font-display font-bold">Tags & états</h2>
        <div className="flex flex-wrap gap-2">
          <Tag tone="vert">Validé</Tag>
          <Tag tone="or">En attente</Tag>
          <Tag tone="gris">Clos</Tag>
          <Tag tone="rouge">Litige</Tag>
          <Tag tone="bleu">Info</Tag>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 font-display font-bold">Frise (Stepper)</h2>
        <Stepper
          title="Étapes de mission"
          steps={[
            { key: '1', label: 'Attribuée', done: true, at: '09:12' },
            { key: '2', label: 'En cours', done: true, at: '09:40' },
            { key: '3', label: 'Preuve déposée', done: true, at: '10:05' },
            { key: '4', label: 'En route', done: false, current: true },
            { key: '5', label: 'Livrée', done: false },
            { key: '6', label: 'Confirmée', done: false },
          ]}
        />
      </Card>

      <Card>
        <h2 className="mb-3 font-display font-bold">États</h2>
        <div className="flex flex-col gap-3">
          <SkeletonList rows={2} />
          <div className="h-4">
            <Skeleton className="h-4 w-1/2" />
          </div>
          <EmptyState title="Aucune donnée" message="État vide de démonstration." />
          <ErrorState message="Erreur réseau simulée." />
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => toast('Information', 'info')}>
          Toast info
        </Button>
        <Button variant="secondary" onClick={() => toast('Succès !', 'success')}>
          Toast succès
        </Button>
        <Button variant="secondary" onClick={() => toast('Erreur !', 'error')}>
          Toast erreur
        </Button>
        <Button variant="secondary" onClick={() => setModal(true)}>
          Ouvrir modale
        </Button>
      </div>

      <Modal open={modal} title="Modale" onClose={() => setModal(false)}>
        <p className="text-sm text-gris">Contenu de la modale accessible (focus piégé, Échap).</p>
      </Modal>
    </div>
  );
}

export default function UiKit() {
  return (
    <ToastProvider>
      <div className="mx-auto w-full max-w-md px-4 py-6">
        <Demo />
      </div>
    </ToastProvider>
  );
}
