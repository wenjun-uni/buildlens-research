import { z } from 'zod'
import { safeUrl } from './validate'
import type { DB } from './types'
import { containsKey } from './utils'
const short = (n: number) => z.string().trim().min(1).max(n)
const stamp = z.iso.datetime()
const unique = z.uuidv4()
export const reference = z.strictObject({
  id: short(80).regex(/^[a-z0-9_-]+$/i),
  name: short(100),
  source: short(130),
  url: short(2048).refine(safeUrl),
  fact: short(600),
  pattern: short(500),
  kind: z.enum([
    '精选',
    '项目索引',
    '创客课程',
    '个人摘录',
    '社区标题',
    '开源项目',
  ]),
})
export const note = z.strictObject({
  id: unique,
  created: stamp,
  pain: short(1200),
  who: z.string().max(300),
  resources: z.string().max(600),
})
const answer = short(2000)
const output = z.strictObject({
  verdict: answer.optional(),
  economics: answer.optional(),
  customer: answer,
  problem: answer,
  adaptation: answer,
  offer: answer,
  channel: answer,
  pitch: answer,
  validation: answer,
  risks: answer,
  steps: z.array(answer).min(3).max(7),
  usedIds: z.array(short(80)).min(1).max(10),
})
export const recordSchema = z
  .strictObject({
    id: unique,
    created: stamp,
    pain: short(1200),
    who: z.string().max(300),
    resources: z.string().max(600),
    method: z.enum(['manual', 'qwen', 'external']),
    refs: z.array(reference).min(1).max(10),
    plan: output,
    done: z.array(z.number().int().min(0).max(6)).max(7),
    result: z.string().max(3000),
    decision: z.enum(['待验证', '继续试做', '换个方向', '暂时搁置']),
  })
  .refine(
    (r) =>
      new Set(r.refs.map((t) => t.id)).size === r.refs.length &&
      r.plan.usedIds.every((id) => r.refs.some((ref) => ref.id === id)) &&
      new Set(r.done).size === r.done.length &&
      r.done.every((i) => i < r.plan.steps.length),
  )
export const clipSchema = z.strictObject({
  id: unique,
  created: stamp,
  ref: reference,
})
export type RefItem = z.infer<typeof reference>
export type Problem = z.infer<typeof note>
export type Inputs = Pick<Problem, 'pain' | 'who' | 'resources'>
export type Book = z.infer<typeof recordSchema>
export type Clip = z.infer<typeof clipSchema>
export type StudioProps = {
  db: DB
  update: (fn: (db: DB) => void) => void
  go: (path: string, edit?: string) => void
  notify: (msg: string) => void
}
export const unsafeText = (s: string) =>
  containsKey(s) ||
  /\b(?:(?:(?:openai_|dashscope_)?api[_-]?key|authorization|password|cookie|token)\s*[:=]|bearer\s+[\w.-]+)/i.test(
    s,
  )
