import { isMain, readRepoFile, repoFiles } from './check-comments.mjs'

export const TRACKER_REF = /\bMER-\d+|linear\.app/

const BINARY = /\.(png|jpe?g|gif|webp|bmp|avif|ico|woff2?|ttf|pdf)$/

export function trackerRefLines(text) {
  return text
    .split('\n')
    .flatMap((line, index) => (TRACKER_REF.test(line) ? [index + 1] : []))
}

if (isMain(import.meta.url)) {
  const found = repoFiles((file) => !BINARY.test(file)).flatMap((file) =>
    trackerRefLines(readRepoFile(file)).map((line) => `${file}:${line}`),
  )
  if (found.length) {
    console.error(
      `Ідентифікатор задачі чи посилання на трекер у файлі (tools/README.md):\n${found.join('\n')}`,
    )
    process.exitCode = 1
  }
}
