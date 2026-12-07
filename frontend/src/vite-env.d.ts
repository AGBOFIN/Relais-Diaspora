/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Base URL de l'API (défaut '/api/v1'). */
  readonly VITE_API_BASE_URL?: string
  /** 'true' → démarre MSW (mocks) au lieu de l'API réelle. */
  readonly VITE_USE_MOCKS?: string
  /** URL WebSocket LiveKit (optionnel, fallback ws://localhost:7880). */
  readonly VITE_LIVEKIT_URL?: string
  /** Reverb : clé applicative, hôte, port, scheme (optionnel). */
  readonly VITE_REVERB_APP_KEY?: string
  readonly VITE_REVERB_HOST?: string
  readonly VITE_REVERB_PORT?: string
  readonly VITE_REVERB_SCHEME?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
