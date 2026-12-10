import assert from 'node:assert/strict'
import { test } from 'node:test'
import { illegalImages, isAllowedImage } from './check-images.mjs'

const ALLOWED = [
  'apps/web/public/icons/icon-192.png',
  'apps/web/public/icons/icon-512.png',
  'apps/web/public/icons/icon-maskable-512.png',
  'apps/web/public/icons/apple-touch-icon.png',
  'apps/web/public/og-image.png',
  'apps/web/public/demo-photos/shakshuka.jpg',
  'docs/screens/today.webp',
  'docs/screens/family.webp',
]

test('іконки, картка прев’ю, фото демо-набору й продуктові webp лишаються', () => {
  for (const file of ALLOWED) assert.equal(isAllowedImage(file), true, file)
  assert.deepEqual(illegalImages(ALLOWED), [])
})

test('знімки доказу, що вже залітали в історію, валять перевірку', () => {
  assert.deepEqual(
    illegalImages([
      'docs/mer-222/today.png',
      'docs/mer-222/before-auth-uk.png',
      '.h5-screenshots/h5-before-empty-family.png',
      '.h5-screenshots/h5-after-error-retry.png',
      'pr/MER-221/before-light-360-top.png',
      'pr/MER-182/avatars/v5/G-layout.png',
      'docs/screens/today.png',
      'apps/web/public/icons/today-proof.png',
      'apps/web/public/demo-photos/today.png',
      'apps/web/public/demo-photos/Proof.JPG',
      'apps/web/public/demo-photos/nested/a.jpg',
    ]),
    [
      'docs/mer-222/today.png',
      'docs/mer-222/before-auth-uk.png',
      '.h5-screenshots/h5-before-empty-family.png',
      '.h5-screenshots/h5-after-error-retry.png',
      'pr/MER-221/before-light-360-top.png',
      'pr/MER-182/avatars/v5/G-layout.png',
      'docs/screens/today.png',
      'apps/web/public/icons/today-proof.png',
      'apps/web/public/demo-photos/today.png',
      'apps/web/public/demo-photos/Proof.JPG',
      'apps/web/public/demo-photos/nested/a.jpg',
    ],
  )
})

test('шрифти й не-растри перевірка не чіпає', () => {
  assert.deepEqual(
    illegalImages([
      'apps/web/public/fonts/FixelText-Regular.woff2',
      'apps/web/src/components/TodayScreen.tsx',
      'README.md',
    ]),
    [],
  )
})
