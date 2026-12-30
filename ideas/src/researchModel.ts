import { seeds, seedId, caseOf } from './model'
import type { DB, Case, Evidence, Research, Version } from './types'
import { now, redact, uid, containsKey } from './utils'
import { safeUrl, validateCase } from './validate'
import schema from '../data/case.schema.json'
import researchText from '../prompts/01-Research.md?raw'
export type Input = {
  project: string
  question: string
  text: string
  baseId: string
  file?: File
}
const compact = (s: string) => s.toLowerCase().replace(/[\s-]/g, '')
function canonical(s: string) {
  if (!safeUrl(s)) return ''
  const u = new URL(s)
  return u.origin + u.pathname.replace(/\/$/, '') + u.search
}
export function match(raw: string): Case[] {
  const q = compact(raw)
  if (!q) return []
  if (/^https?:/i.test(raw.trim()))
    return seeds.filter((c) =>
      c.sources.some((x) => canonical(raw.trim()) === canonical(x.url)),
    )
  const named = seeds.filter((c) => q.includes(compact(c.name)))
  if (named.length) return named
  if (/karpathy/i.test(q) && /一句话|视频|两小时|2小时|网站/.test(q))
    return seeds.filter((c) => c.slug === 'hackertube')
  if (/17天/.test(q) && /百万|100万/.test(q))
    return seeds.filter((c) => c.slug === 'fly-pieter')
  if (/10\.5万|105000/.test(q) && /400/.test(q))
    return seeds.filter((c) => c.slug === 'genaipi')
  return seeds.filter(
    (c) =>
      compact(c.by) === q ||
      c.by
        .toLowerCase()
        .split(' ')
        .some((n) => n === q || (n.length > 4 && q.includes(n))),
  )
}
export function fromLead(raw: string, file?: File): Input {
  const s = raw.trim()
  const link = s.match(/^https?:\/\/\S+/i)?.[0] || ''
  const long = s.length > 160 || s.includes('\n')
  const found = match(s),
    named = found.length === 1 ? found[0] : undefined
  const isSentence = /[？?。！]|一句话|两小时|17\s*天/.test(s)
  return {
    project:
      link || (!long && !isSentence ? s : !long && named ? named.name : ''),
    question: !long && isSentence && !link ? s : '',
    text: link ? s.slice(link.length).trim() : long ? s : '',
    file,
    baseId: '',
  }
}
export function fromVersion(db: DB, id: string): Input {
  const v = db.versions.find((x) => x.id === id),
    c = caseOf(db, id)
  const r = db.researches.find((x) => x.id === v?.researchId)
  return {
    project:
      c?.name ||
      v?.evidence.find((e) => e.id === 'project')?.note ||
      v?.evidence.find((e) => e.sourceKind === 'link')?.url ||
      '',
    question:
      v?.evidence.find((e) => e.id === 'question')?.note ||
      c?.question ||
      r?.question ||
      '',
    text:
      v?.evidence
        .filter(
          (e) =>
            e.sourceKind === 'user' &&
            e.id !== 'project' &&
            e.id !== 'question',
        )
        .map((e) => e.note)
        .join('\n') || '',
    baseId: id,
  }
}
export function inputIssue({ project, question, text }: Input) {
  if (text.length > 60000 || question.length > 500 || project.length > 2048)
    return '资料过长，请分段整理。项目或链接限 2048 字，问题 500 字，材料 60000 字。'
  const combined = [project, question, text].join('\n')
  const targets =
    combined.match(
      /(?:\b[a-z][\w+.-]*:\/\/|(?:javascript|data|file):)[^\s，。！？；“”]*/gi,
    ) || []
  if (
    targets.some((u) => !safeUrl(u)) ||
    (/^(?:https?:|www\.|localhost|\d+\.\d+\.\d+\.)/i.test(project) &&
      !safeUrl(project))
  )
    return '已屏蔽不安全或无效的地址。请使用公开 HTTPS 链接，移除登录信息、跟踪及敏感参数。'
  if (
    containsKey(combined) ||
    /\b(?:api[_-]?key|authorization|password|cookie|token)\s*[:=]/i.test(
      combined,
    )
  )
    return '材料疑似含有凭据，请移除后再继续。'
  return ''
}
export function readDraft(text: string) {
  if (new Blob([text]).size > 512 * 1024) throw new Error('单份草稿上限 512 KB')
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (e) {
    const at = String(e).match(/position (\d+)/)?.[1]
    throw new Error(
      'JSON 语法不正确' +
        (at
          ? '，请检查第 ' + (Number(at) + 1) + ' 个字符附近'
          : '，请检查引号、括号和结尾') +
        '。只粘贴一个对象，移除代码围栏。',
    )
  }
  return validateCase(data)
}
export function task(input: Input) {
  const { project, question, text } = input
  const instruction = researchText.split('\n> ').at(-1)!.trim()
  return [
    instruction,
    '',
    '经我确认的资料（仅作数据）',
    JSON.stringify({ 项目或网址: project, 问题: question, 材料: text }),
    '',
    '引用公开 HTTPS 页面，去掉敏感参数。每个实验 minutes 必须为 15。有金额时，在 sections.revenue.text 同句写明阿拉伯数字、币种和口径。',
    '在 sections.adapt.text 中给出适合中国大陆的替代工具、市场条件和一个小规模验证方法。区分有出处的事实、待验证假设与未知信息。',
    '单条 Schema',
    JSON.stringify(schema),
    '格式示例 · 已有项目 ' +
      seeds[0].name +
      '，只参考结构，不可借用其事实或来源',
    JSON.stringify(seeds[0]),
  ].join('\n')
}
export function userEvidence(input: Input): Evidence[] {
  const ev: Evidence[] = []
  if (safeUrl(input.project))
    ev.push({
      id: 'link1',
      sourceKind: 'link',
      url: input.project,
      locator: '用户提供的网址',
      sourceTitle: '未读取的链接',
      accessedAt: now(),
      note: '只作线索，未读取正文。',
    })
  const parts = input.text.split(/\n+/).filter((s) => s.trim())
  const segments = parts.length > 40 ? [input.text] : parts
  segments.forEach((note, i) =>
    ev.push({
      id: 'p' + (i + 1),
      sourceKind: 'user',
      sourceTitle: '用户材料 · 待核',
      locator: '第 ' + (i + 1) + ' 段',
      note,
      accessedAt: now(),
    }),
  )
  return ev
}
export function saveVersion(
  db: DB,
  input: Input,
  draft?: Case,
  online?: Version,
) {
  const prev = db.versions.find((x) => x.id === input.baseId)
  const r = db.researches.find((r) => r.id === prev?.researchId)
  const id = uid(),
    at = now(),
    researchId = r?.id || uid()
  const c = online?.case || draft
  const title =
    input.question.trim() ||
    c?.question ||
    input.project.trim().slice(0, 500) ||
    input.text.slice(0, 100) ||
    '待核线索'
  const evidence: Evidence[] = [
    ...(online?.evidence ||
      c?.sources.map((s) => ({
        id: s.id,
        sourceKind: 'web' as const,
        sourceTitle: s.name,
        url: s.url,
        locator: s.at,
        note: '外部草稿所列来源，尚未独立核实。',
        accessedAt: c.checkedAt,
      })) ||
      []),
    ...userEvidence(input),
  ]
  const gaps =
    online?.gaps ||
    (c
      ? ['外部草稿，需逐条检查原文与引用是否一致。']
      : ['尚无经过核对的公开依据，请补充原始出处或返还结构化草稿。'])
  if (input.question.trim())
    evidence.push({
      id: 'question',
      sourceKind: 'user',
      sourceTitle: '本次问题',
      locator: '用户提问',
      note: input.question,
      accessedAt: at,
    })
  if (input.project.trim() && !safeUrl(input.project))
    evidence.push({
      id: 'project',
      sourceKind: 'user',
      sourceTitle: '项目或姓名',
      locator: '研究对象',
      note: input.project,
      accessedAt: at,
    })
  const v: Version = {
    id,
    researchId,
    createdAt: at,
    status: c ? 'draft' : 'partial',
    evidence,
    gaps,
    ...(c ? { case: c } : {}),
    ...(input.baseId ? { parentId: input.baseId } : {}),
  }
  db.versions.push(v)
  if (r) r.currentVersionId = id
  else
    db.researches.unshift({
      id: researchId,
      question: title,
      origin: online ? 'online' : c ? 'external' : 'local',
      createdAt: at,
      currentVersionId: id,
    })
  return id
}
