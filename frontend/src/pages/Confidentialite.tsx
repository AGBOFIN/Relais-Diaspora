import { Link } from 'react-router-dom';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';

const sections = [
  {
    title: 'Finalité',
    body: 'Relais Diaspora est un projet pédagogique permettant de commander, suivre et payer à distance des courses et services au Togo, sans jamais échanger de coordonnées. Les paiements sont entièrement simulés : aucun argent réel ne circule.',
  },
  {
    title: 'Données collectées',
    body: 'Nous collectons uniquement ce qui est nécessaire au fonctionnement : pseudonyme, adresse e-mail (utilisée pour la vérification par code), rôle (client, intervenant, responsable), contenu des missions et messages, et horodatages techniques. Vos coordonnées de contact (téléphone, e-mail personnel) ne sont jamais affichées aux autres utilisateurs.',
  },
  {
    title: 'Vos droits',
    body: 'Conformément à la loi togolaise n° 2019-014 sur la protection des données personnelles, vous disposez d’un droit d’accès, de rectification et de suppression de vos données. Vous pouvez supprimer votre compte à tout moment depuis la page Profil : votre pseudonyme est anonymisé et vos données personnelles effacées.',
  },
  {
    title: 'Durées de conservation',
    body: 'Les durées de conservation précises sont en cours de validation par l’équipe du projet et seront précisées ici avant toute mise en production. En attendant : les comptes non vérifiés sont supprimés automatiquement après une période d’essai, et les journaux techniques sont conservés pour une durée limitée à des fins de sécurité.',
  },
  {
    title: 'Contact',
    body: 'Pour toute question relative à vos données personnelles, contactez l’équipe du projet via les canaux indiqués dans le dépôt du projet.',
  },
];

export default function Confidentialite() {
  return (
    <div className="min-h-dvh bg-creme text-encre">
      <header className="border-b border-encre/10 bg-creme/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-5">
          <Link to="/">
            <Logo size={40} />
          </Link>
          <Link to="/connexion">
            <Button variant="ghost">Se connecter</Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-5 py-12">
        <h1 className="font-display text-3xl font-bold tracking-tight text-encre">
          Politique de confidentialité
        </h1>
        <p className="mt-3 text-sm text-gris">
          Dernière mise à jour : projet pédagogique — document simplifié.
        </p>

        <div className="mt-10 space-y-8">
          {sections.map((s) => (
            <section key={s.title}>
              <h2 className="font-display text-xl font-bold text-encre">{s.title}</h2>
              <p className="mt-2 leading-relaxed text-gris">{s.body}</p>
              {s.title === 'Durées de conservation' && (
                <p className="mt-3 inline-block rounded-lg bg-or-doux px-3 py-1.5 text-xs font-bold text-orange-fonce">
                  Durées exactes : À VALIDER
                </p>
              )}
            </section>
          ))}
        </div>

        <div className="mt-12 border-t border-encre/10 pt-6">
          <Link to="/" className="text-sm font-semibold text-vert hover:underline">
            ← Retour à l’accueil
          </Link>
        </div>
      </main>
    </div>
  );
}
