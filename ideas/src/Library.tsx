import { preview } from './Workspace'
import { BackupPanel } from './BackupPanel'
import { useState } from 'react'
import labels from '../data/labels.zh-CN.json'
import { Bookmark, Download, Trash2, Pencil, FolderOpen } from 'lucide-react'
import { caseOf, pathOf, toggle } from './model'
import { markdown } from './Detail'
import { dateLabel, saveFile } from './utils'
import type { DB, Update } from './types'
export function Library({
  db,
  update,
  go,
  notify,
}: {
  db: DB
  update: Update
  go: (p: string, edit?: string) => void
  notify: (s: string) => void
}) {
  const [q, setQ] = useState(''),
    [view, setView] = useState(0)
  const rows = [
    db.bookmarks.map((x) => ({
      id: x.targetId,
      target: x.targetId,
      note: '收藏于 ' + dateLabel(x.createdAt),
      del: (d: DB) => toggle(d, x.targetId),
    })),
    db.researches.map((x) => ({
      id: x.id,
      target: x.currentVersionId,
      note:
        db.versions
          .find((v) => v.id === x.currentVersionId)
          ?.evidence.find((e) => e.id === 'question')?.note || x.question,
      del: (d: DB) => {
        const ids = d.versions
          .filter((v) => v.researchId === x.id)
          .map((v) => v.id)
        d.researches = d.researches.filter((r) => r.id !== x.id)
        d.versions = d.versions.filter((v) => !ids.includes(v.id))
        d.attempts = d.attempts.filter((a) => !ids.includes(a.versionId))
        d.bookmarks = d.bookmarks.filter((a) => !ids.includes(a.targetId))
        d.corrections = d.corrections.filter((a) => !ids.includes(a.versionId))
      },
    })),
    db.attempts.map((x) => ({
      id: x.id,
      target: x.versionId,
      note:
        labels.roles[x.role] +
        ' · ' +
        (x.artifact.trim() ? x.decision : '草稿') +
        ' · ' +
        dateLabel(x.updatedAt) +
        '\n' +
        [x.artifact, x.observation].filter(Boolean).join('\n'),
      del: (d: DB) => {
        d.attempts = d.attempts.filter((r) => r.id !== x.id)
      },
    })),
    db.corrections.map((x) => ({
      id: x.id,
      target: x.versionId,
      note:
        '来源 ' +
        x.sourceId +
        ' · ' +
        x.reason +
        ' · ' +
        dateLabel(x.createdAt),
      del: (d: DB) => {
        d.corrections = d.corrections.filter((r) => r.id !== x.id)
      },
    })),
  ]
  const list = rows[view]
    .map((x) => ({ ...x, c: caseOf(db, x.target) }))
    .filter((x) =>
      [x.c?.name, x.c?.question, x.note]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
    )
  return (
    <main className="narrow st-library">
      <h1>我的资料</h1>
      <p className="muted">
        {preview
          ? '本机预览资料独立保存。可以导出备份，之后再导入私人空间。'
          : '换设备时，登录同一私人空间即可查看已同步的资料。'}
      </p>

      <input
        type="search"
        placeholder="搜索标题或记录"
        aria-label="搜索我的资料"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="row tabs">
        {['收藏', '研究草稿', '实验记录', '我的勘误'].map((l, i) => (
          <button key={i} aria-pressed={view === i} onClick={() => setView(i)}>
            {l} {rows[i].length}
          </button>
        ))}
      </div>
      {!list.length && (
        <div className="panel empty">
          {q ? (
            <>
              <FolderOpen size={30} />
              <p>没有符合条件的资料</p>
              <button onClick={() => setQ('')}>清除搜索</button>
            </>
          ) : (
            <>
              <div className="st-stack" aria-hidden="true">
                {['hackertube', 'llm-wiki', 'fly-pieter'].map((slug) => (
                  <img key={slug} src={'/art/' + slug + '.svg'} alt="" />
                ))}
              </div>
              <h2>
                {
                  [
                    '想再看的项目，留在这里',
                    '还没有研究草稿',
                    '试过的方法，记下结果',
                    '发现资料有误？',
                  ][view]
                }
              </h2>
              <p>
                {
                  [
                    '在项目上点收藏，就能随时回来继续看。',
                    '输入链接、项目名或一句话，保存第一条线索。',
                    '选择一个项目，记录你的产物和真实反馈。',
                    '核对来源后标记勘误，方便日后回看。',
                  ][view]
                }
              </p>
              <button
                className="primary"
                onClick={() =>
                  go(['/', '/research', '/lab', '/evidence'][view])
                }
              >
                {['去发现案例', '开始研究', '去做实验', '打开证据库'][view]}
              </button>
            </>
          )}
        </div>
      )}
      {list.map((x) => (
        <div className="panel st-entry" key={x.id}>
          {x.target.startsWith('seed/') && x.c && (
            <img src={'/art/' + x.c.slug + '.svg'} alt="" />
          )}
          <button
            className="plain titleLink"
            onClick={() => go(pathOf(x.target))}
          >
            {x.c?.name || '待核线索'} · {x.c?.question || x.note}
          </button>
          <p className="pre muted">
            {view === 1
              ? (x.c ? '私人草稿，待复核' : '尚缺公开证据') +
                ' · ' +
                dateLabel(db.versions.find((v) => v.id === x.target)!.createdAt)
              : x.note}
          </p>
          <div className="row">
            {view === 2 && (
              <button onClick={() => go(pathOf(x.target), x.id)}>
                <Pencil size={16} />
                修改记录
              </button>
            )}
            {x.c && (
              <button
                onClick={() => {
                  if (
                    x.c &&
                    confirm(
                      '导出内容可能包含私人材料，请在分享前检查。继续导出？',
                    )
                  )
                    saveFile(
                      x.c.slug + '.md',
                      markdown(
                        x.c,
                        x.target,
                        db.attempts.filter(
                          (a) =>
                            a.versionId === x.target &&
                            (view !== 2 || a.id === x.id),
                        ),
                      ),
                    )
                }}
              >
                <Download size={16} />
                导出 Markdown
              </button>
            )}
            <button
              onClick={() => {
                if (
                  confirm(
                    view === 1
                      ? '确定删除该研究及其全部版本、收藏和实验记录？'
                      : '确定删除这条资料？',
                  )
                ) {
                  update(x.del)
                  notify('已删除')
                }
              }}
            >
              <Trash2 size={16} />
              删除
            </button>
          </div>
        </div>
      ))}
      <div className="st-backups">
        <BackupPanel {...{ db, update, notify }} />
      </div>
    </main>
  )
}
