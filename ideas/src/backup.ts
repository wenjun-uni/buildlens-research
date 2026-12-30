import { note, recordSchema, clipSchema } from './ideasModel'
import { z } from 'zod'
import { seedId, seeds } from './model'
import type { DB, Version } from './types'
import { containsKey, redact, uid } from './utils'
import { safeUrl, validateCase } from './validate'

const MAX_BYTES = 24 * 1024 * 1024
const base = new Map(seeds.map((c) => [seedId(c), c]))
const uuid = z.uuidv4()
const target = z.union([uuid, z.string().refine((id) => base.has(id))])
const role = z.enum(['nocode', 'developer', 'founder'])
const iso = z.iso.datetime()
const nonempty = (length: number) =>
  z
    .string()
    .max(length)
    .refine((s) => !!s.trim())
const evidence = z.strictObject({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,96}$/),
  sourceKind: z.enum(['user', 'web', 'link']),
  sourceTitle: nonempty(600),
  locator: nonempty(1200),
  url: z.string().refine(safeUrl).optional(),
  note: z.string().max(60000),
  accessedAt: z.union([iso, z.iso.date()]),
})
const backup = z.strictObject({
  pains: z.array(note).optional(),
  books: z.array(recordSchema).optional(),
  clips: z.array(clipSchema).optional(),
  schemaVersion: z.literal(1),
  role,
  researches: z.array(
    z.strictObject({
      id: uuid,
      origin: z.enum(['local', 'external', 'online']),
      createdAt: iso,
      question: nonempty(500),
      currentVersionId: uuid,
    }),
  ),
  versions: z.array(
    z.strictObject({
      id: uuid,
      researchId: uuid,
      createdAt: iso,
      status: z.enum(['partial', 'draft']),
      case: z.unknown().optional(),
      evidence: z.array(evidence).max(64),
      gaps: z.array(nonempty(6000)).max(30),
      parentId: target.optional(),
    }),
  ),
  attempts: z.array(
    z.strictObject({
      id: uuid,
      versionId: target,
      role,
      artifact: z.string().max(60000),
      observation: z.string().max(60000),
      decision: z.enum(['继续', '改方向', '放弃', '等反馈']),
      updatedAt: iso,
    }),
  ),
  bookmarks: z.array(z.strictObject({ targetId: target, createdAt: iso })),
  corrections: z.array(
    z.strictObject({
      id: uuid,
      versionId: target,
      sourceId: z.string().regex(/^[A-L]$/),
      reason: z.enum(['原文失效', '数字有误', '已有新版本']),
      createdAt: iso,
    }),
  ),
})

