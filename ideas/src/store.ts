import { useState, useSyncExternalStore } from 'react'
import { validateLibrary } from './backup'
import type { DB, Update } from './types'

export function emptyDB(): DB {
  return {
    schemaVersion: 1,
    role: 'nocode',
    researches: [],
    versions: [],
    attempts: [],
    bookmarks: [],
    corrections: [],
  }
}

export type SyncState =
  'loading' | 'saved' | 'saving' | 'error' | 'conflict' | 'expired'

type Snapshot = {
  db: DB
  loaded: boolean
  temporary: false
  syncState: SyncState
  pending: boolean
  lastSaved: string | null
  errorStatus: number | null
}

function initial(): Snapshot {
  return {
    db: emptyDB(),
    loaded: false,
    temporary: false,
    syncState: 'loading',
    pending: false,
    lastSaved: null,
    errorStatus: null,
  }
}

// One instance per authenticated app. Only the server holds a durable copy.
export function createLibraryStore(host: Window) {
  const listeners = new Set<() => void>()
  let snapshot = initial()
  let revision = -1
  let reloading = false
  let active: AbortController | undefined
  let poll: number

  function warn(event: BeforeUnloadEvent) {
    event.preventDefault()
    event.returnValue = true
  }

  function publish(change: Partial<Snapshot>) {
    if (change.pending !== undefined && change.pending !== snapshot.pending) {
      if (change.pending) host.addEventListener('beforeunload', warn)
      else host.removeEventListener('beforeunload', warn)
    }
    snapshot = { ...snapshot, ...change }
    for (const notify of listeners) notify()
  }

  function cancel() {
    active?.abort()
    active = undefined
  }

  function clear() {
    cancel()
    revision = -1
    reloading = false
    publish({ ...initial(), syncState: 'expired' })
  }

  async function sync() {
    if (active || !listeners.size) return
    const request = new AbortController()
    active = request
    const { db, loaded, pending } = snapshot
    const write = pending && !reloading
    const revalidate = loaded && !pending && !reloading
    if (write) {
      if (snapshot.syncState !== 'saving')
        publish({ syncState: 'saving', loaded: true, errorStatus: null })
    } else if (!loaded || pending || snapshot.syncState === 'error') {
      // A confirmed reload keeps the unsaved copy until the GET succeeds.
      publish({
        syncState: 'loading',
        loaded: loaded && !pending,
        errorStatus: null,
      })
    }
    try {
      const response = await host.fetch('/api/library', {
        method: write ? 'PUT' : 'GET',
        mode: 'same-origin',
        credentials: 'same-origin',
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(30000)]),
        headers: write
          ? { 'Content-Type': 'application/json' }
          : revalidate
            ? { 'If-None-Match': '"' + revision + '"' }
            : undefined,
        body: write ? JSON.stringify({ revision, db }) : undefined,
      })
      if (active !== request) return
      if (response.status === 304 && revalidate) {
        if (snapshot.syncState !== 'saved') publish({ syncState: 'saved' })
        return
      }
      if (response.status === 401) {
        if (pending) publish({ syncState: 'expired', loaded: false })
        else clear()
        return
      }
      if (response.status === 409 && write) {
        publish({ syncState: 'conflict' })
        return
      }
      if (!response.ok) {
        publish({
          syncState: 'error',
          loaded: revision >= 0,
          errorStatus: response.status,
        })
        return
      }
      const result = await response.json()
      if (active !== request) return
      if (
        !Number.isSafeInteger(result.revision) ||
        result.revision < 0 ||
        result.revision < revision ||
        (write && result.revision === revision) ||
        (typeof result.updatedAt !== 'string' &&
          (write || result.updatedAt !== null))
      )
        throw new Error('云端版本信息无效')

      if (
        revalidate &&
        result.revision === revision &&
        snapshot.syncState === 'saved'
      )
        return
      const next = write ? db : validateLibrary(result.db)
      revision = result.revision
      if (write && snapshot.db !== db) {
        // Another edit arrived during this PUT. Only the revision advances.
        publish({ lastSaved: result.updatedAt })
      } else {
        reloading = false
        publish({
          db: next,
          loaded: true,
          pending: false,
          syncState: 'saved',
          lastSaved: result.updatedAt,
        })
      }
    } catch {
      if (active === request)
        publish({ syncState: 'error', loaded: revision >= 0 })
    } finally {
      if (active === request) {
        active = undefined
        if (snapshot.syncState === 'saving') void sync()
      }
    }
  }

  function retry() {
    if (snapshot.syncState === 'expired' || snapshot.syncState === 'conflict')
      return
    void sync()
  }

  function refresh() {
    if (host.document.visibilityState !== 'visible') return
    const status = snapshot.errorStatus
    if (status && status < 500 && status !== 408 && status !== 429) return
    retry()
  }

  function reload() {
    if (active || snapshot.syncState === 'expired') return
    // If this read fails, a retry must still fetch, never submit discarded edits.
    reloading = true
    void sync()
  }

  function resume() {
    if (snapshot.syncState === 'expired') void sync()
  }

  const update: Update = (fn) => {
    if (!snapshot.loaded || !listeners.size) return
    const db = structuredClone(snapshot.db)
    fn(db)
    // Retire stale reads. An in-flight write must finish before the next PUT.
    if (snapshot.syncState !== 'saving') cancel()
    reloading = false
    publish({
      db,
      pending: true,
      syncState: snapshot.syncState === 'conflict' ? 'conflict' : 'saving',
      errorStatus: null,
    })
    retry()
  }

  function subscribe(notify: () => void) {
    listeners.add(notify)
    if (listeners.size === 1) {
      if (snapshot.pending) host.addEventListener('beforeunload', warn)
      host.addEventListener('focus', refresh)
      host.addEventListener('online', refresh)
      host.addEventListener('pageshow', refresh)
      host.document.addEventListener('visibilitychange', refresh)
      poll = host.setInterval(refresh, 20000)
      retry()
    }
    return () => {
      listeners.delete(notify)
      if (listeners.size) return
      cancel()
      host.clearInterval(poll)
      host.removeEventListener('beforeunload', warn)
      host.removeEventListener('focus', refresh)
      host.removeEventListener('online', refresh)
      host.removeEventListener('pageshow', refresh)
      host.document.removeEventListener('visibilitychange', refresh)
    }
  }

  return {
    subscribe,
    getSnapshot: () => snapshot,
    update,
    retry,
    reload,
    resume,
    clear,
  }
}

export function useLibrary() {
  const [store] = useState(() => createLibraryStore(window))
  const { subscribe, getSnapshot, ...actions } = store
  return { ...useSyncExternalStore(subscribe, getSnapshot), ...actions }
}
