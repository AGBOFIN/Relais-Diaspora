import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Logo } from '../components/ui/Logo';

const steps = [
  { icon: '🛒', title: 'Commandez', text: 'Décrivez votre course, service ou mission en 3 minutes.' },
  { icon: '🤝', title: 'Choisissez', text: 'Comparez les offres par prix et délai — jamais de contact direct.' },
  { icon: '📍', title: 'Suivez', text: 'Frise en temps réel, preuves photo, code de remise sécurisé.' },
  { icon: '💳', title: 'Payez', text: 'Paiement séquestré, libéré uniquement après votre confirmation.' },
];

export default function Landing() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8 sm:max-w-lg">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Logo size={44} />
          <span className="font-display text-lg font-bold text-encre">Relais Diaspora</span>
        </div>
        <Link
          to="/connexion"
          className="flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-vert hover:bg-vert/5"
        >
          Se connecter
        </Link>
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

        <ul className="flex flex-col gap-3">
          {steps.map((s) => (
            <li key={s.title}>
              <Card className="flex items-start gap-4">
                <span aria-hidden="true" className="text-2xl">
                  {s.icon}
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
          <Link to="/inscription">
            <Button size="lg" className="w-full">
              Créer un compte
            </Button>
          </Link>
          <p className="text-center text-xs text-gris">
            Démonstration — aucun paiement réel, aucune donnée réelle.
          </p>
        </div>
      </main>
    </div>
  );
}
