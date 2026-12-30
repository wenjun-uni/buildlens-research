import {
  createCipheriv,
  createDecipheriv,
  createSecretKey,
  randomBytes,
} from 'node:crypto'
import { chmodSync, closeSync, lstatSync, mkdirSync, openSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { validateLibrary } from '../src/backup'
import type { DB } from '../src/types'

export class CloudInputError extends Error {}

const initial: DB = {
  schemaVersion: 1,
  role: 'nocode',
  researches: [],
  versions: [],
  attempts: [],
  bookmarks: [],
  corrections: [],
}
const keyContext = 'buildlens:qwen:v1'
const libraryContext = (revision: number) => 'buildlens:library:v1:' + revision

export function validKey(key: string) {
  return (
    typeof key === 'string' &&
    (key === '' ||
      /^sk-[A-Za-z0-9_-]{12,240}$/.test(key) ||
      (key.length >= 15 &&
        key.length <= 512 &&
        /^sk-ws-[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+$/.test(key)))
  )
}

function storageError(): never {
  throw new Error('云端资料无法读取，请检查存储和主密钥。')
}

export class CloudData {
  readonly #sql: DatabaseSync
  readonly #master: ReturnType<typeof createSecretKey>

  constructor(dir: string, master: Buffer) {
    if (!Buffer.isBuffer(master) || master.length !== 32) storageError()
    this.#master = createSecretKey(master)
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    if (!lstatSync(dir).isDirectory()) storageError()
    chmodSync(dir, 0o700)
    const filename = join(dir, 'buildlens.sqlite')
    const existing = lstatSync(filename, { throwIfNoEntry: false })
    if (existing) {
      if (!existing.isFile() || existing.nlink !== 1 || !existing.size)
        storageError()
      chmodSync(filename, 0o600)
    } else {
      closeSync(openSync(filename, 'wx', 0o600))
    }

    this.#sql = new DatabaseSync(filename, { timeout: 5000 })
    try {
      this.#sql.exec('PRAGMA trusted_schema = OFF; PRAGMA secure_delete = ON')
      if (!existing) {
        // Even an untouched workspace authenticates both encrypted fields.
        // Never silently reinitialize an existing database with missing rows.
        this.#sql.exec(`BEGIN IMMEDIATE;
          CREATE TABLE workspace (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            revision INTEGER NOT NULL CHECK (revision >= 0),
            library BLOB NOT NULL,
            qwen BLOB NOT NULL
          ) STRICT`)
        this.#sql
          .prepare('INSERT INTO workspace VALUES (1, 0, ?, ?)')
          .run(
            this.#seal(
              libraryContext(0),
              JSON.stringify({ db: initial, updatedAt: null }),
            ),
            this.#seal(keyContext, ''),
          )
        this.#sql.exec('COMMIT')
      } else {
        this.read()
        this.getKey()
      }
    } catch {
      this.close()
      storageError()
    }
  }

  // Each sealed value is nonce (12 bytes), ciphertext, GCM tag (16 bytes).
  #seal(context: string, value: string) {
    const nonce = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', this.#master, nonce)
    cipher.setAAD(Buffer.from(context))
    return Buffer.concat([
      nonce,
      cipher.update(value, 'utf8'),
      cipher.final(),
      cipher.getAuthTag(),
    ])
  }

  #open(context: string, data: unknown) {
    if (!(data instanceof Uint8Array) || data.length < 28) storageError()
    try {
      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.#master,
        data.subarray(0, 12),
      )
      decipher.setAAD(Buffer.from(context))
      decipher.setAuthTag(data.subarray(-16))
      return Buffer.concat([
        decipher.update(data.subarray(12, -16)),
        decipher.final(),
      ]).toString('utf8')
    } catch {
      storageError()
    }
  }

  // Used solely for conditional GET. A full read authenticates this value.
  revision(): number {
    const row = this.#sql
      .prepare('SELECT revision FROM workspace WHERE id = 1')
      .get()
    if (!row || typeof row.revision !== 'number') storageError()
    return row.revision
  }

  read(): { revision: number; db: DB; updatedAt: string | null } {
    const row = this.#sql
      .prepare('SELECT revision, library FROM workspace WHERE id = 1')
      .get()
    if (!row || typeof row.revision !== 'number') storageError()
    const revision = row.revision
    try {
      const { db, updatedAt } = JSON.parse(
        this.#open(libraryContext(revision), row.library),
      )
      if (revision === 0 ? updatedAt !== null : typeof updatedAt !== 'string')
        storageError()
      return { revision, db: validateLibrary(db), updatedAt }
    } catch {
      storageError()
    }
  }

  write(revision: number, db: unknown) {
    if (
      !Number.isSafeInteger(revision) ||
      revision < 0 ||
      revision >= Number.MAX_SAFE_INTEGER
    )
      throw new CloudInputError('资料库版本号无效。')
    let data: DB
    try {
      data = validateLibrary(db)
    } catch {
      throw new CloudInputError(
        '资料库格式、大小或内容不符合要求，请检查链接和疑似凭据。',
      )
    }
    // Authenticate the old value before replacement. The SQL predicate also
    // protects against a second process advancing the revision after the read.
    if (this.read().revision !== revision) return null
    const updatedAt = new Date().toISOString()
    const next = revision + 1
    const sealed = this.#seal(
      libraryContext(next),
      JSON.stringify({ db: data, updatedAt }),
    )
    const result = this.#sql
      .prepare(
        'UPDATE workspace SET revision = ?, library = ? WHERE id = 1 AND revision = ?',
      )
      .run(next, sealed, revision)
    return result.changes === 1 ? { revision: next, updatedAt } : null
  }

  getKey(): string {
    const row = this.#sql
      .prepare('SELECT qwen FROM workspace WHERE id = 1')
      .get()
    const key = this.#open(keyContext, row?.qwen)
    if (!validKey(key)) storageError()
    return key
  }

  setKey(key: string): void {
    if (!validKey(key))
      throw new CloudInputError('密钥格式有误，请确认是百炼 API Key。')
    this.getKey()
    const result = this.#sql
      .prepare('UPDATE workspace SET qwen = ? WHERE id = 1')
      .run(this.#seal(keyContext, key))
    if (result.changes !== 1) storageError()
  }

  close(): void {
    if (this.#sql.isOpen) this.#sql.close()
  }
}
