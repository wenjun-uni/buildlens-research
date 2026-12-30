import { preview as localDemo } from './Workspace'
import { useState, useRef } from 'react'
import { Download, Upload } from 'lucide-react'
import { exportBackup, previewBackup } from './backup'
import { emptyDB } from './store'
import { saveFile } from './utils'
import type { DB, Update } from './types'
export function BackupPanel({
  db,
  update,
  notify,
}: {
  db: DB
  update: Update
  notify: (s: string) => void
}) {
  const file = useRef<HTMLInputElement>(null)
  const [error, setError] = useState(''),
    [preview, setPreview] = useState<{
      plan: ReturnType<typeof previewBackup>
      before: string
    }>()
  function backup() {
    try {
      if (
        confirm(
          '备份包含你保存的私人线索、草稿和记录，不含音频。请妥善保存，分享前检查内容。',
        )
      )
        saveFile(
          'BuildLens-' + new Date().toISOString().slice(0, 10) + '.json',
          exportBackup(db),
        )
    } catch (e) {
      setError((e as Error).message)
    }
  }
  async function pick(f: File) {
    setError('')
    setPreview(undefined)
    try {
      if (
        !/\.json$/i.test(f.name) ||
        (f.type && !['application/json', 'text/json'].includes(f.type)) ||
        f.size > 24 * 1024 * 1024
      )
        throw new Error('请选择不超过 24 MB 的 JSON 备份。')
      setPreview({
        plan: previewBackup(db, await f.text()),
        before: JSON.stringify(db),
      })
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <div className="backup">
      <div className="row">
        <button onClick={backup}>
          <Download size={16} />
          导出整库备份
        </button>
        <button onClick={() => file.current?.click()}>
          <Upload size={16} />
          恢复备份
        </button>
        <input
          type="file"
          hidden
          ref={file}
          accept=".json"
          onChange={(e) => {
            if (e.target.files?.[0]) pick(e.target.files[0])
            e.target.value = ''
          }}
        />
        <button
          className="plain"
          onClick={() => {
            if (
              confirm(
                localDemo
                  ? '将删除预览空间全部研究、实验、收藏、勘误、痛点和方案。确定清空？'
                  : '将删除云端所有研究、实验、收藏和勘误，以及全部痛点和方案，保留内置案例。请先备份。确定清空？',
              )
            ) {
              update((d) => {
                delete d.pains
                delete d.clips
                delete d.books
                Object.assign(d, emptyDB())
              })
              setPreview(undefined)
              notify('已清空私人资料')
            }
          }}
        >
          清空私人资料
        </button>
      </div>
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      {preview && (
        <div className="panel">
          <h3>合并预览</h3>
          <p>
            新增 {preview.plan.added} · 重复 {preview.plan.duplicates} · 冲突{' '}
            {preview.plan.conflicts}
          </p>
          <p>重复项跳过，冲突保留副本，已有记录不会被覆盖。</p>
          <div className="row">
            <button
              className="primary"
              onClick={() => {
                if (JSON.stringify(db) !== preview.before) {
                  setError('预览后资料库内容发生变化，请重新选择备份。')
                  setPreview(undefined)
                  return
                }
                update((d) => Object.assign(d, preview.plan.merged))
                setPreview(undefined)
                notify('合并完成')
              }}
            >
              确认合并
            </button>
            <button onClick={() => setPreview(undefined)}>取消</button>
          </div>
        </div>
      )}
    </div>
  )
}
