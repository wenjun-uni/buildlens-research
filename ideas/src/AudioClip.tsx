import { useEffect, useRef, useState } from 'react'
import type { Caps } from './Online'
import {
  AudioLines,
  Check,
  Headphones,
  Pause,
  Scissors,
  Trash2,
} from 'lucide-react'
import './audio.css'

type Props = {
  active?: boolean
  initialFile?: File
  caps: Caps
  append: (text: string) => void
  notify: (s: string) => void
}
type Recording = { buffer: AudioBuffer; url: string; peaks: number[] }
type Clip = { wav: Blob; key: string; offset: number; duration: number }
type Paragraph = { text: string; start?: number; end?: number }
const RATE = 16000,
  MAX_SECONDS = 600,
  MAX_BYTES = 24_000_000
const fallback = '请在下方粘贴转写文字。'

function seconds(n: number) {
  return Number(n.toFixed(3)).toString()
}

// Preserve PCM16 samples exactly. Some browser decoders normalize the waveform,
// which makes exact comparison against the source recording impossible.
function decodeWav(bytes: ArrayBuffer) {
  const v = new DataView(bytes)
  if (
    bytes.byteLength < 44 ||
    v.getUint32(0) !== 0x52494646 ||
    v.getUint32(8) !== 0x57415645
  )
    return
  let channels = 0,
    sampleRate = 0,
    pcm = false
  for (let at = 12; at + 8 <= bytes.byteLength;) {
    const len = v.getUint32(at + 4, true)
    const off = at + 8
    if (len > bytes.byteLength - off) throw Error()
    if (v.getUint32(at) === 0x666d7420 && len >= 16) {
      channels = v.getUint16(off + 2, true)
      sampleRate = v.getUint32(off + 4, true)
      if (sampleRate < 8000 || sampleRate > 96000) return
      pcm = v.getUint16(off, true) === 1 && v.getUint16(off + 14, true) === 16
    }
    if (v.getUint32(at) === 0x64617461 && sampleRate) {
      if (!pcm) return { sampleRate }
      const stride = channels * 2
      if (!channels || channels > 8 || !len || len % stride) throw Error()
      const buffer = new AudioBuffer({
        numberOfChannels: channels,
        length: len / stride,
        sampleRate,
      })
      for (let i = 0; i < channels; i++) {
        const data = buffer.getChannelData(i)
        for (let j = 0; j < data.length; j++)
          data[j] = v.getInt16(off + stride * j + 2 * i, true) / 32768
      }
      return { sampleRate, buffer }
    }
    at = off + len + (len % 2)
  }
  throw Error()
}
async function decode(file: File) {
  const bytes = await file.arrayBuffer()
  const wav = decodeWav(bytes)
  const buffer =
    wav?.buffer ??
    (await new OfflineAudioContext(
      1,
      1,
      wav?.sampleRate ?? 48000,
    ).decodeAudioData(bytes))
  if (
    !Number.isFinite(buffer.duration) ||
    buffer.duration < 0.001 ||
    !buffer.length
  )
    throw Error()
  const channel = buffer.getChannelData(0)
  const peaks = Array.from({ length: 132 }, (_, i) => {
    let peak = 0
    const from = Math.floor((i * channel.length) / 132),
      to = Math.floor(((i + 1) * channel.length) / 132)
    for (let p = from; p < to; p += Math.max(1, Math.floor((to - from) / 2000)))
      peak = Math.max(peak, Math.abs(channel[p]))
    return Math.min(1, peak)
  })
  return { buffer, url: URL.createObjectURL(file), peaks }
}

