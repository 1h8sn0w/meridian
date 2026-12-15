/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly PUBLIC_RELEASE_AT?: string
  readonly PUBLIC_APP_NAME?: string
  readonly PUBLIC_LEGAL_CONTACT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
