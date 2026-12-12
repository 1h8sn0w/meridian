import { Link } from '@tanstack/react-router'
import type { LegalPath } from '../lib/legal-path'
import { useMessages } from '../lib/i18n/use-messages'
import { installationName, readPublicEnv } from '../lib/public-env'
import { mitLicense, thirdPartyPackages } from '../legal/third-party'
import { LegalFooter } from './LegalFooter'
import { AuthShell } from './ui'

export function LegalScreen({ path }: { path: LegalPath }) {
  const t = useMessages().legal
  const env = readPublicEnv()
  const appName = installationName(env.appName)
  const contact = env.legalContact.trim()
  const contactLine = contact
    ? (path === '/terms' ? t.termsContact : t.privacyContact)(appName, contact)
    : (path === '/terms' ? t.termsNoContact : t.privacyNoContact)(appName)
  const title =
    path === '/privacy'
      ? t.privacyTitle
      : path === '/terms'
        ? t.termsTitle
        : t.licenseTitle

  return (
    <AuthShell title={title}>
      <p className="mb-4 mt-0">
        <Link to="/" className="text-sm text-muted">
          {t.back}
        </Link>
      </p>
      <article className="flex flex-col gap-3 text-sm leading-relaxed">
        {path === '/privacy' ? (
          <>
            <p className="m-0">{t.privacyIntro(appName)}</p>
            <p className="m-0">{t.privacyData}</p>
            <p className="m-0">{t.privacyWhere}</p>
            <p className="m-0">{t.privacyCookies}</p>
            <p className="m-0">{t.privacyKeep}</p>
            <p className="m-0">{t.privacyDelete}</p>
            <p className="m-0">{contactLine}</p>
          </>
        ) : null}
        {path === '/terms' ? (
          <>
            <p className="m-0">{t.termsIntro(appName)}</p>
            <p className="m-0">{t.termsAsIs}</p>
            <p className="m-0">{t.termsNotMedical}</p>
            <p className="m-0">{t.termsAccount}</p>
            <p className="m-0">{t.termsLiability}</p>
            <p className="m-0">{t.termsChanges}</p>
            <p className="m-0">{contactLine}</p>
          </>
        ) : null}
        {path === '/license' ? (
          <>
            <p className="m-0">{t.licenseIntro(appName)}</p>
            <h2 className="mb-0 mt-2 text-lg font-semibold">
              {t.licenseMitHeading}
            </h2>
            <pre className="m-0 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed">
              {mitLicense}
            </pre>
            <h2 className="mb-0 mt-2 text-lg font-semibold">
              {t.licenseThirdHeading}
            </h2>
            <ThirdPartyList unknown={t.licenseUnknown} />
          </>
        ) : null}
      </article>
      <LegalFooter />
    </AuthShell>
  )
}

function ThirdPartyList({ unknown }: { unknown: string }) {
  const groups = new Map<string, string[]>()
  for (const pkg of thirdPartyPackages) {
    const key = pkg.license || unknown
    const names = groups.get(key)
    if (names) names.push(pkg.name)
    else groups.set(key, [pkg.name])
  }
  return (
    <div className="flex flex-col gap-3">
      {[...groups].map(([license, names]) => (
        <section key={license}>
          <h3 className="mb-1 mt-0 text-sm font-semibold">{license}</h3>
          <ul className="m-0 list-none p-0 text-xs leading-relaxed text-muted">
            {names.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
