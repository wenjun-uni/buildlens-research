import { useRef, useState } from 'react'
import {
  ArrowRight,
  Bookmark,
  Check,
  Feather,
  ListFilter,
  PenLine,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { Ask } from './match'
import { containsKey, now, uid } from './utils'
import './pains.css'

export type Pain = Ask & {
  id: string
  created: string
  frequency?: string
  workaround?: string
  loss?: string
  stage?: string
  note?: string
}
type Props = {
  items: Pain[]
  setItems: (items: Pain[]) => void
  start: (ask: Ask) => void
  notify: (s: string) => void
}

const stages = ['待观察', '验证中', '已验证', '已搁置']
const frequencies = ['尚不确定', '仅此一次', '偶尔', '每月', '每周', '每天']
const blank: Pain = {
  id: '',
  created: '',
  pain: '',
  who: '',
  res: '',
  frequency: frequencies[0],
  stage: stages[0],
  workaround: '',
  loss: '',
  note: '',
}
const sample = {
  ...blank,
  pain: '周五上新前，我要把三家供货商的表格合成一份，货号对不上就得逐行查。',
  who: '自己负责上新的网店店主',
  frequency: '每周',
  workaround: '在表格里复制粘贴，再拿手机找原图核对',
  loss: '每次花掉半个下午，还会漏掉新款',
}
const phase = (p: Pain) => p.stage || stages[0]
function priority(x: Pain): [number, string] {
  if (phase(x) === '已搁置') return [5, '已暂停跟进']
  if (phase(x) === '已验证') return [4, '已留档']
  const frequent = x.frequency === '每周' || x.frequency === '每天'
  if (frequent && x.loss && x.workaround)
    return [0, '优先验证 · 高频且有应对和损失记录']
  if (x.workaround && x.loss) return [1, '已有应对和损失记录']
  if (frequent) return [2, '高频 · 补充应对或损失']
  return [3, '待补充现场细节']
}
const unsafe = (x: Pain) =>
  Object.values(x).some(
    (s) =>
      typeof s === 'string' &&
      (containsKey(s) ||
        /(?:sk-ws-|\bsk-[a-zA-Z0-9_-]{7,}|\bgh[pousr]_\w{12,}|\bAKIA[A-Z0-9]{16}|(?:密钥|密码|bearer|cookie|password|api[_-]?key|token|authorization)\s*[:=： ]\s*\S+)/i.test(
          s,
        )),
  )
const fields = [
  ['who', '谁遇到了这个问题', '例如，独自经营小店的店主', 300],
  ['workaround', '现在怎么解决', '用什么办法绕过去？', 300],
  ['loss', '造成的损失', '例如，多花两小时、错过交付', 300],
  ['res', '可用资源', '例如，熟悉表格、有三位店主愿意试用', 600],
  ['note', '跟进笔记', '访谈反馈、待核实的问题，仅留在本条记录', 600],
] as const

export function Pains({ items, setItems, start, notify }: Props) {
  const [q, setQ] = useState(''),
    [filter, setFilter] = useState(''),
    [order, setOrder] = useState('最新记录')
  const [draft, setDraft] = useState(blank),
    [error, setError] = useState(''),
    [opened, setOpened] = useState(!items.length)
  const input = useRef<HTMLTextAreaElement>(null)
  const current = items.find((x) => x.id === draft.id)
  const dirty = JSON.stringify(draft) !== JSON.stringify(current || blank)
  const hits = items.filter(
    (item) =>
      (!filter || phase(item) === filter) &&
      [
        item.pain,
        item.frequency,
        phase(item),
        ...fields.map(([key]) => item[key]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  )
  if (order === '验证优先') hits.sort((a, b) => priority(a)[0] - priority(b)[0])
  const change = (v: Partial<Pain>) => {
    setDraft({ ...draft, ...v })
    setError('')
  }
  const leave = () => !dirty || window.confirm('放弃尚未保存的改动？')
  function edit(x: Pain = blank) {
    const resume = x === blank && !draft.id && dirty
    if (!resume) {
      if (!leave()) return
      setDraft(x)
      setError('')
    }
    setOpened(true)
    requestAnimationFrame(() => {
      input.current?.focus({ preventScroll: true })
      input.current?.closest('form')?.scrollIntoView({ block: 'start' })
    })
  }
  const close = () => {
    setOpened(false)
    setDraft(blank)
    setError('')
  }
  function commit(list: Pain[], message: string) {
    try {
      const result: unknown = setItems(list)
      if (result === false) throw Error()
    } catch {
      const msg = '未能保存。请检查浏览器的存储权限或可用空间后重试。'
      setError(msg)
      notify(msg)
      return false
    }
    notify(message)
    return true
  }
  function save() {
    if (unsafe(draft)) {
      setError('发现疑似密钥或密码。请移除后再保存。')
      return
    }
    if (!draft.pain.trim()) {
      setError('请先写下你遇到的具体问题。')
      input.current?.focus()
      return
    }
    if (draft.id && !current) {
      setError('找不到原记录，请复制草稿并重新添加。')
      return
    }
    const x = {
      ...draft,
      pain: draft.pain.trim(),
      id: draft.id || uid(),
      created: draft.created || now(),
    }
    for (const [k, , , max] of fields) {
      const v = x[k]?.trim() || ''
      if (v.length > max) {
        setError('请缩短过长的字段。')
        return
      }
      x[k] = v
    }
    if (x.pain.length > 1200) {
      setError('痛点描述不能超过 1200 字。')
      return
    }
    if (
      commit(
        current ? items.map((p) => (p.id === x.id ? x : p)) : [x, ...items],
        current ? '已更新记录' : '已记入痛点本',
      )
    ) {
      close()
      setFilter('')
      setQ('')
      if (!current) setOrder('最新记录')
    }
  }
  function research(x: Pain) {
    if (unsafe(x)) {
      notify('请先编辑这条记录，移除疑似密钥或密码。')
      return
    }
    if (!leave()) return
    start({ pain: x.pain, who: x.who, res: x.res })
  }
  function remove(x: Pain) {
    if (!window.confirm('删除这条痛点及其跟进笔记？删除后无法恢复。')) return
    if (
      commit(
        items.filter((y) => y.id !== x.id),
        '已删除记录',
      ) &&
      x.id === draft.id
    )
      close()
  }
  const reset = () => {
    setFilter('')
    setQ('')
  }
  const options = (list: string[]) =>
    list.map((t) => <option key={t}>{t}</option>)
  return (
    <section className="pain-book">
      <header className="pain-head">
        <div>
          <h1>
            痛点本 <span>{items.length} 条</span>
          </h1>
          <p>记下最近一次麻烦，看看哪些问题值得反复追问。</p>
        </div>
        <button type="button" className="pain-cta" onClick={() => edit()}>
          <Plus size={17} />
          记一条
        </button>
      </header>
      <div className={'pain-layout' + (opened ? ' pain-open' : '')}>
        <form
          className="pain-editor"
          data-open={opened}
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
          autoComplete="off"
        >
          <div className="pain-flex">
            <h2>
              <Feather size={18} />
              {draft.id ? '编辑记录' : '新记录'}
            </h2>
            {(dirty || (opened && !!items.length)) && (
              <button
                type="button"
                className="pain-mini"
                aria-label="取消编辑"
                onClick={() => {
                  if (leave()) close()
                }}
              >
                <X size={17} />
              </button>
            )}
          </div>
          <label>
            <span className="pain-flex">
              发生了什么？<small>{draft.pain.length} / 1200</small>
            </span>
            <textarea
              ref={input}
              rows={3}
              name="pain"
              value={draft.pain}
              aria-required="true"
              maxLength={1200}
              onChange={(e) => change({ pain: e.target.value })}
              placeholder="上一次是在什么时候、做什么、卡在哪一步？"
            />
          </label>
          <div className="pain-pair">
            <label>
              发生频率
              <select
                name="frequency"
                value={draft.frequency || frequencies[0]}
                onChange={(e) => change({ frequency: e.target.value })}
              >
                {options(frequencies)}
              </select>
            </label>
            <label>
              跟进阶段
              <select
                name="stage"
                value={phase(draft)}
                onChange={(e) => change({ stage: e.target.value })}
              >
                {options(stages)}
              </select>
            </label>
          </div>
          {fields.map(([key, title, placeholder, max]) => (
            <label key={key}>
              {title}
              {key === 'note' ? (
                <textarea
                  rows={2}
                  name={key}
                  maxLength={max}
                  placeholder={placeholder}
                  value={draft[key] || ''}
                  onChange={(e) => change({ [key]: e.target.value })}
                />
              ) : (
                <input
                  name={key}
                  maxLength={max}
                  placeholder={placeholder}
                  value={draft[key] || ''}
                  onChange={(e) => change({ [key]: e.target.value })}
                />
              )}
            </label>
          ))}
          {error ? (
            <p className="pain-alert" role="alert">
              {error}
            </p>
          ) : (
            <small>仅描述场景，请勿填写姓名、联系方式、密钥或密码。</small>
          )}
          <button type="submit" className="pain-cta">
            <Check size={16} />
            {draft.id ? '保存修改' : '保存记录'}
          </button>
        </form>
        <div className="pain-list">
          {items.length === 0 ? (
            <article className="pain-sample">
              <div className="pain-flex">
                <span>
                  <Bookmark size={16} /> 记录示例
                </span>
                <small>未收录</small>
              </div>
              <h2>{sample.pain}</h2>
              <dl>
                <dt>发生频率</dt>
                <dd>{sample.frequency}</dd>
                <dt>目前做法</dt>
                <dd>{sample.workaround}</dd>
                <dt>实际代价</dt>
                <dd>{sample.loss}</dd>
              </dl>
              <button type="button" onClick={() => edit(sample)}>
                用这条示例试写 <ArrowRight size={16} />
              </button>
            </article>
          ) : (
            <>
              <div className="pain-tools">
                <label>
                  <Search size={16} />
                  <input
                    aria-label="搜索痛点"
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="查找问题、对象或笔记"
                  />
                </label>
                <select
                  aria-label="筛选阶段"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">全部阶段</option>
                  {options(stages)}
                </select>
                <select
                  aria-label="排列顺序"
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                >
                  {options(['最新记录', '验证优先'])}
                </select>
              </div>
              {order === '验证优先' && (
                <p className="pain-rule">
                  <ListFilter size={16} />
                  每周或每天发生、已有应对且记录过损失的问题优先。已验证和搁置的记录排在后面。
                </p>
              )}
              {!hits.length ? (
                <div className="pain-empty">
                  没有匹配的记录{' '}
                  <button type="button" onClick={reset}>
                    清除筛选
                  </button>
                </div>
              ) : (
                hits.map((x) => (
                  <article
                    className="pain-entry"
                    key={x.id}
                    data-edit={draft.id === x.id}
                  >
                    <div className="pain-meta">
                      <span>{phase(x)}</span>
                      {x.frequency && <span>{x.frequency}</span>}
                      <time dateTime={x.created}>
                        {new Date(x.created).toLocaleDateString('zh-CN')}
                      </time>
                    </div>
                    <h2>{x.pain}</h2>
                    <dl>
                      {fields.map(
                        ([k, title]) =>
                          x[k] && (
                            <div key={k}>
                              <dt>{title}</dt>
                              <dd>{x[k]}</dd>
                            </div>
                          ),
                      )}
                    </dl>
                    <div className="pain-flex pain-actions">
                      <small data-high={!priority(x)[0]}>
                        {priority(x)[1]}
                      </small>
                      <div>
                        <button
                          type="button"
                          className="pain-mini"
                          aria-label="删除记录"
                          title="删除"
                          onClick={() => remove(x)}
                        >
                          <Trash2 size={16} />
                        </button>
                        <button
                          type="button"
                          className="pain-mini"
                          aria-label="编辑记录"
                          title="编辑"
                          onClick={() => edit(x)}
                        >
                          <PenLine size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => research(x)}
                          title="带入问题、对象和可用资源"
                        >
                          带入研究 <ArrowRight size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
