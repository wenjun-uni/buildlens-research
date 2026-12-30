import { z } from 'zod'
import { type Config, type provider, ProviderError } from './provider'
import { validatedEndpoint } from './qwen'

export const ALI_ASR_MODEL = 'qwen3-asr-flash'
// https://help.aliyun.com/zh/model-studio/qwen-asr-api-reference
// The 10 MB cap applies AFTER Base64 encoding. At 16 kHz mono PCM16,
// 234 s fits in 9,984,060 Base64 characters, 235 s exceeds 10 MB.
export const ALI_ASR_MAX_SECONDS = 234
type Asr = Pick<ReturnType<typeof provider>, 'transcribe'>

const completion = z.object({
  error: z.null().optional(),
  choices: z.tuple([
    z.object({
      finish_reason: z.literal('stop'),
      message: z.object({
        role: z.literal('assistant').optional(),
        refusal: z.null().optional(),
        content: z.string().trim().min(1).max(60000),
      }),
    }),
  ]),
  usage: z.record(z.string(), z.unknown()).nullish(),
})

function usage(raw: Record<string, unknown> | null | undefined) {
  if (!raw) return
  const result: Record<string, number> = {}
  for (const [field, key] of Object.entries({
    seconds: 'seconds',
    prompt_tokens: 'input_tokens',
    completion_tokens: 'output_tokens',
    total_tokens: 'total_tokens',
  })) {
    const n = raw[field]
    if (typeof n === 'number' && Number.isFinite(n) && n >= 0) result[key] = n
  }
  return Object.keys(result).length ? result : undefined
}

function httpFailure(status: number): never {
  if (status === 429)
    throw new ProviderError(429, '百炼限流或额度不足，请先核对用量。')
  if (status === 408 || status === 504)
    throw new ProviderError(504, '百炼转写超时，已发出的请求可能计费。')
  if (status === 413) throw new ProviderError(413, '片段过大，请缩短选段。')
  if (status === 400 || status === 422)
    throw new ProviderError(422, '百炼未接受该片段，请检查录音或粘贴文字。')
  if (status === 401 || status === 403)
    throw new ProviderError(503, '请检查百炼北京地域的密钥和模型权限。')
  throw new ProviderError(503, '百炼转写暂不可用，未自动重试。')
}

export function aliAsr(config: Config, request: typeof fetch = fetch): Asr {
  return {
    async transcribe(file: Blob, offset: number, signal: AbortSignal) {
      if (!config.apiKey.trim() || config.transcribeModel !== ALI_ASR_MODEL)
        throw new ProviderError(503, '未配置百炼转写，请手动粘贴文字。')
      // api.readClip has already verified consent and the canonical WAV header.
      if (
        file.type !== 'audio/wav' ||
        file.size <= 44 ||
        file.size % 2 ||
        !Number.isFinite(offset) ||
        offset < 0
      )
        throw new ProviderError(422, '请选择有效的录音区间。')
      if (file.size > 44 + ALI_ASR_MAX_SECONDS * 32000)
        throw new ProviderError(
          413,
          `请将转写选段缩短到 ${ALI_ASR_MAX_SECONDS} 秒以内。`,
        )

      const endpoint =
        validatedEndpoint(config) + '/compatible-mode/v1/chat/completions'
      let raw: unknown
      try {
        signal.throwIfAborted()
        const clip = Buffer.from(await file.arrayBuffer())
        signal.throwIfAborted()
        const response = await request(endpoint, {
          method: 'POST',
          signal,
          redirect: 'error',
          headers: {
            Authorization: 'Bearer ' + config.apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: ALI_ASR_MODEL,
            stream: false,
            asr_options: { enable_itn: false },
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'input_audio',
                    input_audio: {
                      data: 'data:audio/wav;base64,' + clip.toString('base64'),
                    },
                  },
                ],
              },
            ],
          }),
        })
        if (!response.ok) {
          void response.body?.cancel().catch(() => {})
          httpFailure(response.status)
        }
        raw = await response.json()
        signal.throwIfAborted()
      } catch (e) {
        if (signal.aborted)
          throw new ProviderError(504, '转写已取消或超时，请先核对用量。')
        if (e instanceof ProviderError) throw e
        if (e instanceof SyntaxError)
          throw new ProviderError(422, '百炼转写响应损坏，请手动粘贴文字。')
        throw new ProviderError(
          503,
          '无法确认转写结果，请先核对用量。未自动重试。',
        )
      }
      const result = completion.safeParse(raw)
      if (!result.success)
        throw new ProviderError(422, '转写为空或不完整，请手动粘贴文字。')
      const text = result.data.choices[0].message.content
      // No trustworthy timecodes in this API. Do not infer any from the offset.
      const paragraphs = text
        .split(/\r?\n+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((text) => ({ text }))
      return {
        text,
        paragraphs,
        model: ALI_ASR_MODEL,
        usage: usage(result.data.usage),
      }
    },
  }
}
