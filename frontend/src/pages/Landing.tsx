import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Logo } from '../components/ui/Logo';
import { InstallButton } from '../components/InstallButton';
import { IconCart, IconUsers, IconPin, IconCard } from '../components/ui/icons';

const steps = [
  {
    icon: IconCart,
    title: 'Commandez',
    text: 'Décrivez votre course, service ou mission en 3 minutes.',
  },
  {
    icon: IconUsers,
    title: 'Choisissez',
    text: 'Comparez les offres par prix et délai — jamais de contact direct.',
  },
  {
    icon: IconPin,
    title: 'Suivez',
    text: 'Frise en temps réel, preuves photo, code de remise sécurisé.',
  },
  {
    icon: IconCard,
    title: 'Payez',
    text: 'Paiement séquestré, libéré uniquement après votre confirmation.',
  },
];

export default function Landing() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8 sm:max-w-lg">
      <header className="flex items-center">
        <Logo size={48} />
      </header>

      <main className="flex flex-1 flex-col gap-6 py-8">
        <section className="text-center">
          <h1 className="font-display text-3xl font-bold leading-tight text-encre sm:text-4xl">
            Vos proches, vos affaires,
            <br />
            <span className="text-vert">sans jamais donner votre numéro.</span>
          </h1>
          <p className="mt-4 text-base text-gris">
            Commandez et suivez des courses et services au Togo depuis l'étranger. Paiement
            sécurisé, intervenants vérifiés, zéro contact direct.
          </p>
        </section>

        <ul className="stagger flex flex-col gap-3">
          {steps.map((s) => (
            <li key={s.title}>
              <Card className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-vert/10 text-vert">
                  <s.icon className="h-6 w-6" />
                </span>
                <div>
                  <h2 className="font-display font-bold text-encre">{s.title}</h2>
                  <p className="text-sm text-gris">{s.text}</p>
                </div>
              </Card>
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-col gap-3 pb-6">
          <InstallButton className="w-full" />
          <Link to="/inscription">
            <Button size="lg" className="w-full">
              Créer un compte
            </Button>
          </Link>
          <Link to="/connexion">
            <Button variant="secondary" size="lg" className="w-full">
              Se connecter
            </Button>
          </Link>
          <p className="text-center text-xs text-gris">
            Environnement de démonstration — les paiements sont simulés, aucune donnée bancaire
            réelle n'est manipulée.
          </p>
        </div>
      </main>
    </div>
  );
}
