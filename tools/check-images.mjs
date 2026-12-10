import { isMain, repoFiles } from './check-comments.mjs'

const RASTER = /\.(?:png|jpe?g|gif|webp|bmp|avif)$/i

const ALLOWED = [
  /^apps\/web\/public\/icons\/(?:apple-touch-icon|icon(?:-maskable)?-\d+)\.png$/,
  /^apps\/web\/public\/og-image\.png$/,
  /^apps\/web\/public\/demo-photos\/[a-z0-9-]+\.jpg$/,
  /^docs\/screens\/[a-z0-9-]+\.webp$/,
]

export function isAllowedImage(file) {
  return ALLOWED.some((pattern) => pattern.test(file))
}

export function illegalImages(files) {
  return files.filter((file) => RASTER.test(file) && !isAllowedImage(file))
}

const FIX =
  'Продуктові знімки — docs/screens/*.webp, фото демо-набору — apps/web/public/demo-photos/*.jpg, іконки — apps/web/public/icons/, прев’ю посилання — apps/web/public/og-image.png. Кадри для PR — гілка openclaw-assets або тіло PR, не дерево репозиторію.'

if (isMain(import.meta.url)) {
  const found = illegalImages(repoFiles((file) => RASTER.test(file)))
  if (found.length) {
    console.error(
      `Растр поза дозволеними шляхами (tools/README.md):\n${found.join('\n')}\n${FIX}`,
    )
    process.exitCode = 1
  }
}
