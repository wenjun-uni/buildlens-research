export function saveFile(filename: string, data: string) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(
      new Blob([data], {
        type: filename.endsWith('.json')
          ? 'application/json'
          : 'text/plain;charset=utf-8',
      }),
    )
  a.href = url
  a.download = filename.replace(/[/\\:]/g, '_')
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export async function copyText(text: string, notify: (s: string) => void) {
  try {
    await navigator.clipboard.writeText(text)
    notify('已复制到剪贴板')
  } catch {
    notify('未能访问剪贴板，请选中文字手动复制')
  }
}
// Match every segment of a workspace key, including short initial segments.
const keyPattern = /sk-ws-[\w-]+(?:\.[\w-]+)+|\bsk-[\w-]{10,}(?:\.[\w-]+)*/i
export const containsKey = (value: string) => keyPattern.test(value)
export const hideKeys = (value: string) =>
  value.replace(new RegExp(keyPattern.source, 'gi'), '[已隐藏凭据]')
export function redact(text: string) {
  return hideKeys(
    text.replace(/https?:\/\/[^\s<>"`，。；【】）]+/gi, (s) => {
      try {
        const url = new URL(s)
        if (
          url.hostname === 'news.ycombinator.com' &&
          url.pathname === '/item' &&
          /^\?id=\d+$/.test(url.search) &&
          !url.username &&
          !url.password
        )
          return url.origin + url.pathname + url.search
        return url.origin + url.pathname
      } catch {
        return '[已移除地址]'
      }
    }),
  ).replace(
    /\b(?:bearer|cookie|password|(?:openai_|dashscope_)?api[_-]?key|token|authorization)\s*[:= ]\s*[^\n]+/gi,
    '[已隐藏凭据]',
  )
}
export const now = () => new Date().toISOString()
export const uid = () => crypto.randomUUID()
export const dateLabel = (iso: string) =>
  new Date(iso).toLocaleString('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
