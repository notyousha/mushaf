/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/** Build stamp injected by vite.config.ts. */
declare const __BUILD__: string

interface ImportMetaEnv {
  /** Storage namespace for preview builds; unset in production. */
  readonly VITE_STORAGE_NS?: string
}
