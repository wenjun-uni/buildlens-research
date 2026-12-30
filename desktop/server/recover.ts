import { createHash } from 'node:crypto'
import { opportunityRequest } from '../src/opportunitySchema'
import { localPlan } from './localPlan'
import type { Reply } from './reviewOpportunity'

// Explicitly exclude account, quota, authorization, content policy, lock
// and local failures. A missing or unfamiliar status code fails closed.
const eligible = new Map([
  [
    502,
    new Set([
      'QWEN_ENVELOPE',
      'QWEN_TRUNCATED',
      'QWEN_FORMAT',
      'QWEN_FIELDS',
      'QWEN_STEPS',
      'QWEN_CITATION',
      'QWEN_UNSAFE',
    ]),
  ],
  [503, new Set(['QWEN_SERVICE', 'QWEN_NETWORK'])],
  [504, new Set(['QWEN_TIMEOUT'])],
  [429, new Set(['QWEN_LIMIT'])],
])

// The paid adapter shares a single reply object only for an identical
// requestId, owner, workspace and input. Cache by that private identity so
// expiry and revocation have exactly the same lifetime as the paid operation.
const attempts = new WeakMap<
  Reply,
  { digest: string; result: Promise<Reply> }
>()

export async function recover(request: unknown, reply: Reply): Promise<Reply> {
  if (!('error' in reply.body)) return reply
  const { error, code } = reply.body
  if (!code || !eligible.get(reply.status)?.has(code)) return reply
  const checked = opportunityRequest.safeParse(request)
  if (!checked.success) return reply
  const digest = createHash('sha256')
    .update(JSON.stringify(checked.data))
    .digest('hex')
  const prior = attempts.get(reply)
  if (prior) return prior.digest === digest ? prior.result : reply

  const result = localPlan(checked.data).then((local): Reply => {
    if (local.status === 200 && 'plan' in local.body) {
      return {
        status: 200,
        body: {
          ...local.body,
          warnings: local.body.warnings ?? [],
          recovery: { status: reply.status, code, error },
        },
      }
    }
    return {
      status: reply.status,
      body: {
        ...reply.body,
        error:
          error +
          ' 本机恢复也未成功。' +
          ('error' in local.body ? local.body.error : '请保留原草稿。'),
      },
    }
  })
  attempts.set(reply, { digest, result })
  return result
}
