import { useRef, useState, type RefObject } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  FileUp,
  Paperclip,
  ScanSearch,
  X,
} from 'lucide-react'
import { seeds, seedId, pathOf } from './model'
import { match, fromLead, inputIssue } from './researchModel'
type Props = {
  modal: RefObject<HTMLDialogElement | null>
  value: string
  edit: (text: string) => void
  begin: (s: string, file?: File, material?: boolean) => boolean
  go: (p: string) => void
}
export function Composer({ modal, value, edit, begin, go }: Props) {
  const [material, asMaterial] = useState(false)
  const [audio, change] = useState<File>(),
    [error, fail] = useState(''),
    [dragging, drag] = useState(false),
    [reading, read] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null),
    picker = useRef<HTMLInputElement>(null)
  const hint = inputIssue(
      material ? { ...fromLead(''), text: value } : fromLead(value),
    ),
    matched = value.trim() && !hint ? match(value) : []
  const quick = ['hackertube', 'fly-pieter', 'llm-wiki'].map((slug) =>
    seeds.find((c) => c.slug === slug)!,
  )
  function submit() {
    if (hint || reading) return
    if (!begin(value, audio, material)) return
    modal.current?.close()
    asMaterial(false)
    change(undefined)
    edit('')
  }
  async function attach(f?: File) {
    if (!f || reading) return
    fail('')
    if (/\.(mp3|wav|m4a)$/i.test(f.name)) {
      if (f.size > 24000000) return fail('请选择小于 24 MB 的录音。')
      change(f)
    } else if (/\.(md|txt)$/i.test(f.name)) {
      if (f.size > 240000) return fail('文本过长，请截取要研究的部分。')
      read(true)
      try {
        const text = await f.text()
        if (!text.trim() || text.includes('\u0000'))
          return fail('没有读到文字，请选择 UTF-8 文本。')
        const next = [value, text].filter(Boolean).join('\n')
        if (next.length > 60000)
          return fail('合并后超过 6 万字，请选取重点内容。')
        edit(next)
        asMaterial(true)
      } catch {
        fail('文件读取失败，可以直接粘贴文字。')
      } finally {
        read(false)
      }
    } else return fail('支持 TXT、Markdown、M4A、MP3 和 WAV 文件。')
    field.current?.focus()
  }
  return (
    <dialog
      ref={modal}
      className="st-compose"
      aria-label="发起研究"
      onClose={() => {
        drag(false)
        fail('')
      }}
      onClick={(e) => {
        if (e.target === modal.current) modal.current.close()
      }}
    >
      <section>
        <div className="row between">
          <h2>
            <ScanSearch size={23} />
            发起研究
          </h2>
          <button
            aria-label="关闭研究窗口"
            className="st-icon"
            onClick={() => modal.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <div
          className={'st-drop' + (dragging ? ' st-drag' : '')}
          onDragOver={(e) => {
            e.preventDefault()
            drag(true)
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) drag(false)
          }}
          onDrop={(e) => {
            drag(false)
            if (e.dataTransfer.files.length) {
              e.preventDefault()
              if (e.dataTransfer.files.length > 1) fail('请一次拖入一个文件。')
              else void attach(e.dataTransfer.files[0])
            }
          }}
        >
          <textarea
            autoFocus
            ref={field}
            aria-label="研究内容"
            rows={4}
            readOnly={reading}
            placeholder="粘贴一个网址、访谈原文，或写下你听到的说法…"
            value={value}
            onChange={(e) => {
              edit(e.target.value)
              if (!e.target.value) asMaterial(false)
              fail('')
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault()
                submit()
              }
            }}
          />
          {material && <small>文件内容将带入「补充材料或转写」。</small>}
          {audio && (
            <button className="st-file" onClick={() => change(undefined)}>
              <AudioLines size={16} />
              {audio.name}
              <X size={14} />
            </button>
          )}
          <input
            hidden
            type="file"
            ref={picker}
            accept=".txt,.md,.wav,.mp3,.m4a"
            onChange={(e) => {
              void attach(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <div className="row between">
            <button
              className="plain"
              disabled={reading}
              onClick={() => picker.current?.click()}
            >
              <Paperclip size={17} />
              添加文本或录音
            </button>
            <button
              className="primary"
              disabled={!!hint || reading}
              onClick={submit}
            >
              进入研究台 <ArrowRight size={16} />
            </button>
          </div>
          {dragging && (
            <div className="st-drop-hint">
              <FileUp size={26} />
              松开添加文件
            </div>
          )}
        </div>
        {(error || hint) && (
          <p className="warn" role="alert">
            {error || hint}
          </p>
        )}
        <small>
          可拖入 TXT、MD 或录音文件。材料仅在本机读取，提交前请移除密钥。
        </small>
        {(!value.trim() || matched.length > 0) && (
          <div className="st-prompts">
            <b>{matched.length ? '已有项目，直接查看' : '试试这些问题'}</b>
            {(matched.length ? matched : quick).map((c) => (
              <button
                key={c.slug}
                onClick={() => {
                  if (matched.length) {
                    modal.current?.close()
                    go(pathOf(seedId(c)))
                  } else {
                    edit(c.name + ' · ' + c.question)
                    field.current?.focus()
                  }
                }}
              >
                <img src={'/art/' + c.slug + '.svg'} alt="" />
                <span>{matched.length ? c.name : c.question}</span>
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
        )}
      </section>
    </dialog>
  )
}