// Fresh, fixed-layout, mono PCM WAV. File metadata, tags and extra channels
// cannot leak through the encoder. Round inward at both interval boundaries.
function extract(buffer: AudioBuffer, start: number, end: number): Clip {
  const inputRate = buffer.sampleRate
  const first = Math.max(0, Math.ceil(start * inputRate))
  const last = Math.min(buffer.length, Math.floor(end * inputRate))
  const frames = Math.floor(((last - first) * RATE) / inputRate)
  const size = 44 + frames * 2
  if (frames <= 0 || frames > MAX_SECONDS * RATE || size >= MAX_BYTES)
    throw Error()
  const out = new ArrayBuffer(size)
  const header = new DataView(out)
  const tag = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++)
      header.setUint8(offset + i, value.charCodeAt(i))
  }
  tag(0, 'RIFF')
  header.setUint32(4, size - 8, true)
  tag(8, 'WAVEfmt ')
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 1, true)
  header.setUint32(24, RATE, true)
  header.setUint32(28, RATE * 2, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, 16, true)
  tag(36, 'data')
  header.setUint32(40, frames * 2, true)
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i),
  )
  for (let k = 0; k < frames; k++) {
    const from = first + Math.floor((k * inputRate) / RATE)
    const to = Math.min(
      last,
      Math.max(from + 1, first + Math.floor(((k + 1) * inputRate) / RATE)),
    )
    let sum = 0
    for (const channel of channels)
      for (let i = from; i < to; i++) sum += channel[i]
    const average = sum / ((to - from) * channels.length)
    header.setInt16(
      44 + 2 * k,
      Math.max(-32768, Math.min(32767, Math.round(average * 32768))),
      true,
    )
  }
  return {
    wav: new Blob([out], { type: 'audio/wav' }),
    key: crypto.randomUUID(),
    offset: start,
    duration: frames / RATE,
  }
}

function describeUsage(value: unknown) {
  const labels: Record<string, string> = {
    seconds: '服务用量（秒）',
    input_tokens: '输入 token',
    output_tokens: '输出 token',
    total_tokens: '总 token',
  }
  const items = Object.entries(labels).flatMap(([key, label]) => {
    const count =
      value && typeof value === 'object'
        ? (value as Record<string, unknown>)[key]
        : undefined
    return typeof count === 'number' && Number.isFinite(count) && count >= 0
      ? [label + ' ' + count]
      : []
  })
  return items.join(' · ') || '服务未返回用量'
}

function transcript(text: string, items: Paragraph[] | undefined, clip: Clip) {
  const paragraphs = Array.isArray(items)
    ? items.filter((p) => typeof p?.text === 'string' && p.text.trim())
    : []
  if (!paragraphs.length && typeof text === 'string')
    paragraphs.push(
      ...text
        .split(/\n+/)
        .filter((t) => t.trim())
        .map((text) => ({ text })),
    )
  if (!paragraphs.length) throw Error()
  return paragraphs
    .map((p, i) => {
      const { start, end } = p
      const reliable =
        typeof start === 'number' &&
        typeof end === 'number' &&
        start >= clip.offset &&
        end > start &&
        end <= clip.offset + clip.duration + 0.001
      const label = reliable
        ? seconds(start) + '–' + seconds(end) + ' 秒'
        : '第 ' + (i + 1) + ' 段'
      return '【' + label + '】' + p.text.trim()
    })
    .join('\n')
}