function fail(path: string, message: string): never {
  throw new Error('备份 ' + path + ' ' + message)
}
function parse(input: unknown): DB {
  const result = backup.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    fail(
      issue.path.join('.') || '$',
      issue.code === 'unrecognized_keys'
        ? '含本版不支持的字段'
        : '缺失或格式不符合 V1 规范',
    )
  }
  const db = result.data as DB
  for (const group of [db.pains, db.books, db.clips]) {
    if (group && new Set(group.map((row) => row.id)).size !== group.length)
      fail('方案或痛点', '编号重复')
  }
  const researches = new Map(db.researches.map((r) => [r.id, r]))
  const versions = new Map(db.versions.map((v) => [v.id, v]))
  for (const name of [
    'researches',
    'versions',
    'attempts',
    'corrections',
  ] as const) {
    const ids = new Set<string>()
    db[name].forEach((row, i) => {
      if (ids.has(row.id)) fail(name + '.' + i + '.id', '编号重复')
      ids.add(row.id)
    })
  }
  db.researches.forEach((r, i) => {
    if (versions.get(r.currentVersionId)?.researchId !== r.id)
      fail('researches.' + i + '.currentVersionId', '找不到本研究的当前版本')
  })
  const checked = new Set<string>()
  db.versions.forEach((v, i) => {
    const path = 'versions.' + i
    if (!researches.has(v.researchId)) fail(path + '.researchId', '研究不存在')
    // Iterative traversal keeps very long histories off the call stack.
    const chain = new Set<string>()
    let node = v
    while (!checked.has(node.id)) {
      if (chain.has(node.id)) fail(path + '.parentId', '版本历史不能循环引用')
      chain.add(node.id)
      if (!node.parentId || base.has(node.parentId)) break
      const parent = versions.get(node.parentId)
      if (!parent || parent.researchId !== v.researchId)
        fail(path + '.parentId', '上一版不存在或属于其他研究')
      node = parent
    }
    chain.forEach((id) => checked.add(id))
    const web: string[] = []
    const ids = new Set<string>()
    v.evidence.forEach((e, j) => {
      const p = path + '.evidence.' + j
      if (ids.has(e.id)) fail(p + '.id', '同一版本的证据编号重复')
      ids.add(e.id)
      if (e.sourceKind === 'user') {
        if (e.url || !e.note.trim())
          fail(p, '本地材料须有文字内容且不能伪装成公开链接')
      } else {
        if (!e.url) fail(p + '.url', '缺少公开地址')
        if (e.sourceKind === 'web') web.push(e.url)
      }
    })
    if (v.status === 'partial') {
      if (v.case !== undefined || !v.gaps.length)
        fail(path, '线索应保留缺口，不能携带完整报告')
    } else {
      try {
        const c = validateCase(v.case, web)
        c.sources.forEach((source, index) => {
          if (
            !v.evidence.some(
              (e) =>
                e.sourceKind === 'web' &&
                e.id === source.id &&
                e.url === source.url,
            )
          )
            throw new Error('sources.' + index + ' 编号和登记的来源不一致')
        })
      } catch (err) {
        fail(path + '.case', err instanceof Error ? err.message : '案例无效')
      }
    }
  })
  const caseAt = (id: string) => base.get(id) ?? versions.get(id)?.case
  db.attempts.forEach((a, i) => {
    if (!caseAt(a.versionId))
      fail('attempts.' + i + '.versionId', '实验需要对应的报告')
    if (!a.artifact.trim() && !a.observation.trim())
      fail('attempts.' + i, '产物和记录不能同时留空')
  })
  const marked = new Set<string>()
  db.bookmarks.forEach((b, i) => {
    if (
      marked.has(b.targetId) ||
      (!base.has(b.targetId) && !versions.has(b.targetId))
    )
      fail('bookmarks.' + i + '.targetId', '收藏重复或目标不存在')
    marked.add(b.targetId)
  })
  db.corrections.forEach((c, i) => {
    if (!caseAt(c.versionId)?.sources.some((s) => s.id === c.sourceId))
      fail('corrections.' + i + '.sourceId', '没有对应的版本和来源')
  })
  return db
}

// Strip private query strings and recognizable credential headers in free
// text. Public evidence retains its registered, validated source URL.
function clean(db: DB): DB {
  return JSON.parse(
    JSON.stringify(db, function (key, value) {
      if (typeof value !== 'string') return value
      if (key === 'url' && this.sourceKind !== 'link' && safeUrl(value))
        return value
      return redact(value)
    }),
  )
}
function limit(text: string) {
  if (new TextEncoder().encode(text).length > MAX_BYTES)
    fail('文件', '大于 24 MB')
}

// Synchronization is lossless. Reuse V1 structural and public URL checks,
// but reject credential-like input instead of redacting the user's data.
export function validateLibrary(input: unknown): DB {
  const db = parse(input)
  const credentials =
    /\b(?:(?:(?:openai_|dashscope_)?api[_-]?key|authorization|password|cookie|token)\s*[:=]|bearer\s+[\w.-]+)/i
  limit(
    JSON.stringify(db, (_, value) => {
      if (
        typeof value === 'string' &&
        (containsKey(value) || credentials.test(value))
      )
        fail('内容', '含疑似凭据，请移除后再同步。')
      return value
    }),
  )
  return db
}

export function exportBackup(db: DB): string {
  const text = JSON.stringify(parse(clean(db)), null, 2)
  limit(text)
  return text
}

// Compare validated data, never arbitrary objects from the file. Object key
// order is insignificant. Arrays (including version order) keep their order.
function signature(value: unknown) {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  )
}
function histories(db: DB) {
  const groups = new Map<string, Version[]>()
  for (const v of db.versions) {
    const list = groups.get(v.researchId) ?? []
    list.push(v)
    groups.set(v.researchId, list)
  }
  return db.researches.map((r) => {
    const list = groups.get(r.id)!
    // A conflict copy has new UUIDs. Compare the entire history including
    // the position of parents to recognize the copy on a later import.
    const positions = new Map(list.map((v, i) => [v.id, i]))
    const key = signature({
      ...r,
      id: undefined,
      currentVersionId: positions.get(r.currentVersionId),
      versions: list.map((v) => ({
        ...v,
        id: undefined,
        researchId: undefined,
        parentId: v.parentId
          ? (positions.get(v.parentId) ?? v.parentId)
          : undefined,
      })),
    })
    return { r, list, key }
  })
}

