import type { Item } from './match'
import { manualMatches } from './manualIndex'
import { Link, type Actions, Pin } from './UI'
export function ManualShelf({ question, a }: { question: string; a: Actions }) {
  const rows = manualMatches(question)
  if (!rows.length) return null
  return (
    <section className="manual-shelf paper">
      <div className="flex spread">
        <h3>补查原文</h3>
        <a className="quietlink" href="#sources/人工核对原文">
          核对库 ↗
        </a>
      </div>
      <p className="muted">来自本机人工核对库，未计入千问搜索结果。</p>
      {rows.map((v) => (
        <div className="manual-line" key={v.id}>
          <div className="flex spread">
            <Link url={v.url}>{v.name.split('｜')[0]}</Link>
            <Pin a={a} v={v} />
          </div>
          <p>{v.desc}</p>
          <small>{v.limit}</small>
        </div>
      ))}
    </section>
  )
}

export function LocalShelf({ items, a }: { items: Item[]; a: Actions }) {
  if (!items.length) return null
  return (
    <section className="manual-shelf paper">
      <h3>本机资料对照</h3>
      <p className="muted">
        从收录的资料中单独匹配。未计入千问引用，请打开原文核对。
      </p>
      {items.map((v) => (
        <div key={v.id} className="manual-line">
          <div className="flex spread">
            <Link url={v.url}>{v.name}</Link>
            <Pin a={a} v={v} />
          </div>
          <p>{v.desc}</p>
        </div>
      ))}
    </section>
  )
}
