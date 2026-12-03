/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly PUBLIC_RELEASE_AT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