export function previewBackup(db: DB, text: string) {
  limit(text)
  let input: unknown
  try {
    input = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    fail('文件', 'JSON 无效，请选择完整的 V1 备份')
  }
  const incoming = parse(clean(parse(input)))
  const local = clean(db)
  const merged = structuredClone(db)
  let added = 0,
    duplicates = 0,
    conflicts = 0
  if (
    !db.researches.length &&
    !db.attempts.length &&
    !db.bookmarks.length &&
    !db.corrections.length
  )
    merged.role = incoming.role

  const groups = histories(local)
  const byId = new Map(groups.map((h) => [h.r.id, h]))
  const byKey = new Map(groups.map((h) => [h.key, h]))
  const versionIds = new Set(local.versions.map((v) => v.id))
  const remap = new Map<string, string>()
  const redirect = (id: string) => remap.get(id) ?? id
  for (const { r, list, key } of histories(incoming)) {
    const existing = byId.get(r.id)
    const clash = !!existing || list.some((v) => versionIds.has(v.id))
    const duplicate =
      existing?.key === key ? existing : clash ? byKey.get(key) : undefined
    if (duplicate) {
      duplicates++
      list.forEach((v, i) => remap.set(v.id, duplicate.list[i].id))
      continue
    }
    const researchId = clash ? uid() : r.id
    if (clash) {
      conflicts++
      list.forEach((v) => remap.set(v.id, uid()))
    } else added++
    merged.researches.push({
      ...r,
      id: researchId,
      currentVersionId: redirect(r.currentVersionId),
    })
    for (const v of list) {
      const next = { ...v, researchId, id: redirect(v.id) }
      if (v.parentId) next.parentId = redirect(v.parentId)
      merged.versions.push(next)
    }
  }
  function attach<T extends { id: string; versionId: string }>(
    old: T[],
    rows: T[],
    dest: T[],
  ) {
    const ids = new Set(old.map((row) => row.id))
    const content = (row: T) => signature({ ...row, id: undefined })
    const seen = new Set(old.map(content))
    for (const row of rows) {
      const next = { ...row, versionId: redirect(row.versionId) }
      if (ids.has(next.id)) {
        if (seen.has(content(next))) {
          duplicates++
          continue
        }
        conflicts++
        next.id = uid()
      } else added++
      dest.push(next)
    }
  }
  attach(local.attempts, incoming.attempts, merged.attempts)
  attach(local.corrections, incoming.corrections, merged.corrections)
  const bookmarks = new Set(local.bookmarks.map((b) => b.targetId))
  for (const b of incoming.bookmarks) {
    const targetId = redirect(b.targetId)
    if (bookmarks.has(targetId)) {
      duplicates++
      continue
    }
    merged.bookmarks.push({ ...b, targetId })
    added++
  }
  function mergeNew<T extends { id: string }>(
    old: T[],
    incomingRows: T[],
    dest: T[],
  ) {
    const index = new Set(old.map((row) => row.id))
    const saved = new Set(
      old.map((row) => signature({ ...row, id: undefined })),
    )
    for (const row of incomingRows) {
      const match = signature({ ...row, id: undefined })
      if (saved.has(match)) {
        duplicates++
        continue
      }
      const id = index.has(row.id) ? uid() : row.id
      if (id === row.id) added++
      else conflicts++
      dest.push({ ...row, id })
      index.add(id)
      saved.add(match)
    }
  }
  if (incoming.pains?.length)
    mergeNew(local.pains || [], incoming.pains, (merged.pains ??= []))
  if (incoming.books?.length)
    mergeNew(local.books || [], incoming.books, (merged.books ??= []))
  if (incoming.clips?.length)
    mergeNew(local.clips || [], incoming.clips, (merged.clips ??= []))
  return { merged: parse(merged), added, duplicates, conflicts }
}
