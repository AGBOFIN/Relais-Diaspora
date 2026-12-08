import { Link } from 'react-router-dom';
import { AuthScaffold } from '../components/ui/AuthScaffold';
import { Button } from '../components/ui/Button';
import { IconLock } from '../components/ui/icons';

export default function OtpVerify() {
  return (
    <AuthScaffold>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <span className="flex h-16 w-16 animate-pop items-center justify-center rounded-3xl bg-orange-doux text-orange">
          <IconLock className="h-8 w-8" />
        </span>
        <h1 className="font-display text-2xl font-bold text-encre">Vérification requise</h1>
        <p className="text-sm text-gris">
          Votre session a expiré ou n'est plus valide. Reconnectez-vous pour continuer — un nouveau
          code vous sera envoyé.
        </p>
        <Link to="/connexion" className="mt-2 w-full">
          <Button size="lg" className="w-full">
            Se reconnecter
          </Button>
        </Link>
      </div>
    </AuthScaffold>
  );
}
