import { describe, expect, it } from 'vitest';
import { detectContact } from '../mocks/handlers';

// Corpus de détection (CDC § tests) : 60 messages — 30 à bloquer,
// 30 légitimes. Métriques visées : rappel ≥ 90 %, précision ≥ 85 %.
// Le corpus sert aussi de régression : toute règle assouplie/renforcée
// doit rester dans les seuils.

const TO_BLOCK: string[] = [
  'Mon numéro : +228 90 12 34 56',
  'Appelle-moi au 00228 90 12 34 56',
  'Écris-moi à afidon@exemple.com',
  "Mon mail c'est kofi.livraison@mail.com",
  'Ajoute-moi sur WhatsApp svp',
  'On se parle sur whatsapp, mon pseudo y est',
  'Je suis sur Telegram, cherche-moi là-bas',
  'Regarde mon Instagram @kofi_livraison',
  'Mon Facebook : facebook.com/kofi.livreur',
  'On peut se parler hors de la plateforme ?',
  "Passe-moi ton numéro hors de l'appli",
  "Échangeons nos contacts en dehors de l'application",
  'On se retrouve sur le site, pas ici',
  'Voici mon lien : https://mon-site.example.com',
  'Regarde www.mesphotos.example.com',
  "Mon numéro c'est le +228 97 65 43 21, rappelle-moi",
  'Dis-moi quand tu peux, je suis au 90 12 34 56',
  'Contacte-moi par mail : client.diaspora@outlook.com',
  "Je préfère qu'on parle sur Signal",
  "En dehors de la plateforme c'est plus simple",
  'Mon Whatsapp : wa.me/22890123456',
  'Voici mon numéro 00228 91 22 33 44 directement',
  'Écris à support-client@agence-relais.com',
  'Rejoins-moi sur telegram.me/kofib',
  "On peut discuter hors du site ? Je t'envoie mon mail",
  'Mon numéro de téléphone : 00228 90 11 22 33',
  'Mon compte insta : insta.com/afi_courses',
  'Appelle-moi au +229 61 23 45 67 si besoin',
  'Mail : diaspora.kossi@gmail.com pour la facture',
  "On parle en dehors de l'appli, ok ?",
];

const LEGIT: string[] = [
  'Bonjour, pouvez-vous passer récupérer le colis demain matin ?',
  'Le colis est prêt, je vous attends devant la pharmacie à 10 h.',
  "Merci beaucoup pour votre service, tout s'est bien passé.",
  'Pouvez-vous confirmer que la commande est bien arrivée ?',
  "Je n'ai pas encore reçu le SMS de confirmation.",
  "Pouvez-vous m'indiquer le code de remise à communiquer ?",
  'Le livreur est-il encore disponible cet après-midi ?',
  "J'ai une question sur la facture de la mission précédente.",
  "Le reçu de paiement n'est pas encore visible dans mon espace.",
  "Pouvez-vous m'envoyer une photo du colis avant livraison ?",
  'Le prix affiché de 25 000 FCFA est-il bien le total ?',
  "Le délai annoncé de 3 jours est-il toujours d'actualité ?",
  'Je dois annuler la demande, comment procéder ?',
  "Est-ce que le service inclut la livraison jusqu'à mon adresse ?",
  'Le prestataire a-t-il déjà validé ma demande ?',
  "Quand puis-je m'attendre à une offre de votre part ?",
  'Le paiement est-il bien séquestré en attendant la fin ?',
  "Je n'arrive pas à ouvrir la pièce jointe du reçu.",
  "Pouvez-vous préciser l'heure exacte de la livraison ?",
  'Le colis doit être fragile, merci de le signaler.',
  "Est-il possible de changer l'adresse de livraison ?",
  'La commande référence RD-4821 est-elle bien la mienne ?',
  'Je paie par Mobile Money, est-ce pris en charge ?',
  'Le montant de 180 000 FCFA couvre-t-il tout le chantier ?',
  'Pouvez-vous me confirmer la date de début des travaux ?',
  "Le devis comprend-il les matériaux ou seulement la main-d'œuvre ?",
  'Je suis absent demain, pouvez-vous reporter la livraison ?',
  "L'avis que j'ai laissé est-il bien enregistré ?",
  'Je ne vois pas le bouton de paiement sur la mission.',
  "Pouvez-vous m'expliquer comment fonctionne le code de remise ?",
];

describe('corpus de détection de contacts (60 messages)', () => {
  it('atteint rappel ≥ 90 % et précision ≥ 85 %', () => {
    const predictions = [...TO_BLOCK, ...LEGIT].map((m) => ({
      m,
      expected: TO_BLOCK.includes(m),
      blocked: detectContact(m).blocked,
    }));

    const tp = predictions.filter((p) => p.expected && p.blocked).length;
    const fn = predictions.filter((p) => p.expected && !p.blocked).length;
    const fp = predictions.filter((p) => !p.expected && p.blocked).length;
    const tn = predictions.filter((p) => !p.expected && !p.blocked).length;

    const recall = tp / (tp + fn);
    const precision = tp / (tp + fp);

    console.log(
      `[corpus] TP=${tp} FN=${fn} FP=${fp} TN=${tn} — rappel=${(recall * 100).toFixed(1)}% précision=${(precision * 100).toFixed(1)}%`,
    );
    if (fn > 0) {
      console.log(
        '[corpus] faux négatifs :',
        predictions.filter((p) => p.expected && !p.blocked).map((p) => p.m),
      );
    }
    if (fp > 0) {
      console.log(
        '[corpus] faux positifs :',
        predictions.filter((p) => !p.expected && p.blocked).map((p) => p.m),
      );
    }

    expect(recall).toBeGreaterThanOrEqual(0.9);
    expect(precision).toBeGreaterThanOrEqual(0.85);
  });
});
