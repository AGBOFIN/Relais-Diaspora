// Écran d'appel LiveKit : audio + vidéo (bonus US18).
// Caméra locale en PiP, flux distant en grand, micro et caméra coupables,
// raccrochage, états de connexion. Jeton court, pseudonyme affiché,
// aucun numéro de téléphone jamais affiché ni nécessaire.
// Si la caméra est refusée/absente, l'appel continue en audio seul.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ConnectionState,
  Room,
  RoomEvent,
  Track,
  type Participant,
  type RemoteTrack,
} from 'livekit-client';
import { useCallToken, useMission } from '../lib/hooks';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Logo } from '../components/ui/Logo';
import { IconCamera, IconMic, IconMicOff, IconPhone, IconVideoOff } from '../components/ui/icons';

type Phase = 'idle' | 'connecting' | 'connected' | 'error';

interface RoomTracks {
  localCamera: Track | null;
  remoteCamera: RemoteTrack | null;
  remoteAudio: RemoteTrack[];
}

function cameraTrackOf(p: Participant): Track | null {
  return p.getTrackPublication(Track.Source.Camera)?.track ?? null;
}

function audioTracksOf(p: Participant): RemoteTrack[] {
  return [...p.trackPublications.values()]
    .filter((pub) => pub.source === Track.Source.Microphone && pub.track)
    .map((pub) => pub.track as RemoteTrack);
}

