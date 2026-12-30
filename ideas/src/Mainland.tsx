import React, { useState } from 'react'
import { ArrowUpRight, ChevronDown, MapPinned } from 'lucide-react'
import labels from '../data/labels.zh-CN.json'
import type { Case, Role } from './types'
import {
  claimLabel,
  mainlandCost,
  mainlandNotice,
  mainlandPlan,
  mainlandTitle,
  noMatch,
} from './mainlandModel'
import './mainland.css'

export function Mainland({
  c,
  versionId,
  role,
}: {
  c: Case
  versionId: string
  role: Role
}) {
  const [open, setOpen] = useState(false)
  const { curated, stack, adapt, plan } = mainlandPlan(c, versionId)
  const trial = plan.trials[role]
  return (
    <section className="bl-mainland" aria-labelledby="bl-mainland-toggle">
      <button
        id="bl-mainland-toggle"
        type="button"
        aria-label={mainlandTitle}
        aria-expanded={open}
        aria-controls="bl-mainland-panel"
        onClick={() => setOpen(!open)}
      >
        <MapPinned size={19} aria-hidden="true" />
        {mainlandTitle}
        <span className="bl-meta">{labels.roles[role]}</span>
        <ChevronDown size={19} aria-hidden="true" />
      </button>
      <div id="bl-mainland-panel" hidden={!open}>
        <div className="bl-mainland-source">
          <div className="bl-between">
            <h3>{curated ? '原案例的工具与模型' : '草稿中的工具与模型'}</h3>
            <span className="bl-meta">{claimLabel(stack, curated)}</span>
          </div>
          <p>{stack.text}</p>
          {!curated && (
            <>
              <div className="bl-between">
                <h3>草稿中的可迁移点</h3>
                <span className="bl-meta">{claimLabel(adapt, false)}</span>
              </div>
              <p>{adapt.text}</p>
            </>
          )}
        </div>
        <h3>国内备选工具</h3>
        <p>
          {!curated && '下方为本地模板，按草稿关键词匹配，未联网核查。'}
          {mainlandNotice}
        </p>
        {plan.tools.length ? (
          <ul>
            {plan.tools.map((tool) => (
              <li key={tool.url}>
                <a
                  href={tool.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={tool.name + '官方说明，新窗口打开'}
                >
                  {tool.name}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </a>
                <span>{tool.use}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>{noMatch}</p>
        )}
        <p className="bl-meta">{mainlandCost}</p>
        <dl className="bl-steps">
          <dt>市场假设</dt>
          <dd>{plan.hypothesis}</dd>
          <dt>渠道前提</dt>
          <dd>{plan.channel}</dd>
        </dl>
        <div className="bl-mainland-trial" aria-live="polite">
          <h3>{labels.roles[role]} · 验证计划</h3>
          <dl className="bl-steps">
            {!curated && (
              <>
                <dt>草稿产物</dt>
                <dd>{c.experiments[role].deliverable}</dd>
              </>
            )}
            <dt>先试一步</dt>
            <dd>{trial.action}</dd>
            <dt>观察信号</dt>
            <dd>{trial.signal}</dd>
            <dt>若不成立</dt>
            <dd>{trial.ifNot}</dd>
          </dl>
        </div>
      </div>
    </section>
  )
}
