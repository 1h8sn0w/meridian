export const STACK_NARROW = 2
export const STACK_WIDE = 3
export const SEARCH_FROM = 7

type Named = { id: string; name: string }

export function activeFirst<TProfile extends Named>(
  profiles: ReadonlyArray<TProfile>,
  activeId: string,
): Array<TProfile> {
  return [
    ...profiles.filter((p) => p.id === activeId),
    ...profiles.filter((p) => p.id !== activeId),
  ]
}

export function hiddenCount(total: number, shown: number): number {
  return Math.max(0, total - shown)
}

export function findProfiles<TProfile extends Named>(
  profiles: ReadonlyArray<TProfile>,
  query: string,
): Array<TProfile> {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return [...profiles]
  return profiles.filter((p) => p.name.toLocaleLowerCase().includes(needle))
}

const firstLetter = (word: string) =>
  (Array.from(word)[0] ?? '').toLocaleUpperCase()

function shortInitial(name: string): string {
  return firstLetter(name.trim()) || '?'
}

function longInitials(name: string): string {
  const [first = '', second] = name.trim().split(/\s+/)
  return second
    ? firstLetter(first) + firstLetter(second)
    : firstLetter(first) + (Array.from(first)[1] ?? '')
}

export function profileInitials(
  profiles: ReadonlyArray<Pick<Named, 'name'>>,
): (profile: Pick<Named, 'name'>) => string {
  const counts = new Map<string, number>()
  for (const { name } of profiles) {
    const short = shortInitial(name)
    counts.set(short, (counts.get(short) ?? 0) + 1)
  }
  return ({ name }) => {
    const short = shortInitial(name)
    return (counts.get(short) ?? 0) > 1 ? longInitials(name) || short : short
  }
}
