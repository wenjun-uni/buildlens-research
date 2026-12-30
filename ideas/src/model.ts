import seedData from '../data/cases.json'
import { validateSeeds } from './validate'
import type { DB, Case } from './types'
const order = ['hackertube', 'genaipi', 'fly-pieter']
export const seeds = validateSeeds(seedData).sort(
  (a, b) =>
    (order.indexOf(a.slug) + 1 || 99) - (order.indexOf(b.slug) + 1 || 99),
)
export const seedId = (c: Case) => 'seed/' + c.slug + '/1'
export const caseOf = (db: DB, id: string) =>
  seeds.find((c) => seedId(c) === id) ??
  db.versions.find((v) => v.id === id)?.case
export const pathOf = (id: string) =>
  id.startsWith('seed/') ? '/case/' + id.split('/')[1] : '/report/' + id
export function toggle(db: DB, id: string) {
  if (db.bookmarks.some((x) => x.targetId === id))
    db.bookmarks = db.bookmarks.filter((x) => x.targetId !== id)
  else db.bookmarks.push({ targetId: id, createdAt: new Date().toISOString() })
}
