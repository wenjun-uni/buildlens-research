import labels from '../data/labels.zh-CN.json'
import type { Case, Claim, Role } from './types'

// The same preview is used for a checked online reply and an imported draft.
// There is no need to persist a draft to inspect a claim or open its source.
export function DraftPreview({ draft, role }: { draft: Case; role: Role }) {
  const experiment = draft.experiments[role]
  function references(claim: Claim) {
    return (
      <div className="draft-refs">
        <small>{labels.kinds[claim.kind]}</small>
        {claim.refs.map((ref) => {
          const source = draft.sources.find((s) => s.id === ref)
          return (
            source && (
              <a
                key={ref}
                title={source.name + ' · ' + source.at}
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                来源 {ref} ↗
              </a>
            )
          )
        })}
      </div>
    )
  }
  return (
    <div className="draft-report">
      <h3>
        {draft.name} · {draft.question}
      </h3>
      <p>{draft.verdict.text}</p>
      {references(draft.verdict)}
      {draft.metric && (
        <p className="warn">
          {draft.sections.revenue.text} {draft.metric.period}。
          {draft.metric.limit}
        </p>
      )}
      <p className="muted">关键限制 · {draft.constraint}</p>
      <details>
        <summary>查看 12 维拆解与实验建议</summary>
        {Object.entries(labels.sections).map(([key, title]) => {
          const claim = draft.sections[key]
          return (
            <section key={key} className="draft-dimension">
              <b>{title}</b>
              <p>{claim.text}</p>
              {references(claim)}
            </section>
          )
        })}
        <section className="draft-trial">
          <b>{labels.roles[role]} · 15 分钟实验</b>
          <p>{experiment.action}</p>
          <p>产物 · {experiment.deliverable}</p>
          <p>观察信号 · {experiment.signal}</p>
          <p>若不成立 · {experiment.ifNot}</p>
        </section>
      </details>
    </div>
  )
}