export function AudioClip({
  initialFile,
  active = true,
  caps,
  append,
  notify,
}: Props) {
  const { maxSeconds, transcribeModel: model } = caps
  const enabled = caps.provider === 'qwen' && caps.transcription
  const maxClipSeconds = Math.min(
    MAX_SECONDS,
    Math.max(1, Math.floor(Number(maxSeconds) || MAX_SECONDS)),
  )
  const durationLabel =
    maxClipSeconds % 60 === 0
      ? maxClipSeconds / 60 + ' 分钟'
      : maxClipSeconds + ' 秒'
  const [file, setFile] = useState(initialFile)
  const [audio, setAudio] = useState<Recording>()
  const [error, fail] = useState('')
  const [start, left] = useState('0')
  const [end, right] = useState('')
  const [clip, ready] = useState<Clip>()
  const [playing, setPlaying] = useState(false)
  const [agree, consent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(false)
  const [result, edit] = useState('')
  const [provider, setProvider] = useState('')
  const [applied, setApplied] = useState(false)
  const company = '阿里云百炼（北京）'
  useEffect(() => {
    consent(false)
  }, [caps])
  const picker = useRef<HTMLInputElement>(null)
  const original = useRef<HTMLAudioElement>(null)
  const preview = useRef<HTMLAudioElement>(null)
  const request = useRef<AbortController | null>(null)
  const sequence = useRef(0)
  const limit = audio ? Math.floor(audio.buffer.duration * 1000) / 1000 : 0
  const a = Number(start),
    b = Number(end)
  const invalid =
    !start ||
    !end ||
    !Number.isFinite(a) ||
    !Number.isFinite(b) ||
    a < 0 ||
    b > limit ||
    a >= b
  const issue = invalid
    ? '请设置有效的起止时间。'
    : Number(a.toFixed(3)) !== a || Number(b.toFixed(3)) !== b
      ? '起止时间最多保留到毫秒，请输入最多三位小数。'
      : b - a > maxClipSeconds + 0.000001
        ? '选段不能超过 ' + durationLabel + '。'
        : ''
  function stopPreview() {
    sequence.current++
    const player = preview.current
    if (player) {
      player.pause()
      URL.revokeObjectURL(player.src)
      player.removeAttribute('src')
    }
    setPlaying(false)
  }
  useEffect(() => {
    if (!active) {
      original.current?.pause()
      stopPreview()
      consent(false)
    }
  }, [active])
  function resetSelection() {
    stopPreview()
    ready(undefined)
    consent(false)
    setRetry(false)
    fail('')
  }
  function changeFile(next?: File) {
    if (request.current) return
    if (next === file) return
    original.current?.pause()
    resetSelection()
    setAudio(undefined)
    setFile(next)
  }
  useEffect(() => {
    if (!file) return
    let disposed = false,
      source = ''
    if (file.size > MAX_BYTES) fail('录音超过 24 MB，未上传。' + fallback)
    else if (!file.size || !/[.](wav|m4a|mp3)$/i.test(file.name))
      fail('请选择 M4A、MP3 或 WAV 录音。' + fallback)
    else
      decode(file)
        .then((rec) => {
          if (disposed) {
            URL.revokeObjectURL(rec.url)
            return
          }
          source = rec.url
          setAudio(rec)
          left('0')
          right(
            seconds(
              Math.min(
                maxClipSeconds,
                Math.floor(rec.buffer.duration * 1000) / 1000,
              ),
            ),
          )
        })
        .catch(() => {
          if (!disposed) fail('浏览器无法安全解码，文件未上传。' + fallback)
        })
    return () => {
      disposed = true
      if (source) URL.revokeObjectURL(source)
    }
  }, [file])
  useEffect(() => {
    const player = preview.current
    return () => {
      sequence.current++
      if (player?.src) {
        player.pause()
        URL.revokeObjectURL(player.src)
      }
      request.current?.abort()
      request.current = null
    }
  }, [])
  function mark(side: 'start' | 'end', value: string) {
    resetSelection()
    if (side === 'start') left(value)
    else right(value)
  }
  function atPlayhead(side: 'start' | 'end') {
    const time = original.current?.currentTime ?? 0
    const inward =
      (side === 'start' ? Math.ceil(time * 1000) : Math.floor(time * 1000)) /
      1000
    mark(side, seconds(Math.min(inward, limit)))
  }
  async function listen() {
    const player = preview.current
    if (!player || !audio || issue || request.current) return
    original.current?.pause()
    stopPreview()
    if (playing) return
    const turn = sequence.current
    fail('')
    try {
      const next = clip ?? extract(audio.buffer, a, b)
      player.src = URL.createObjectURL(next.wav)
      await player.play()
      if (turn !== sequence.current) return
      ready(next)
      setPlaying(true)
    } catch {
      if (turn === sequence.current) {
        resetSelection()
        fail('未能安全截取或播放选段，文件未上传。' + fallback)
      }
    }
  }
  function cancel() {
    const pending = request.current
    if (!pending) return
    request.current = null
    pending.abort()
    setBusy(false)
    consent(false)
    setRetry(true)
    fail('已停止等待。服务可能已收到选段并计费，不会自动重试。')
  }
  async function upload() {
    if (
      !clip ||
      !active ||
      !enabled ||
      !agree ||
      request.current ||
      issue ||
      a !== clip.offset
    )
      return
    if (
      result.trim() &&
      !applied &&
      !window.confirm('新转写成功后会替换当前未采用的文字，继续吗？')
    )
      return
    stopPreview()
    original.current?.pause()
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    fail('')
    const timer = window.setTimeout(() => controller.abort(), 150000)
    const body = new FormData()
    body.append('file', clip.wav, 'selection.wav')
    body.append('offset', String(clip.offset))
    body.append('consent', 'true')
    try {
      const response = await fetch('/api/transcribe', {
        method: 'POST',
        redirect: 'error',
        body,
        headers: {
          'Idempotency-Key': clip.key,
          'X-BuildLens-Provider': 'qwen',
        },
        signal: controller.signal,
      })
      const value = await response.json()
      if (request.current !== controller) return
      if (!response.ok) {
        const info =
          typeof value?.error === 'string' ? value.error : '转写服务暂不可用。'
        fail(info + ' 未启动研究。' + fallback)
        // An explicit retry after a definitive provider rejection is a new operation.
        ready({ ...clip, key: crypto.randomUUID() })
        setRetry(true)
        return
      }
      const next = transcript(value.text, value.paragraphs, clip)
      edit(next)
      setProvider(
        [
          typeof value.model === 'string' ? value.model : model || company,
          '转写 1 次',
          describeUsage(value.usage),
        ].join(' · '),
      )
      setApplied(false)
      ready(undefined)
      setRetry(false)
      notify('转写已返回，请先校订。尚未启动研究。')
    } catch {
      if (request.current !== controller) return
      // Unknown outcome: retain the same idempotency key for a manual retry.
      setRetry(true)
      fail('未收到有效结果，请求可能已计费。不会自动重试。' + fallback)
    } finally {
      clearTimeout(timer)
      if (request.current === controller) {
        request.current = null
        consent(false)
        setBusy(false)
      }
    }
  }
  return (
    <section className="audio-clip" aria-label="录音选段">
      <input
        hidden
        ref={picker}
        type="file"
        aria-label="录音文件"
        accept=".m4a,.mp3,.wav,audio/mp4,audio/mpeg,audio/wav"
        onChange={(e) => {
          const next = e.target.files?.[0]
          e.target.value = ''
          if (next) changeFile(next)
        }}
      />
      <audio hidden ref={preview} onEnded={() => setPlaying(false)} />
      <div className="row between">
        <button
          type="button"
          disabled={busy}
          onClick={() => picker.current?.click()}
        >
          <AudioLines size={17} />
          {file ? '重新选择录音' : '选择录音'}
        </button>
        {file ? (
          <button
            type="button"
            className="plain"
            disabled={busy}
            onClick={() => changeFile()}
          >
            <Trash2 size={15} />
            移除录音
          </button>
        ) : (
          <small>M4A、MP3、WAV · 最大 24 MB</small>
        )}
      </div>
      {file && <div className="clip-file">{file.name}</div>}
      {file && !audio && !error && (
        <p role="status">浏览器正在解码，尚未上传…</p>
      )}
      {audio && (
        <>
          <audio
            className="clip-original"
            ref={original}
            controls
            controlsList="nodownload"
            src={audio.url}
            aria-label="播放原录音"
            onPlay={stopPreview}
          />
          <fieldset disabled={busy}>
            <legend>
              保留区间{' '}
              <small>
                原录音 {seconds(limit)} 秒 · 最长 {durationLabel}
              </small>
            </legend>
            <div className="clip-wave" aria-hidden="true">
              {audio.peaks.map((peak, i) => {
                const t = ((i + 0.5) / audio.peaks.length) * limit
                return (
                  <span
                    key={i}
                    style={{
                      height: Math.max(4, Math.sqrt(peak) * 100) + '%',
                      background:
                        !issue && t >= a && t < b ? 'var(--blue)' : '#b9c4d7',
                    }}
                  />
                )
              })}
            </div>
            <div className="clip-fields">
              <label>
                起点（秒）
                <input
                  type="number"
                  min="0"
                  max={limit}
                  step="0.001"
                  value={start}
                  onChange={(e) => mark('start', e.target.value)}
                />
              </label>
              <label>
                终点（秒）
                <input
                  type="number"
                  min="0"
                  max={limit}
                  step="0.001"
                  value={end}
                  onChange={(e) => mark('end', e.target.value)}
                />
              </label>
              <button type="button" onClick={() => atPlayhead('start')}>
                用播放位置作起点
              </button>
              <button type="button" onClick={() => atPlayhead('end')}>
                用播放位置作终点
              </button>
            </div>
            {issue ? (
              <div className="warn" role="alert">
                {issue}
              </div>
            ) : (
              <p>
                保留 {seconds(a)}–{seconds(b)} 秒，共 {seconds(b - a)} 秒。
              </p>
            )}
            <div className="row">
              <button type="button" onClick={listen} disabled={!!issue}>
                {playing ? (
                  <>
                    <Pause size={16} />
                    停止试听
                  </>
                ) : (
                  <>
                    <Headphones size={16} />
                    试听选段
                  </>
                )}
              </button>
              {clip && (
                <button
                  type="button"
                  className="plain"
                  onClick={resetSelection}
                >
                  取消选段
                </button>
              )}
            </div>
            {!enabled ? (
              <p className="clip-note">
                未开启千问转写，录音仅在浏览器中播放。{fallback}
              </p>
            ) : clip ? (
              <div className="clip-consent">
                <p>
                  将向{company}
                  {model ? '（' + model + '）' : ''}提交 {seconds(clip.offset)}–
                  {seconds(clip.offset + clip.duration)} 秒的选段，共{' '}
                  {seconds(clip.duration)} 秒。仅调用 1
                  次转写，按实际用量计费，费用以百炼账单为准。
                </p>
                <label>
                  <input
                    type="checkbox"
                    checked={agree}
                    onChange={(e) => consent(e.target.checked)}
                  />{' '}
                  我已试听，同意仅上传这段录音进行付费转写
                </label>
                <button
                  type="button"
                  className="primary"
                  disabled={!agree || !!issue}
                  onClick={upload}
                >
                  <Scissors size={16} />
                  {retry ? '确认重试转写' : '确认转写选段'}
                </button>
              </div>
            ) : (
              <small>试听只在浏览器内进行，确认转写后才会上传选段。</small>
            )}
          </fieldset>
          {busy && (
            <div className="row">
              <span role="status">正在转写选段…</span>
              <button type="button" onClick={cancel}>
                停止等待
              </button>
              <small>已发出的请求可能计费。</small>
            </div>
          )}
        </>
      )}
      {error && (
        <div role="alert" className="warn">
          {error}
        </div>
      )}
      {result !== '' || provider ? (
        <div className="clip-result">
          <label>
            校订转写文字
            <textarea
              rows={5}
              value={result}
              disabled={busy}
              onChange={(e) => {
                edit(e.target.value)
                setApplied(false)
              }}
            />
          </label>
          <small>
            {provider} ·
            有可靠时间码时按原录音定位，否则按段落。请核对后再采用。
          </small>
          <button
            type="button"
            disabled={!result.trim() || applied || busy}
            onClick={() => {
              append(result.trim())
              setApplied(true)
              notify('已加入补充材料，尚未启动研究。')
            }}
          >
            <Check size={17} />
            {applied ? '已加入补充材料' : '确认加入补充材料'}
          </button>
        </div>
      ) : null}
    </section>
  )
}
