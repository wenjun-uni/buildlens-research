import { useEffect, useState } from 'react'
import { LibraryBig } from 'lucide-react'
import { compareLibrary } from './library'
import { pretty, type Ask, type Item, type Ref } from './match'
import { Pin, Link, type Actions } from './UI'
import { containsKey } from './utils'
export function Matches({
  input,
  rows,
  a,
}: {
  input: Ask
  rows: Item[]
  a: Actions
}) {
  const [result, set] = useState<{ key: string; entries: Ref[] }>()
  const key = JSON.stringify([input.pain, input.who])
  const ok = input.pain.trim().length >= 5 && !containsKey(key)
  useEffect(() => {
    if (!ok) return
    const timer = window.setTimeout(
      () => set({ key, entries: compareLibrary(input, rows).slice(0, 3) }),
      400,
    )
    return () => clearTimeout(timer)
  }, [key, ok, rows])
  if (!ok || key !== result?.key) return null
  return (
    <section className="matches" aria-label="本机自动匹配">
      <div className="flex spread">
        <h2 className="flex">
          <LibraryBig />
          相关线索
        </h2>
        <small>本机检索 {pretty(rows.length)} 条资料　·　未调用千问</small>
      </div>
      {!result.entries.length ? (
        <p>
          暂时没有贴合的本机资料。补充遇到问题的人、具体操作或行业名称，能帮助缩小范围。
        </p>
      ) : (
        <div className="match-grid">
          {result.entries.map((v) => (
            <article key={v.id} className="manual-line">
              <small>
                {v.group} · {v.name === v.desc ? '仅题名' : '摘要'}
              </small>
              <button className="match-title" onClick={() => a.open(v)}>
                {v.name}
              </button>
              {v.name !== v.desc && <p>{v.desc}</p>}
              <small className="basis">
                {v.why.replace('本机检索 · ', '')}
              </small>
              <div className="flex spread">
                <Link url={v.url}>核对原文</Link>
                <Pin a={a} v={v} />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
