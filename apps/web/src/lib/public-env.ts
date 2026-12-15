export const DEFAULT_APP_NAME = 'Meridian'

export type PublicEnv = {
  releaseAt: string
  appName: string
  legalContact: string
}

export function installationName(appName: string): string {
  const name = appName.trim()
  return name || DEFAULT_APP_NAME
}

declare global {
  interface Window {
    __MERIDIAN_ENV__?: Partial<PublicEnv>
  }
}

function fromPage(key: keyof PublicEnv): string {
  const value = window.__MERIDIAN_ENV__?.[key] ?? ''
  return value.startsWith('{{') ? '' : value
}

export function readPublicEnv(): PublicEnv {
  return {
    releaseAt:
      fromPage('releaseAt') || (import.meta.env.PUBLIC_RELEASE_AT ?? ''),
    appName: fromPage('appName') || (import.meta.env.PUBLIC_APP_NAME ?? ''),
    legalContact:
      fromPage('legalContact') || (import.meta.env.PUBLIC_LEGAL_CONTACT ?? ''),
  }
}
