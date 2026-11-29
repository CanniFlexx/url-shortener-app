/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SHORT_URL_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
