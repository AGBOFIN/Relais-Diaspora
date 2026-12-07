import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/ui/Logo';

export default function OtpVerify() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo size={64} />
      <h1 className="font-display text-2xl font-bold text-encre">Vérification requise</h1>
      <p className="text-sm text-gris">
        Votre session a expiré ou n'est plus valide. Reconnectez-vous pour continuer.
      </p>
      <Link to="/connexion">
        <Button size="lg">Se reconnecter</Button>
      </Link>
    </div>
  );
}
