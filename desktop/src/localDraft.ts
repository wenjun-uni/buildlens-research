import {
  intent,
  rank,
  RequestFailure,
  type Ask,
  type Ref,
  type Finding,
  type Item,
} from './match'
import { assemble } from './plan'

export function offlineReason(e: unknown) {
  if (!(e instanceof RequestFailure)) return ''
  if (e.status === 502 && e.code === 'TOPIC_FORMAT')
    return '检索词响应不完整，本次未搜索网页。'
  if (e.status !== 422) return ''
  // 3.0 emitted a single message with no stage code. Match only the two
  // known post-validation errors. Never mask authentication or input errors.
  if (
    ['TOPIC_FORMAT', 'TOPIC_UNSAFE', 'TOPIC_MISSING'].includes(e.code || '') ||
    (!e.code && e.message === '未能安全提取专业检索词，已停止，未继续联网。')
  )
    return '千问没有返回可用的检索词，本次未搜索网页。'
  if (
    e.code === 'NO_WEB_EVIDENCE' ||
    (!e.code &&
      e.message.startsWith('本轮搜索没有找到能对应原始链接和具体任务的资料。'))
  )
    return '本次检索没有找到足够贴合的原文，已停止云端分析。'
  return ''
}
type Local = { refs?: Ref[]; research?: Finding; semantic?: boolean }
export function localDraft(
  x: Ask,
  manual: Ref[],
  result: Local | null,
  rows: Item[],
  reason: string,
) {
  const seen = new Set(manual.map((v) => v.url))
  const matched = result?.refs || []
  const close = intent(x).guard
  const more = close
    ? rank(x, rows)
        .filter((v) => v.group === '产品与运营手册' || v.group === '实践指南')
        .slice(0, 3)
        .map((v) => ({
          ...v,
          grade: 'adjacent' as const,
          why: '本机资料的场景与步骤相近，请核对原文。' + v.why,
        }))
    : []
  const refs = [
    ...matched.filter((v) => v.grade === 'direct'),
    ...more,
    ...matched.filter((v) => v.grade !== 'direct'),
  ].filter((v) => {
    if (seen.has(v.url)) return false
    seen.add(v.url)
    return true
  })
  const report = assemble(
    x,
    [...manual, ...refs].slice(0, 10),
    !!result?.semantic,
    result?.research,
  )
  report.aiWarnings = [reason + ' 以下为本机资料草案，未自动重试百炼。']
  return report
}
