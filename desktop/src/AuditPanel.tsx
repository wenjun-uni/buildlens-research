import { CircleAlert, ChevronDown, ScanSearch } from 'lucide-react'
import type { Study } from './plan'
import { audit, economicLine } from './audit'
import './audit.css'

export function AuditPanel({ s }: { s: Study }) {
  const { headline, level, flags, model, manual, evidence } = audit(s)
  const Icon = level === 'stop' ? CircleAlert : ScanSearch
  const priority =
    flags.find((f) =>
      [
        'margin',
        'arithmetic',
        'missing-reference',
        'no-evidence',
        'attribution',
        'quote',
        'payer',
      ].includes(f.code),
    ) ??
    flags.find((f) => f.excerpt) ??
    flags[0]
  const discount = flags.some((f) => f.code === 'discount')
  return (
    <details className="bl-audit" data-level={level} key={s.id}>
      <summary>
        <Icon aria-hidden size={19} />
        <strong>{headline}</strong>
        <span>{flags.length ? flags.length + ' 项待核' : '查看依据'}</span>
        <ChevronDown aria-hidden size={16} />
        <p>
          {priority?.note ?? evidence}
          {discount && ' 成本不变时请勿继续降价。'}
        </p>
      </summary>
      <div className="bl-checks">
        {priority && <p>{evidence}</p>}
        {model && (
          <p>
            <b>按模型假设复算</b>
            {economicLine(model)}
          </p>
        )}
        {manual && (
          <p>
            <b>按工作区假设复算</b>
            {economicLine(manual)}
          </p>
        )}
        {(manual || model) && (
          <small>
            结余未扣除额外的获客、返工和税费。可在「试算成本」单独调整工作区参数。
          </small>
        )}
        {!!flags.length && (
          <ul>
            {flags.map(({ field, note, excerpt }, i) => (
              <li key={i}>
                <b>{field}</b>
                {note}
                {excerpt && <blockquote>待核片段「{excerpt}」</blockquote>}
              </li>
            ))}
          </ul>
        )}
        <small>
          本机只比对输入、引用摘要和明确的试算字段。未核实原文、实际付款或利润。
        </small>
      </div>
    </details>
  )
}
