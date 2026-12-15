const SCALE = 8

export function inkBox(rgba: ArrayLike<number>, width: number) {
  let left = width
  let right = -1
  let top = -1
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] < 128) continue
    const pixel = (i - 3) / 4
    const x = pixel % width
    if (top < 0) top = Math.floor(pixel / width)
    if (x < left) left = x
    if (x > right) right = x
  }
  return right < 0 ? null : { left, right: right + 1, top }
}

export function capReference(text: string): string {
  if (/\p{Script=Cyrillic}/u.test(text)) return 'Н'
  if (/\p{Script=Latin}/u.test(text)) return 'H'
  return Array.from(text.normalize('NFD'))[0] ?? 'H'
}

const fontOf = (style: CSSStyleDeclaration) =>
  `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`

function measure(font: string, size: number, text: string) {
  const context = document
    .createElement('canvas')
    .getContext('2d', { willReadFrequently: true })
  if (!context) return null
  context.font = font
  const advance = context.measureText(text).width
  const { canvas } = context
  canvas.width = Math.ceil((advance + 2 * size) * SCALE)
  const baseline = 1.5 * size * SCALE
  canvas.height = Math.ceil(baseline)
  context.setTransform(SCALE, 0, 0, SCALE, 0, 0)
  context.font = font
  const ink = (sample: string, fromRow: number) => {
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.fillText(sample, size, 1.5 * size)
    const rows = canvas.height - fromRow
    const { data } = context.getImageData(0, fromRow, canvas.width, rows)
    return inkBox(data, canvas.width)
  }
  const cap = ink(capReference(text), 0)
  const capHeight = cap ? (baseline - cap.top) / SCALE : 0
  if (!cap || capHeight < size / 3 || capHeight > size) return null
  const glyphs = ink(text, cap.top)
  if (!glyphs) return null
  const center = (size + advance / 2) * SCALE
  return {
    left: (center - (glyphs.left + glyphs.right) / 2) / SCALE / size,
    cap: capHeight / size,
  }
}

const measured = new Map<string, ReturnType<typeof measure>>()

function place(letter: HTMLElement) {
  letter.style.left = ''
  letter.parentElement?.style.removeProperty('--ink-cap')
  const text = letter.textContent
  const style = getComputedStyle(letter)
  const size = parseFloat(style.fontSize)
  if (!text || !size) return
  const font = fontOf(style)
  const loaded = [...document.fonts].filter((f) => f.status === 'loaded')
  const key = `${font}|${loaded.length}|${text}`
  if (!measured.has(key)) measured.set(key, measure(font, size, text))
  const placement = measured.get(key)
  if (!placement) return
  letter.style.left = `${placement.left}em`
  letter.parentElement?.style.setProperty('--ink-cap', `${placement.cap}em`)
}

export function centerInk(letter: HTMLElement) {
  const update = () => place(letter)
  update()
  document.fonts
    .load(fontOf(getComputedStyle(letter)), letter.textContent)
    .then(update, update)
}
