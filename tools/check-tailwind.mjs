import { isMain, readRepoFile, repoFiles } from './check-comments.mjs'

const SCANNED = /\.(?:tsx|jsx|html|css)$/

const ARBITRARY = /(?:^|[\s"'`:])((?:[a-z0-9-]+:)*-?[a-z][a-z0-9]*-\[[^\]]+\])/g

const SPACING = [
  'min-w',
  'min-h',
  'max-w',
  'max-h',
  'space-x',
  'space-y',
  'px',
  'py',
  'pt',
  'pb',
  'pl',
  'pr',
  'mx',
  'my',
  'mt',
  'mb',
  'ml',
  'mr',
  'ms',
  'me',
  'gap',
  'inset',
  'top',
  'right',
  'bottom',
  'left',
  'size',
  'basis',
  'p',
  'm',
  'w',
  'h',
].join('|')

const FRACTION = new RegExp(
  `(?:^|[\\s"'\`:])((?:[a-z0-9-]+:)*-?(?:${SPACING})-(\\d+\\.\\d+))`,
  'g',
)

function isSelector(body) {
  return /^[&.>+~:@]/.test(body) || body.includes('=')
}

function lineOf(source, index) {
  return source.slice(0, index).split('\n').length
}

export function tailwindOffenses(file, source) {
  const found = []
  for (const match of source.matchAll(ARBITRARY)) {
    const token = match[1]
    const body = /\[[^\]]+\]/.exec(token)?.[0].slice(1, -1) ?? ''
    if (!isSelector(body))
      found.push({
        index: match.index + match[0].indexOf(token),
        token,
      })
  }
  for (const match of source.matchAll(FRACTION)) {
    const fraction = match[2].slice(match[2].indexOf('.') + 1)
    if (fraction !== '5')
      found.push({
        index: match.index + match[0].indexOf(match[1]),
        token: match[1],
      })
  }
  return found
    .sort((a, b) => a.index - b.index)
    .map(({ index, token }) => `${file}:${lineOf(source, index)}: ${token}`)
}

export function isScanned(file) {
  return SCANNED.test(file)
}

const FIX =
  'Найближчий токен стандартної шкали (py-2, text-sm, rounded-xl) або іменований токен в @theme (apps/web/src/styles/styles.css) — safe area, колір профілю, breakpoint. Arbitrary variants ([&.active], [&_input]) лишаються.'

if (isMain(import.meta.url)) {
  const found = repoFiles(isScanned).flatMap((file) =>
    tailwindOffenses(file, readRepoFile(file)),
  )
  if (found.length) {
    console.error(
      `Arbitrary value (tools/README.md):\n${found.join('\n')}\n${FIX}`,
    )
    process.exitCode = 1
  }
}
