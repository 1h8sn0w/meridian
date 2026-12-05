import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readRepoFile, repoFiles } from './check-comments.mjs'
import { isScanned, tailwindOffenses } from './check-tailwind.mjs'

const at = (source) => tailwindOffenses('fixture.tsx', source)

test('MER-182: min-[360px], -ml-2.25 і pl-3.75 — довільні значення', () => {
  assert.deepEqual(
    at(
      [
        'className="inline-flex min-[360px]:hidden"',
        'className="hidden min-[360px]:inline-flex"',
        'className={`relative z-0 -ml-2.25 h-8 min-w-8 pl-3.75 pr-1`}',
        'className="py-[7px] text-[13px] rounded-[10px] py-1.75"',
      ].join('\n'),
    ),
    [
      'fixture.tsx:1: min-[360px]',
      'fixture.tsx:2: min-[360px]',
      'fixture.tsx:3: -ml-2.25',
      'fixture.tsx:3: pl-3.75',
      'fixture.tsx:4: py-[7px]',
      'fixture.tsx:4: text-[13px]',
      'fixture.tsx:4: rounded-[10px]',
      'fixture.tsx:4: py-1.75',
    ],
  )
})

test('селектори, шкала .5 і код поза класами проходять', () => {
  assert.deepEqual(
    at(
      [
        'className="flex gap-2 [&>*]:flex-1"',
        'className="[&::-webkit-search-cancel-button]:hidden"',
        'className="[&::-webkit-details-marker]:hidden"',
        'className="header-md:hidden -ml-2.5 px-3.5 py-2.5 scale-97"',
        ":root[data-phase='dawn'] {}",
        'dialog[open]',
        'const [busy, setBusy] = useState(false)',
        'items[0]',
        'mealType[slot]',
      ].join('\n'),
    ),
    [],
  )
})

test('поточне дерево без довільних значень Tailwind', () => {
  const found = repoFiles(isScanned).flatMap((file) =>
    tailwindOffenses(file, readRepoFile(file)),
  )
  assert.deepEqual(found, [])
})
