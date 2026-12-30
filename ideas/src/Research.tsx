import { preview as isDemo } from './Workspace'
import { DraftPreview } from './DraftPreview'
import { Online, type Caps } from './Online'
import { AudioClip } from './AudioClip'
import { useState, useRef } from 'react'
import {
  ArrowRight,
  Save,
  ClipboardCopy,
  FileDown,
  CheckCircle2,
  FileJson,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import type { Case, DB, Update, Version } from './types'
import { seedId, pathOf, caseOf, seeds } from './model'
import {
  match,
  inputIssue,
  task,
  readDraft,
  saveVersion,
  type Input,
} from './researchModel'
import { copyText, redact, saveFile, hideKeys } from './utils'
import './research.css'
export function Research({
  unsaved,
  caps,
  settings,
  active,
  db,
  update,
  initial,
  go,
  notify,
}: {
  unsaved: { current: boolean }
  caps: Caps
  settings: () => void
  active: boolean
  db: DB
  update: Update
  initial: Input
  go: (path: string) => void
  notify: (s: string) => void
}) {
  const [input, set] = useState(initial),
    [draft, write] = useState(''),
    [preview, show] = useState<Case>(),
    [error, fail] = useState(''),
    [instructions, edit] = useState<string>(),
    [check, confirm] = useState(false)
  const [selected, choose] = useState('')
  const [cycle, reset] = useState(0)
  const file = useRef<HTMLInputElement>(null)
  const { project, question, text } = input
  const issue = inputIssue(input),
    empty = !(project.trim() || question.trim() || text.trim())
  const candidates = issue
    ? []
    : match(project.trim() || question.trim() || text.slice(0, 150))
  const ambiguous = candidates.length > 1 && !selected
  const baseId =
    input.baseId ||
    selected ||
    (candidates.length === 1 ? seedId(candidates[0]) : '')
  const previous = caseOf(db, baseId)
  const actual = { ...input, baseId }
  function change(delta: Partial<Input>) {
    unsaved.current = true
    set({ ...input, ...delta })
    edit(undefined)
    confirm(false)
    if ('project' in delta) choose('')
  }
  function save(c?: Case, online?: Version, source = actual) {
    if (!online && (issue || ambiguous)) return
    if (
      source.baseId &&
      !source.baseId.startsWith('seed/') &&
      !db.versions.some((v) => v.id === source.baseId)
    ) {
      notify('原版本已被删除，本次保存为独立研究')
      source = { ...source, baseId: '' }
    }
    let id = ''
    update((d) => {
      id = saveVersion(d, source, c, online)
    })
    notify(c || online?.case ? '已加入研究草稿' : '已添加线索，尚待核查')
    unsaved.current = false
    go(pathOf(id))
  }
  function validate() {
    try {
      const c = readDraft(draft)
      show(c)
      confirm(false)
      fail('')
    } catch (e) {
      fail((e as Error).message)
      show(undefined)
    }
  }
  const external = () =>
    edit(
      redact(
        task({
          ...actual,
          project:
            selected && previous
              ? previous.name + '（' + project + '）'
              : project,
        }),
      ),
    )
  return (
    <section
      onChangeCapture={() => {
        unsaved.current = true
      }}
      role={active ? 'main' : undefined}
      className="narrow research"
    >
      <div className="row between">
        <h1>研究一条线索</h1>
        <button
          className="plain blue"
          onClick={() => {
            if (
              (empty && !draft) ||
              window.confirm('清除本页未保存的输入，开始另一项研究？')
            ) {
              unsaved.current = false
              reset((x) => x + 1)
              set({ project: '', text: '', baseId: '', question: '' })
              choose('')
              write('')
              fail('')
              edit(undefined)
              show(undefined)
            }
          }}
        >
          <Plus size={17} />
          新研究
        </button>
      </div>
      <p className="muted">
        输入时自动匹配已有案例。点「保存线索」后，可在我的资料里继续研究。
      </p>
      <div className="st-investigate">
        <section className="panel fields">
          {input.baseId && (
            <div className="hint">
              正在补充「{previous?.name || '私人线索'}
              」。保存后生成新版本，旧实验留在原版。
            </div>
          )}
          <label>
            项目、创作者或公开链接
            <input
              value={project}
              onChange={(e) => change({ project: e.target.value })}
              placeholder="例如 Karpathy、Fly Pieter 或 https://…"
            />
          </label>
          {candidates.length > 0 && (
            <div className="matches">
              <strong>
                {candidates.length > 1
                  ? '这位创作者有多个项目，请先选择'
                  : '找到已有研究'}
              </strong>
              <small> · 匹配案例不调用千问</small>
              {candidates.map((c) => (
                <div className="match" key={c.slug}>
                  <div>
                    <b>{c.name}</b> · {c.by}
                    <br />
                    <small>
                      {new URL(c.sources[0].url).hostname} · {c.checkedAt} 核对
                    </small>
                  </div>
                  <div className="row">
                    {candidates.length > 1 && (
                      <button
                        aria-pressed={selected === seedId(c)}
                        onClick={() => choose(seedId(c))}
                      >
                        {selected === seedId(c) ? '已选' : '选择'} {c.name}
                      </button>
                    )}
                    <button
                      className="plain blue"
                      onClick={() => go(pathOf(seedId(c)))}
                    >
                      打开已有研究
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              ))}
              {previous && <p>{previous.verdict.text}</p>}
              {text && (
                <small>
                  已有研究不含你的补充材料。保存线索或导入新草稿后可以对照。
                </small>
              )}
            </div>
          )}
          {/视频|抖音|小红书|转写|标题|douyin|weixin|xiaohongshu|youtu|bilibili|x\.com\//i.test(
            project + text + question,
          ) && (
            <div className="warn">
              没有读到视频正文。粘贴字幕、你听到的原话，或选择自己的录音。链接只算线索，外围报道不能证明视频原话。
            </div>
          )}
          {/^https?:/i.test(project) && !issue && (
            <small>
              输入链接时不会读取网页正文。
              {!isDemo && '确认联网核查后，公开链接将作为检索线索发给千问。'}
            </small>
          )}
          <label>
            最想核实的问题
            <input
              value={question}
              onChange={(e) => change({ question: e.target.value })}
              placeholder={
                previous?.question || '例如，“五天拿到首单”代表回款了吗？'
              }
            />
          </label>
          <AudioClip
            caps={caps}
            active={active}
            key={cycle}
            initialFile={input.file}
            notify={notify}
            append={(t) => {
              unsaved.current = true
              set((old) => ({
                ...old,
                text: [old.text, t].filter(Boolean).join('\n'),
              }))
              edit(undefined)
            }}
          />
          <label>
            补充材料或转写
            <textarea
              rows={4}
              value={text}
              onChange={(e) => change({ text: e.target.value })}
              placeholder="可按段粘贴多条材料。说话者的原话仍需要核实。"
            />
          </label>
          {issue && (
            <p role="alert" className="warn">
              {issue}
            </p>
          )}
          <div className="row between">
            <small>{text.length} / 60000 字 · 请勿输入账号和密钥</small>
            <button
              disabled={empty || !!issue || ambiguous}
              onClick={() => save()}
            >
              <Save size={16} />
              保存线索
            </button>
          </div>
        </section>
        <aside className="st-guide">
          {empty && !input.file ? (
            <>
              <h2>从一个问题开始</h2>
              {['fly-pieter', 'hackertube', 'genaipi']
                .map((slug) => seeds.find((c) => c.slug === slug)!)
                .map((c) => (
                  <button
                    key={c.slug}
                    onClick={() => {
                      change({ project: c.name, question: c.question })
                    }}
                  >
                    <img src={'/art/' + c.slug + '.svg'} alt="" />
                    <span>
                      <b>{c.name}</b>
                      {c.question}
                    </span>
                  </button>
                ))}
            </>
          ) : (
            <>
              <h2>线索检查</h2>
              {[
                [!!project.trim(), '项目或出处'],
                [!!question.trim(), '待核实的问题'],
                [!!text.trim(), '补充材料'],
              ].map(([valid, title]) => (
                <div className="st-check" key={String(title)}>
                  {valid ? <CheckCircle2 size={17} /> : <Plus size={17} />}
                  <b>{title}</b>
                  <small>{valid ? '已填写' : '可补充'}</small>
                </div>
              ))}
              {previous && (
                <button onClick={() => go(pathOf(baseId))}>
                  {baseId.startsWith('seed/') && (
                    <img src={'/art/' + previous.slug + '.svg'} alt="" />
                  )}
                  <span>
                    <b>{previous.name}</b>查看现有拆解 <ArrowRight size={14} />
                  </span>
                </button>
              )}
              <p>
                {ambiguous
                  ? '发现同名项目，请先选定一个。'
                  : issue
                    ? '请先处理输入提示。'
                    : text.trim()
                      ? '保留原文和出处，便于复核。填写材料不代表已核实。'
                      : '可以先保存线索，找到原文后再回来补充。'}
              </p>
            </>
          )}
          <div className="st-route">
            <b>更多研究方式</b>
            <button
              onClick={() =>
                document
                  .querySelector('#st-out')
                  ?.scrollIntoView({ block: 'start' })
              }
            >
              准备研究任务 <ArrowRight size={15} />
            </button>
            <button
              onClick={() =>
                document
                  .querySelector('#st-import')
                  ?.scrollIntoView({ block: 'start' })
              }
            >
              导入研究草稿 <ArrowRight size={15} />
            </button>
          </div>
        </aside>
      </div>
      {!isDemo && !caps.research && caps.provider === 'qwen' && (
        <section className="cn-access">
          <div>
            <b>千问联网研究</b>
            <small>
              连接后可检索中英文来源、生成 12
              维草稿和转写录音。研究和转写分别确认，费用由阿里云百炼按用量收取。
            </small>
          </div>
          <button onClick={settings}>连接千问</button>
        </section>
      )}
      <Online
        key={cycle}
        caps={caps}
        input={actual}
        role={db.role}
        disabled={!active || ambiguous}
        save={(v, i) => save(v.case, v, i)}
      />
      <section className="panel" id="st-out">
        <h2>交给自己的 AI</h2>
        <p className="muted">
          当前可查看已有案例，或复制研究任务交给自己的
          AI。需自行在外部执行，复制不会启动研究。
        </p>
        {instructions === undefined ? (
          <button
            className="primary"
            disabled={!!issue || ambiguous}
            onClick={external}
          >
            编辑研究任务
            <ArrowRight size={16} />
          </button>
        ) : (
          <>
            <p className="hint">
              附完整 Schema 与独立格式示例。复制前请检查并删除私人材料。
            </p>
            <textarea
              aria-label="研究任务"
              rows={9}
              value={instructions}
              onChange={(e) => edit(e.target.value)}
            />
            <div className="row">
              <button
                className="primary"
                onClick={() => copyText(hideKeys(instructions), notify)}
              >
                <ClipboardCopy size={16} />
                复制研究任务
              </button>
              <button
                onClick={() =>
                  saveFile('BuildLens-研究任务.txt', hideKeys(instructions))
                }
              >
                <FileDown size={16} />
                下载任务
              </button>
            </div>
          </>
        )}
      </section>
      <section className="panel" id="st-import">
        <h2>导入外部草稿</h2>
        <p className="muted">
          粘贴助手返回的单个案例 JSON。没有公开依据时，请直接保存线索。
        </p>
        <textarea
          aria-label="外部草稿 JSON"
          rows={5}
          spellCheck={false}
          value={draft}
          onChange={(e) => {
            write(e.target.value)
            show(undefined)
            fail('')
          }}
          placeholder={'{ "schemaVersion": 1, … }'}
        />
        <input
          type="file"
          hidden
          ref={file}
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            if (
              f.size > 512 * 1024 ||
              !f.name.toLowerCase().endsWith('.json') ||
              (f.type && !['application/json', 'text/json'].includes(f.type))
            ) {
              fail('请选择 512 KB 以内的 JSON 文件。')
              return
            }
            try {
              write(await f.text())
              show(undefined)
              fail('')
            } catch {
              fail('未能读取文件，仍可粘贴 JSON。')
            }
          }}
        />
        {error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
        <div className="row">
          <button
            disabled={!draft.trim()}
            className="primary"
            onClick={validate}
          >
            <ShieldCheck size={17} />
            校验并预览
          </button>
          <button onClick={() => file.current?.click()}>
            <FileJson size={17} />
            选择 JSON 文件
          </button>
        </div>
        {preview && (
          <div className="preview">
            <div className="row blue">
              <CheckCircle2 size={18} />
              结构通过 · 外部草稿，待复核
            </div>
            <DraftPreview draft={preview} role={db.role} />
            {preview.sources.map((s) => (
              <p key={s.id}>
                <a target="_blank" rel="noopener noreferrer" href={s.url}>
                  {s.id} · {s.name} ↗
                </a>
                　{s.at}
              </p>
            ))}
            <details>
              <summary>查看草稿 JSON</summary>
              <pre className="pre">{JSON.stringify(preview, null, 2)}</pre>
            </details>
            <label>
              <input
                type="checkbox"
                checked={check}
                onChange={(e) => confirm(e.target.checked)}
              />{' '}
              我已查看来源清单，了解结构校验无法证明内容属实。
              {baseId ? '保存为本次研究的新版本。' : ''}
            </label>
            <button
              disabled={!check || !!issue || ambiguous}
              className="primary"
              onClick={() => save(preview)}
            >
              保存私人草稿
            </button>
          </div>
        )}
      </section>
    </section>
  )
}
