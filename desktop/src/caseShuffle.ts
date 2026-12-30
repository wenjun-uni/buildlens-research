/** Store only the seed and two positions. Replaying a round needs 4 bytes per case. */
export type DeckPosition = { seed: number; at: number; last: number }
export type Move = 'back' | 'ahead' | 'fresh' | 'latest'

export function deckHash(id: string, seed = 2166136261) {
  let h = seed
  for (let i = 0; i < id.length; i++)
    h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return h >>> 0
}

export function casePool<T extends { id: string; kind: string }>(rows: T[]) {
  const unique = new Map<string, T>()
  for (const row of rows)
    if (row.kind === 'case' && row.id && !unique.has(row.id))
      unique.set(row.id, row)
  // A different sort order in the source file must not disrupt a saved round.
  const items = [...unique.values()].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  )
  let h = 2166136261
  for (const row of items) h = deckHash(row.id, Math.imul(h, 16777619))
  return { items, key: 'bl-deck-v1-' + items.length + '-' + h.toString(36) }
}

export function restoreDeck(raw: string | null): DeckPosition | undefined {
  if (!raw) return
  try {
    const { seed, at, last } = JSON.parse(raw)
    if (
      [seed, at, last].every((x) => Number.isSafeInteger(x) && x >= 0) &&
      seed <= 0xffffffff &&
      at <= last &&
      last < Number.MAX_SAFE_INTEGER
    )
      return { seed, at, last }
  } catch {
    /* Corrupt records do not prevent starting a new deck. */
  }
}

export function moveDeck(position: DeckPosition, move: Move): DeckPosition {
  const { at, last, seed } = position
  const next =
    move === 'back'
      ? Math.max(0, at - 1)
      : move === 'latest'
        ? last
        : move === 'fresh'
          ? last + 1
          : at + 1
  return { seed, at: next, last: Math.max(next, last) }
}

/** Seeded Fisher–Yates (Mulberry32), generated only on changing rounds. */
export function roundOrder(n: number, seed: number, round: number) {
  const order = new Uint32Array(n)
  for (let i = 0; i < n; i++) order[i] = i
  let state = seed ^ Math.imul(round, 0x9e3779b1)
  for (let i = n - 1; i > 0; i--) {
    state = (state + 0x6d2b79f5) | 0
    let x = Math.imul(state ^ (state >>> 15), state | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    const j = Math.floor((((x ^ (x >>> 14)) >>> 0) / 4294967296) * (i + 1))
    const a = order[i]
    order[i] = order[j]
    order[j] = a
  }
  return order
}

/** Distribute remainders over the final groups so a new round never leaks into a partial page. */
export function groupInfo(n: number, at: number) {
  const groups = n === 5 ? 2 : Math.max(1, Math.floor(n / 3))
  const index = at % groups,
    round = Math.floor(at / groups)
  const extra = Math.max(0, n - 3 * groups)
  const start = 3 * index + Math.max(0, index - (groups - extra))
  const end = Math.min(n, start + (index >= groups - extra ? 4 : 3))
  return { start, end, round, index, groups }
}
