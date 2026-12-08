import { useEffect, useState } from 'react';
import { getToken } from '../../lib/session';

// Les avatar_url de l'API sont des URL signées protégées par Bearer : un
// <img> ne peut pas poser l'en-tête Authorization → on récupère l'image
// en blob authentifié (mémoire uniquement : jamais en cache SW ni HTTP).
const blobCache = new Map<string, string>();

function useAuthenticatedSrc(src: string | null | undefined): string | null {
  // Résultat du fetch authentifié, indexé par URL (évite les setState
  // synchrones dans l'effet : le lint react-hooks l'interdit).
  const [fetched, setFetched] = useState<{ key: string; url: string | null } | null>(null);
  const needsFetch = !!src && src.includes('/api/');
  const cached = needsFetch ? blobCache.get(src) : undefined;

  useEffect(() => {
    if (!needsFetch || cached || !src) return;
    let cancelled = false;
    const token = getToken();
    fetch(src, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => {
        if (!r.ok) throw new Error('avatar');
        return r.blob();
      })
      .then((b) => {
        if (cancelled) return;
        const objectUrl = URL.createObjectURL(b);
        // Borne le cache : les URL signées tournent (~5 min), on révoque
        // les plus anciennes entrées pour ne pas gonfler la mémoire.
        if (blobCache.size >= 40) {
          const oldest = blobCache.keys().next().value;
          if (oldest) {
            URL.revokeObjectURL(blobCache.get(oldest)!);
            blobCache.delete(oldest);
          }
        }
        blobCache.set(src, objectUrl);
        setFetched({ key: src, url: objectUrl });
      })
      .catch(() => {
        if (!cancelled) setFetched({ key: src, url: null }); // → initiales
      });
    return () => {
      cancelled = true;
    };
  }, [src, needsFetch, cached]);

  if (!needsFetch) return src ?? null;
  if (cached) return cached;
  return fetched?.key === src ? fetched.url : null;
}

// Avatar utilisateur : photo si disponible, sinon initiales sur fond vert.
// Utilisé partout où un utilisateur est représenté (jamais d'e-mail/téléphone).
export function Avatar({
  name,
  src,
  size = 40,
  className = '',
}: {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
}) {
  const imageSrc = useAuthenticatedSrc(src);
  const initials = name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const style = { width: size, height: size, fontSize: Math.round(size * 0.4) };

  if (imageSrc) {
    return (
      <img
        src={imageSrc}
        alt={`Photo de ${name}`}
        width={size}
        height={size}
        className={`shrink-0 rounded-full object-cover ${className}`}
        style={style}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-vert-doux font-display font-bold text-vert ${className}`}
      style={style}
    >
      {initials || '?'}
    </span>
  );
}
