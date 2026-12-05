// Préparation des images avant upload : suppression des EXIF
// (re-encodage canvas), redimensionnement et compression.
// Règle CDC : jamais de métadonnées (GPS…) transmises à la plateforme.

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.85;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function isAcceptedImage(file: File): boolean {
  return ACCEPTED_TYPES.includes(file.type);
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image illisible.'));
    };
    img.src = url;
  });
}

// Ré-encode en JPEG : le canvas ne conserve aucune métadonnée EXIF.
export async function prepareImage(file: File): Promise<File> {
  if (!isAcceptedImage(file)) {
    throw new Error('Format accepté : JPEG, PNG ou WebP.');
  }
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Traitement d’image impossible.');
  // Fond blanc pour les PNG/WebP avec transparence.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  );
  if (!blob) throw new Error('Compression de l’image impossible.');
  if (blob.size > MAX_IMAGE_BYTES) {
    throw new Error('Image trop lourde même après compression (max 5 Mo).');
  }
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'preuve';
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
}
