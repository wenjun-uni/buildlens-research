import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshCw, UsersRound } from 'lucide-react'

declare const __BL_GUEST__: boolean
export const guest =
  typeof __BL_GUEST__ !== 'undefined' && __BL_GUEST__ === true

type Quota = { connected: boolean; remaining: number; totalRemaining: number }
const canUse = (q: Quota) =>
  q.connected && q.remaining > 0 && q.totalRemaining > 0
export function useGuestAccess(busy: boolean) {
  const [quota, setQuota] = useState<Quota>()
  const [failed, fail] = useState(false)
  const [checking, check] = useState(false)
  const [mode, select] = useState<boolean>()
  const latest = useRef(0)
  const refresh = useCallback(async () => {
    if (!guest) return
    const current = ++latest.current
    check(true)
    try {
      const r = await fetch('/api/ready', {
        cache: 'no-store',
        signal: AbortSignal.timeout(7000),
      })
      const q = await r.json()
      if (latest.current !== current) return
      if (
        !r.ok ||
        q.guest !== true ||
        typeof q.connected !== 'boolean' ||
        ![q.remaining, q.totalRemaining].every(
          (x) => Number.isSafeInteger(x) && x >= 0,
        )
      )
        throw Error()
      setQuota(q)
      fail(false)
      // Pick a default once. Reconnecting must not silently opt someone back into a paid search.
      select((prev) => (canUse(q) ? (prev ?? true) : false))
    } catch {
      if (latest.current !== current) return
      setQuota(undefined)
      select(false)
      fail(true)
    } finally {
      if (latest.current === current) check(false)
    }
  }, [])
  useEffect(() => {
    if (!guest || busy) return
    void refresh()
    const update = () => {
      if (!document.hidden) void refresh()
    }
    const interval = window.setInterval(update, 30000)
    window.addEventListener('focus', update)
    return () => {
      latest.current++
      window.clearInterval(interval)
      window.removeEventListener('focus', update)
    }
  }, [busy, refresh])
  const available = !!quota && canUse(quota)
  const reason = !quota
    ? failed
      ? '暂时无法确认千问状态'
      : '正在确认千问状态'
    : !quota.connected
      ? '千问联网暂未开启'
      : !quota.totalRemaining
        ? '全站联网次数已用完'
        : !quota.remaining
          ? '本浏览器联网次数已用完'
          : '站主已连接千问'
  return {
    quota,
    available,
    select,
    live: available && !!mode,
    reason,
    checking,
    refresh,
  }
}
export function GuestAccess({
  access,
  busy,
}: {
  access: ReturnType<typeof useGuestAccess>
  busy: boolean
}) {
  const { quota, available, reason, refresh, checking } = access
  return (
    <div
      className="guest-access"
      aria-label="好友分享"
      data-available={available}
    >
      <div className="guest-line">
        <span>
          <UsersRound size={15} />
          好友分享
        </span>
        <div aria-live="polite" className="guest-quota">
          <span>{reason}</span>
          {quota && (
            <span>
              本浏览器剩 <b>{quota.remaining}</b> 次 · 全站剩{' '}
              <b>{quota.totalRemaining}</b> 次
            </span>
          )}
        </div>
        <button
          type="button"
          className="guest-refresh"
          title="刷新千问状态与剩余次数"
          aria-label="刷新千问状态与剩余次数"
          onClick={refresh}
          disabled={checking || busy}
        >
          <RefreshCw className={checking && !busy ? 'spin' : ''} />
          刷新
        </button>
      </div>
      <p>
        先检索资料，再点报告里的「千问 3
        分析」。内容由站主电脑处理，选择千问联网还会发给百炼。请勿填写隐私信息。
      </p>
    </div>
  )
}
export function guestError(error: unknown) {
  const { status } = error as { status?: number }
  if (status === 429)
    return '联网次数已用完或请求过于频繁。可改用资料检索，稍后再刷新状态。'
  if (status === 401 || status === 403)
    return '站主暂时无法提供千问联网，请改用资料检索。'
  if (status === 400 || status === 422)
    return '未完成分析。请检查问题和引用内容，移除联系方式、网址和敏感信息后再试。'
  return '站主的研究服务暂时无法完成分析。已保留输入，没有自动重试。'
}
