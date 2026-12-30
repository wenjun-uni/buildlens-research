import type { Ref } from './match'
import type { Study } from './plan'
import lessons from '../data/lessons.json'

export function gradeOf(v: Ref) {
  return v.grade === 'direct'
    ? '同场景任务'
    : v.grade === 'adjacent'
      ? '相邻做法'
      : v.grade === 'manual'
        ? '自选资料'
        : '历史记录 · 待核'
}
export function evidenceBoundary(v: Ref) {
  return (
    v.limit ||
    (v.kind === 'case'
      ? '只能核对产品做法，未核实收入或本地购买意愿。'
      : '需回原页核实范围，不代表实际成交。')
  )
}
export const methods: Ref[] = lessons
  .filter((v) => ['lesson-users-video', 'lesson-manual'].includes(v.id))
  .map((v) => ({
    id: v.id,
    url: v.url,
    name: v.name,
    desc: v.fact,
    source: v.source,
    group: '通用验证方法',
    kind: 'method',
    category: '创业方法',
    grade: 'manual',
    why: '仅用于设计访谈或手工试验，未找到行业信源。',
    limit: '不属于行业证据，不能据此推断需求、效果或价格。',
  }))
export function withMethods(s: Study): Study {
  if (s.refs.length) return s
  return {
    ...s,
    refs: methods,
    research: s.research && { ...s.research, methodOnly: true },
  }
}
export function material(
  s: Study,
  selected = new Set(s.refs.map((v) => v.id)),
) {
  const text = (v: string, len: number) =>
    v
      .replace(/(?:https?:\/\/|www\.)\S+/gi, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, len)
  return {
    pain: s.input.pain,
    who: s.input.who,
    resources: s.input.res,
    signals: s.refs
      .filter((v) => selected.has(v.id))
      .map((v) => ({
        id: v.id,
        name: text(v.name, 100),
        fact: text(v.desc, 540),
        pattern: text([gradeOf(v), v.why, evidenceBoundary(v)].join('。'), 480),
      })),
  }
}
