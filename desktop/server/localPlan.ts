// Runs only a local, already installed model. Direct loopback HTTP, no proxy,
// no remote fallback, no model installation, no redirects or second inference.
import http from 'node:http'
import {
  opportunityRequest,
  type OpportunityPlan,
} from '../src/opportunitySchema'
import { opportunityMessages, reviewLocalOpportunity } from './opportunity'
import { fail, type Notes, type Reply } from './reviewOpportunity'

const model = 'qwen3:4b'
const deadline = 100000
const busy = () => fail(429, '本机正在分析上一份资料，请稍候。', 'LOCAL_BUSY')
const offline = () =>
  fail(
    503,
    '本机 Ollama 未响应。请先启动 Ollama，或保留本机草案。',
    'LOCAL_OFFLINE',
  )
const missing = () =>
  fail(
    503,
    '本机缺少 qwen3:4b 或模型不可用。没有下载模型或调用云端。',
    'LOCAL_MODEL',
  )
const rejected = () =>
  fail(
    502,
    '本机模型未返回完整的纯文本方案，请检查模型版本或减少参考资料。',
    'LOCAL_RESPONSE',
  )
const expired = () =>
  fail(
    504,
    '本机分析超过等待时间，已停止等待。可先使用原草案。',
    'LOCAL_TIMEOUT',
  )

function planSchema(notes: Notes) {
  const text = { type: 'string', minLength: 1, maxLength: 360 }
  const sources = notes.signals.map((_, i) => 'S' + (i + 1))
  const properties: Record<keyof OpportunityPlan, unknown> = {
    verdict: text,
    customer: text,
    problem: text,
    adaptation: text,
    offer: text,
    economics: text,
    channel: text,
    pitch: text,
    validation: text,
    risks: text,
    steps: {
      type: 'array',
      minItems: 3,
      maxItems: 5,
      items: { type: 'string', minLength: 1, maxLength: 180 },
    },
    usedIds: {
      type: 'array',
      minItems: 1,
      maxItems: sources.length,
      uniqueItems: true,
      items: { type: 'string', enum: sources },
    },
  }
  return {
    type: 'object',
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  }
}

function decode(notes: Notes, body: Buffer): Reply {
  let data
  try {
    data = JSON.parse(body.toString('utf8'))
  } catch {
    return rejected()
  }
  if (
    data?.done !== true ||
    data?.model !== model ||
    data?.message?.role !== 'assistant' ||
    (data.done_reason && data.done_reason !== 'stop') ||
    typeof data.message.content !== 'string' ||
    data.error ||
    data.message.tool_calls?.length ||
    data.message.thinking ||
    data.message.function_call
  )
    return rejected()
  const reply = reviewLocalOpportunity(notes, data.message.content)
  if ('plan' in reply.body) {
    reply.body.model = model
    const { prompt_eval_count: inputTokens, eval_count: outputTokens } = data
    if (
      Number.isSafeInteger(inputTokens) &&
      inputTokens >= 0 &&
      Number.isSafeInteger(outputTokens) &&
      outputTokens >= 0
    )
      reply.body.usage = { inputTokens, outputTokens }
  }
  return reply
}

function infer(notes: Notes) {
  const messages = opportunityMessages(notes)
  const chars = messages[0].content.length + messages[1].content.length
  const payload = Buffer.from(
    JSON.stringify({
      model,
      stream: false,
      think: false,
      format: planSchema(notes),
      messages,
      options: {
        temperature: 0.15,
        num_predict: 1800,
        num_ctx: chars <= 4000 ? 8192 : chars <= 9500 ? 16384 : 24576,
      },
    }),
  )
  return new Promise<Reply>((resolve) => {
    let settled = false
    let timer: NodeJS.Timeout | undefined
    const finish = (result: Reply) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(result)
    }
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: 11434,
        path: '/api/chat',
        agent: false,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': payload.length,
        },
      },
      (res) => {
        if (res.statusCode !== 200) {
          finish(res.statusCode === 404 ? missing() : rejected())
          res.destroy()
          return
        }
        let bytes = 0
        const chunks: Buffer[] = []
        res.on('aborted', () => finish(offline()))
        res.on('error', () => finish(offline()))
        res.on('data', (data: Buffer) => {
          if (settled) return
          bytes += data.length
          if (bytes > 100000) {
            finish(rejected())
            res.destroy()
            return
          }
          chunks.push(data)
        })
        res.on('end', () => {
          if (settled) return
          try {
            finish(decode(notes, Buffer.concat(chunks)))
          } catch {
            finish(rejected())
          }
        })
      },
    )
    req.on('error', () => finish(offline()))
    timer = setTimeout(() => {
      finish(expired())
      req.destroy()
    }, deadline)
    try {
      req.end(payload)
    } catch {
      finish(offline())
      req.destroy()
    }
  })
}

let active = false
export async function localPlan(request: unknown): Promise<Reply> {
  const checked = opportunityRequest.safeParse(request)
  if (!checked.success)
    return fail(
      422,
      '本机分析需要确认问题与 1 至 10 条资料，请先去除敏感内容。',
      'LOCAL_INPUT',
    )
  if (active) return busy()
  active = true
  try {
    const { pain, who, resources, signals } = checked.data
    return await infer({ pain, who, resources, signals })
  } catch {
    return offline()
  } finally {
    active = false
  }
}