// Attache/détache une piste vidéo sur un <video> React.
function VideoTrackView({
  track,
  className,
  muted,
}: {
  track: Track;
  className?: string;
  muted?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

// Attache une piste audio distante (nécessaire à l'appel, muette à l'image).
function AudioTrackView({ track }: { track: RemoteTrack }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return <audio ref={ref} autoPlay />;
}

// Remonte les pistes camera/audio exposées par le room (local + distants).
function useRoomTracks(room: Room | null): RoomTracks {
  const [tracks, setTracks] = useState<RoomTracks>({
    localCamera: null,
    remoteCamera: null,
    remoteAudio: [],
  });

  useEffect(() => {
    if (!room) return;
    const update = () => {
      let remoteCamera: RemoteTrack | null = null;
      const remoteAudio: RemoteTrack[] = [];
      for (const p of room.remoteParticipants.values()) {
        const cam = cameraTrackOf(p);
        if (cam && !remoteCamera) remoteCamera = cam as RemoteTrack;
        remoteAudio.push(...audioTracksOf(p));
      }
      setTracks({
        localCamera: room.localParticipant.isCameraEnabled
          ? cameraTrackOf(room.localParticipant)
          : null,
        remoteCamera,
        remoteAudio,
      });
    };
    const events = [
      RoomEvent.TrackSubscribed,
      RoomEvent.TrackUnsubscribed,
      RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted,
      RoomEvent.TrackPublished,
      RoomEvent.TrackUnpublished,
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
    ];
    events.forEach((e) => room.on(e, update));
    update();
    return () => events.forEach((e) => room.off(e, update));
  }, [room]);

  return tracks;
}

export default function Call() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: mission } = useMission(id);
  const callToken = useCallToken(id ?? '');
  const roomRef = useRef<Room | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [cameraWarning, setCameraWarning] = useState('');
  const [error, setError] = useState('');
  const tracks = useRoomTracks(phase === 'connected' ? room : null);

  const counterparty = mission?.counterparty_pseudonym ?? '…';

  const startCall = useCallback(async () => {
    setError('');
    setCameraWarning('');
    setPhase('connecting');
    try {
      const info = await callToken.mutateAsync();
      const r = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = r;
      setRoom(r);
      r.on(RoomEvent.ConnectionStateChanged, (s) => {
        if (s === ConnectionState.Connected) setPhase('connected');
        if (s === ConnectionState.Disconnected) setPhase('idle');
      });
      await r.connect(info.url, info.token);
      await r.localParticipant.setMicrophoneEnabled(true);
      try {
        await r.localParticipant.setCameraEnabled(true);
        setCameraOff(false);
      } catch {
        // Caméra refusée ou absente : on continue en audio seul.
        setCameraOff(true);
        setCameraWarning('Caméra indisponible — appel audio seul.');
      }
    } catch {
      setPhase('error');
      setError('Appel impossible : serveur LiveKit injoignable ou jeton refusé.');
    }
  }, [callToken]);

  async function toggleMic() {
    const r = roomRef.current;
    if (!r) return;
    const next = !muted;
    await r.localParticipant.setMicrophoneEnabled(!next);
    setMuted(next);
  }

  async function toggleCamera() {
    const r = roomRef.current;
    if (!r) return;
    const next = !cameraOff;
    try {
      await r.localParticipant.setCameraEnabled(!next);
      setCameraOff(next);
      if (!next) setCameraWarning('');
    } catch {
      setCameraWarning('Caméra indisponible sur cet appareil.');
    }
  }

  function hangUp() {
    void roomRef.current?.disconnect();
    roomRef.current = null;
    setRoom(null);
    setPhase('idle');
    setMuted(false);
    setCameraOff(false);
    setCameraWarning('');
    navigate(`/missions/${id}`);
  }

  useEffect(() => () => void roomRef.current?.disconnect(), []);

  const localCam = phase === 'connected' && !cameraOff ? tracks.localCamera : null;
  const remoteCam = phase === 'connected' ? tracks.remoteCamera : null;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-between px-6 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo size={72} />
        <h1 className="font-display text-xl font-bold text-encre">Appel vidéo</h1>
        <p className="text-sm text-gris">
          Avec <strong className="text-encre">{counterparty}</strong> — pseudonyme uniquement, aucun
          numéro affiché.
        </p>
      </div>

      <Card className="relative w-full overflow-hidden py-0">
        {/* Scène distante : caméra si publiée, sinon avatar */}
        <div className="relative flex aspect-[4/3] w-full items-center justify-center bg-encre">
          {remoteCam ? (
            <VideoTrackView track={remoteCam} className="h-full w-full object-cover" />
          ) : (
            <>
              <span
                aria-hidden="true"
                className={`flex h-24 w-24 items-center justify-center rounded-full font-display text-3xl font-bold ${
                  phase === 'connected' ? 'bg-vert text-or animate-pulse' : 'bg-creme text-vert'
                }`}
              >
                {counterparty.slice(0, 1).toUpperCase()}
              </span>
              {/* Caméra locale en aperçu quand l'interlocuteur n'envoie pas de flux */}
              {localCam && (
                <div className="absolute bottom-3 right-3 w-28 overflow-hidden rounded-xl border-2 border-white/70">
                  <VideoTrackView
                    track={localCam}
                    muted
                    className="-scale-x-100 aspect-[4/3] w-full object-cover"
                  />
                </div>
              )}
            </>
          )}
          <p className="absolute left-3 top-3 rounded-full bg-encre/70 px-3 py-1 text-xs font-semibold text-white">
            {counterparty}
          </p>
          <p className="absolute bottom-3 left-3 rounded-full bg-encre/70 px-3 py-1 text-xs font-semibold text-white">
            {phase === 'idle' && 'En attente'}
            {phase === 'connecting' && 'Connexion…'}
            {phase === 'connected' && 'Connecté'}
            {phase === 'error' && 'Échec de la connexion'}
          </p>
        </div>

        {/* Caméra locale en PiP quand le flux distant est visible */}
        {remoteCam && localCam && (
          <div className="absolute bottom-12 right-3 w-32 overflow-hidden rounded-xl border-2 border-white/70">
            <VideoTrackView
              track={localCam}
              muted
              className="-scale-x-100 aspect-[4/3] w-full object-cover"
            />
          </div>
        )}

        {/* Audios distants (muets à l'image, nécessaires à l'appel) */}
        {tracks.remoteAudio.map((t, i) => (
          <AudioTrackView key={i} track={t} />
        ))}
      </Card>

      {(error || cameraWarning) && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error || cameraWarning}
        </p>
      )}

      <div className="flex w-full flex-col gap-3">
        {phase !== 'connected' ? (
          <Button size="lg" loading={phase === 'connecting'} onClick={() => void startCall()}>
            <IconPhone className="mr-1 inline h-5 w-5 align-[-2px]" /> Démarrer l'appel
          </Button>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <Button size="lg" variant="secondary" onClick={() => void toggleMic()}>
              {muted ? (
                <IconMic className="mr-1 inline h-5 w-5 align-[-2px]" />
              ) : (
                <IconMicOff className="mr-1 inline h-5 w-5 align-[-2px]" />
              )}
              {muted ? 'Activer' : 'Micro'}
            </Button>
            <Button size="lg" variant="secondary" onClick={() => void toggleCamera()}>
              {cameraOff ? (
                <IconCamera className="mr-1 inline h-5 w-5 align-[-2px]" />
              ) : (
                <IconVideoOff className="mr-1 inline h-5 w-5 align-[-2px]" />
              )}
              Caméra
            </Button>
            <Button size="lg" variant="danger" onClick={hangUp}>
              Raccrocher
            </Button>
          </div>
        )}
        {phase === 'idle' && (
          <Button variant="ghost" onClick={() => navigate(`/missions/${id}`)}>
            Annuler
          </Button>
        )}
        <p className="text-center text-xs text-gris">
          Appel chiffré de bout en bout via LiveKit — pas d'enregistrement, aucun numéro visible.
        </p>
      </div>
    </div>
  );
}
