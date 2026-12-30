import type { Problem, Book, Clip } from './ideasModel'
export type Role = 'nocode' | 'developer' | 'founder'
export type Claim = {
  text: string
  kind: 'observed' | 'author' | 'reported' | 'analysis' | 'unknown'
  refs: string[]
}
export type Source = { id: string; name: string; url: string; at: string }
export type Case = {
  schemaVersion: 1
  slug: string
  name: string
  by: string
  category: string
  checkedAt: string
  question: string
  verdict: Claim
  constraint: string
  sources: Source[]
  sections: Record<string, Claim>
  metric: null | {
    kind: string
    amount: number
    currency: string
    period: string
    attribution: string
    refs: string[]
    limit: string
  }
  experiments: Record<
    Role,
    {
      minutes: number
      action: string
      deliverable: string
      signal: string
      ifNot: string
    }
  >
}
export type Evidence = {
  id: string
  sourceKind: 'user' | 'web' | 'link'
  sourceTitle: string
  locator: string
  url?: string
  note: string
  accessedAt: string
}
export type Version = {
  id: string
  researchId: string
  createdAt: string
  status: 'partial' | 'draft'
  case?: Case
  evidence: Evidence[]
  gaps: string[]
  parentId?: string
}
export type Research = {
  id: string
  origin: 'local' | 'external' | 'online'
  createdAt: string
  question: string
  currentVersionId: string
}
export type Attempt = {
  id: string
  versionId: string
  role: Role
  artifact: string
  observation: string
  decision: '继续' | '改方向' | '放弃' | '等反馈'
  updatedAt: string
}
export type DB = {
  pains?: Problem[]
  books?: Book[]
  clips?: Clip[]
  schemaVersion: 1
  role: Role
  researches: Research[]
  versions: Version[]
  attempts: Attempt[]
  bookmarks: { targetId: string; createdAt: string }[]
  corrections: {
    id: string
    versionId: string
    sourceId: string
    reason: string
    createdAt: string
  }[]
}
export type Update = (fn: (db: DB) => void) => void
