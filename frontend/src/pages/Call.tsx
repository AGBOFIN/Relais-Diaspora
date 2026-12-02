// Écran d'appel audio LiveKit : jeton court, pseudonyme affiché,
// micro coupable, raccrochage, états de connexion.
// Aucun numéro de téléphone n'est jamais affiché ni nécessaire.
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ConnectionState, Room, RoomEvent } from 'livekit-client';
import { useCallToken, useMission } from '../lib/hooks';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Logo } from '../components/ui/Logo';

type Phase = 'idle' | 'connecting' | 'connected' | 'error';

export default function Call() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: mission } = useMission(id);
  const callToken = useCallToken(id ?? '');
  const roomRef = useRef<Room | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState('');

  const counterparty = mission?.counterparty_pseudonym ?? '…';

  async function startCall() {
    setError('');
    setPhase('connecting');
    try {
      const info = await callToken.mutateAsync();
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;
      room.on(RoomEvent.ConnectionStateChanged, (s) => {
        if (s === ConnectionState.Connected) setPhase('connected');
        if (s === ConnectionState.Disconnected) setPhase('idle');
      });
      await room.connect(info.url, info.token);
      await room.localParticipant.setMicrophoneEnabled(true);
    } catch {
      setPhase('error');
      setError('Appel impossible : serveur LiveKit injoignable ou jeton refusé.');
    }
  }

  async function toggleMic() {
    const room = roomRef.current;
    if (!room) return;
    const next = !muted;
    await room.localParticipant.setMicrophoneEnabled(!next);
    setMuted(next);
  }

  function hangUp() {
    void roomRef.current?.disconnect();
    roomRef.current = null;
    setPhase('idle');
    setMuted(false);
    navigate(`/missions/${id}`);
  }

  useEffect(() => () => void roomRef.current?.disconnect(), []);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-between px-6 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo size={72} />
        <h1 className="font-display text-xl font-bold text-encre">Appel audio</h1>
        <p className="text-sm text-gris">
          Avec <strong className="text-encre">{counterparty}</strong> — pseudonyme uniquement, aucun
          numéro affiché.
        </p>
      </div>

      <Card className="flex w-full flex-col items-center gap-3 py-8">
        <span
          aria-hidden="true"
          className={`flex h-20 w-20 items-center justify-center rounded-full font-display text-2xl font-bold ${
            phase === 'connected' ? 'bg-vert text-or animate-pulse' : 'bg-creme text-vert'
          }`}
        >
          {counterparty.slice(0, 1).toUpperCase()}
        </span>
        <p className="font-semibold text-encre" aria-live="polite">
          {phase === 'idle' && 'Prêt à appeler'}
          {phase === 'connecting' && 'Connexion…'}
          {phase === 'connected' && 'Connecté'}
          {phase === 'error' && 'Échec de la connexion'}
        </p>
        {error && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </Card>

      <div className="flex w-full flex-col gap-3">
        {phase !== 'connected' ? (
          <Button size="lg" loading={phase === 'connecting'} onClick={() => void startCall()}>
            📞 Démarrer l'appel
          </Button>
        ) : (
          <>
            <Button size="lg" variant="secondary" onClick={() => void toggleMic()}>
              {muted ? '🎤 Réactiver le micro' : '🔇 Couper le micro'}
            </Button>
            <Button size="lg" variant="danger" onClick={hangUp}>
              Raccrocher
            </Button>
          </>
        )}
        {phase === 'idle' && (
          <Button variant="ghost" onClick={() => navigate(`/missions/${id}`)}>
            Annuler
          </Button>
        )}
        <p className="text-center text-xs text-gris">
          Audio chiffré de bout en bout via LiveKit — pas d'enregistrement.
        </p>
      </div>
    </div>
  );
}
