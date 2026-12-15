import { Link } from '@tanstack/react-router'
import { useMessages } from '../lib/i18n/use-messages'
import { installationName, readPublicEnv } from '../lib/public-env'

export const SOURCE_REPO = 'https://github.com/1h8sn0w/meridian'

export function LegalFooter() {
  const t = useMessages().legal
  const appName = installationName(readPublicEnv().appName)
  const year = new Date().getFullYear()
  return (
    <footer className="mt-6 text-center text-xs leading-relaxed text-muted">
      <nav className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <Link to="/privacy" className="text-muted">
          {t.privacy}
        </Link>
        <span aria-hidden="true">·</span>
        <Link to="/terms" className="text-muted">
          {t.terms}
        </Link>
        <span aria-hidden="true">·</span>
        <Link to="/license" className="text-muted">
          {t.license}
        </Link>
        <span aria-hidden="true">·</span>
        <a
          href={SOURCE_REPO}
          className="text-muted"
          target="_blank"
          rel="noreferrer"
        >
          {t.github}
        </a>
      </nav>
      <p className="m-0 mt-2">{t.copyright(year, appName)}</p>
    </footer>
  )
}
