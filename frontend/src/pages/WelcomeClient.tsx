import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import { IconArrowRight, IconCard, IconChat, IconShield } from '../components/ui/icons';

const SLIDES = [
  {
    icon: IconChat,
    title: 'Comment ça marche',
    body: 'Vous publiez une demande — course, service, maison vide ou construction. Un intervenant qualifié de la diaspora ou du pays vous fait une offre. Vous choisissez, tout se passe dans l’application.',
  },
  {
    icon: IconShield,
    title: 'Aucun contact échangé',
    body: 'Ni numéro, ni adresse, ni réseau social ne sont jamais visibles. Le chat et les appels passent par un relais protégé : vous discutez librement sans jamais vous exposer. Toute tentative de coordonnée est filtrée.',
  },
  {
    icon: IconCard,
    title: 'Paiement en séquestre simulé',
    body: 'Vous payez à la plateforme, pas à l’intervenant. Le montant est libéré uniquement quand vous confirmez que le travail est terminé — ou après le délai prévu en cas de litige. Projet pédagogique : aucun argent réel ne circule.',
  },
] as const;

export default function WelcomeClient() {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;
  const Slide = SLIDES[index]!;

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-creme px-5 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo size={56} />
        </div>

        <div
          key={index}
          className="motion-safe:animate-fade-up rounded-3xl border border-ligne bg-white p-7 shadow-soft"
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-vert/10 text-vert">
            <Slide.icon className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-encre">
            {Slide.title}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-gris">{Slide.body}</p>
        </div>

        <div className="mt-6 flex items-center justify-between">
          <div className="flex gap-2" role="tablist" aria-label="Progression">
            {SLIDES.map((_, i) => (
              <button
                key={i}
                role="tab"
                aria-selected={i === index}
                aria-label={`Étape ${i + 1} sur ${SLIDES.length}`}
                onClick={() => setIndex(i)}
                className={`h-2.5 rounded-full transition-all ${
                  i === index ? 'w-8 bg-vert' : 'w-2.5 bg-ligne'
                }`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {index > 0 && (
              <Button variant="ghost" onClick={() => setIndex((i) => i - 1)}>
                Retour
              </Button>
            )}
            {last ? (
              <Button onClick={() => navigate('/missions/nouvelle')}>
                Publier ma première demande
                <IconArrowRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={() => setIndex((i) => i + 1)}>Suivant</Button>
            )}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gris">
          Vous pourrez revoir ces informations à tout moment depuis votre accueil.
        </p>
      </div>
    </div>
  );
}
