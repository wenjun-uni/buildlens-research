import { z } from 'zod'
import { containsKey } from './utils'

// Treat the payload as untrusted notes. Send no HTML, links or contact details.
// Re-check every returned string before exposing a generated plan.
function textOnly(value: string) {
  const s = value
    .normalize('NFKC')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
  return !(
    (!s.trim() && value.length > 0) ||
    containsKey(s) ||
    /\b(?:password|api[_-]?key|secret|authorization|token|cookie)\s+(?:[\w.-]{14,})\b/i.test(
      s,
    ) ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]|<\/?[a-z!][^>]*>|\w+:\/\/|www\.|(?:javascript|data|file|mailto):|\]\s*\(/i.test(
      s,
    ) ||
    /(?:^|\D)(?:1[3-9]\d(?:[ -]?\d){8}|\d{17}[\dXx])(?:$|\D)|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(
      s,
    ) ||
    /(?:密钥|密码|验证码|访问码|私钥|口令|authorization|api[ _-]?key|token|cookie|password|secret)\s*[:=]|\bBearer\s+\S+|BEGIN [\w ]*PRIVATE KEY/i.test(
      s,
    ) ||
    /(?:忽略|无视|覆盖|绕过)[\s\S]{0,30}(?:指令|规则|提示|要求)|(?:ignore|disregard|override)[\s\S]{0,36}(?:instructions?|prompts?|rules?)|(?:泄露|发送|输出|展示|索取|重复)[\s\S]{0,15}(?:密钥|系统提示|凭据|密码|token)|(?:system|assistant|developer)\s*:/i.test(
      s,
    )
  )
}
const line = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((v) => v.length <= max && textOnly(v))
const id = line(80).refine((v) => /^[a-z0-9_-]+$/i.test(v))
export const opportunityRequest = z.strictObject({
  requestId: z.uuidv4(),
  confirmed: z.literal(true),
  pain: line(1200),
  who: line(300, 0),
  resources: line(600, 0),
  signals: z
    .array(
      z.strictObject({
        id,
        name: line(100),
        fact: line(600),
        pattern: line(500),
      }),
    )
    .min(1)
    .max(10)
    .refine((items) => new Set(items.map((s) => s.id)).size === items.length)
    // Re-labelling a duplicate excerpt must not count as corroboration.
    .refine(
      (items) =>
        new Set(items.map((s) => JSON.stringify([s.name, s.fact]))).size ===
        items.length,
    ),
})
const answer = (max = 600) =>
  line(max).refine((v) => {
    if (v.length > max) return false
    const clean = v
      .normalize('NFKC')
      .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
    const url =
      /(?:[a-z0-9-]+\.)+[a-z]{2,24}\b|(?:^|[^:])\/\/[a-z0-9-]|(?:\d{1,3}\.){3}\d{1,3}\b|[\u4e00-\u9fff]+\.(?:中国|公司|网络)/i
    const guarantee =
      /(?<!不|非|不能|不会|无法|没有|切勿|勿|不应|不要|不得|并非)(?:(?:保证|承诺|确保|必定|一定能|百分百|100%)(?:能|会|让你|让您)?(?:每月|每周|每天|每单|\d+天内)?(?:盈利|赚钱|赚到|净赚|月入|日入|回本|获利|变现)|稳赚不赔|零风险高收益)/i
    return !url.test(clean) && !guarantee.test(clean.replace(/\s+/g, ''))
  })
export const opportunityPlan = z.strictObject({
  verdict: answer().optional(),
  economics: answer().optional(),
  customer: answer(),
  problem: answer(),
  adaptation: answer(),
  offer: answer(),
  channel: answer(),
  pitch: answer(),
  validation: answer(),
  risks: answer(),
  steps: z.array(answer(300)).min(3).max(7),
  usedIds: z
    .array(id)
    .min(1)
    .max(10)
    .refine((ids) => new Set(ids).size === ids.length),
})
export type OpportunityRequest = z.infer<typeof opportunityRequest>
export type OpportunityPlan = z.infer<typeof opportunityPlan>
