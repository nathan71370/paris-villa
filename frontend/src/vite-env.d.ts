/// <reference types="vite/client" />

// Variables d'environnement Vite specifiques a Paris Villa (toutes optionnelles).
interface ImportMetaEnv {
  readonly VITE_BACKEND_URL?: string;
  readonly VITE_BACKEND_PORT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
