export type PublicEnv = {
  releaseAt: string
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
  }
}
