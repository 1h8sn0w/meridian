import { isMain, readRepoFile, repoFiles } from './check-comments.mjs'

const TRACKER_REF = /\bMER-\d+|linear\.app/

export function trackerRefLines(text) {
  return text
    .split('\n')
    .flatMap((line, index) => (TRACKER_REF.test(line) ? [index + 1] : []))
}

if (isMain(import.meta.url)) {
  const found = repoFiles(() => true).flatMap((file) =>
    trackerRefLines(readRepoFile(file)).map((line) => `${file}:${line}`),
  )
  if (found.length) {
    console.error(
      `Ідентифікатор задачі чи посилання на трекер у файлі (tools/README.md):\n${found.join('\n')}`,
    )
    process.exitCode = 1
  }
}
