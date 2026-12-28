import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { buildVersion } from '../lib/build-version'
import { RichText } from '../lib/i18n/rich-text'
import { useMessages } from '../lib/i18n/use-messages'
import { installationName, readPublicEnv } from '../lib/public-env'

const SOURCE_REPO = 'https://github.com/1h8sn0w/meridian'

export function LegalFooter() {
  const t = useMessages().legal
  const appName = installationName(readPublicEnv().appName)
  const year = new Date().getFullYear()
  const [buildShown, setBuildShown] = useState(false)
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
      <p className="m-0 mt-2">
        <RichText
          text={t.copyright(year)}
          parts={{
            appName: (
              <button
                type="button"
                className="cursor-pointer border-0 bg-transparent p-0 text-inherit"
                aria-label={t.buildToggle(appName)}
                aria-expanded={buildShown}
                onClick={() => setBuildShown(!buildShown)}
              >
                {appName}
              </button>
            ),
          }}
        />
      </p>
      {buildShown ? (
        <p className="m-0 mt-1 select-all font-mono">
          {buildVersion(
            import.meta.env.BUILD_COMMIT,
            import.meta.env.BUILD_VERSION,
          )}
        </p>
      ) : null}
    </footer>
  )
}
