import type { KeptChange, OutboxChange, OutboxStore } from './types'

// The device's outbox, which the pages and the service worker share
const DATABASE = 'feast-planner-outbox'
const CHANGES = 'shopping-list'

let opening: Promise<IDBDatabase> | undefined

// Opened once, and again after the browser closes it, as for a newer version
function openDatabase() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.addEventListener('upgradeneeded', () => {
      // Each change by a number, counting up, which keeps their order
      request.result.createObjectStore(CHANGES, {
        keyPath: 'id',
        autoIncrement: true,
      })
    })
    request.addEventListener('success', () => {
      const database = request.result
      database.addEventListener('versionchange', () => {
        database.close()
        opening = undefined
      })
      resolve(database)
    })
    request.addEventListener('error', () => {
      opening = undefined
      reject(request.error ?? new Error('The outbox couldn’t be opened'))
    })
  })
  return opening
}

// Does `work` with the changes, once it's done and kept
async function withChanges<T>(
  mode: IDBTransactionMode,
  work: (changes: IDBObjectStore) => IDBRequest<T>,
) {
  const database = await openDatabase()
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(CHANGES, mode)
    const request = work(transaction.objectStore(CHANGES))
    const failed = () =>
      reject(transaction.error ?? request.error ?? new Error('Not kept'))
    transaction.addEventListener('complete', () => resolve(request.result))
    transaction.addEventListener('error', failed)
    transaction.addEventListener('abort', failed)
  })
}

/** The outbox in IndexedDB, kept on the device until it's sent or cleared. */
const indexedDbOutbox: OutboxStore = {
  add: async change => {
    await withChanges('readwrite', changes => changes.add(change))
  },
  all: () =>
    withChanges(
      'readonly',
      changes => changes.getAll() as IDBRequest<OutboxChange[]>,
    ),
  remove: async id => {
    await withChanges('readwrite', changes => changes.delete(id))
  },
  clear: async () => {
    await withChanges('readwrite', changes => changes.clear())
  },
}

/** An outbox kept in memory, as for a browser without IndexedDB. */
export function memoryOutbox(): OutboxStore {
  let changes: OutboxChange[] = []
  let lastId = 0
  return {
    add: async (change: KeptChange) => {
      lastId += 1
      changes = [...changes, { ...change, id: lastId }]
    },
    all: async () => changes,
    remove: async id => {
      changes = changes.filter(change => change.id !== id)
    },
    clear: async () => {
      changes = []
    },
  }
}

// For this visit only, where the browser has no IndexedDB
let inMemory: OutboxStore | undefined

/**
 * Where this page, or the worker, keeps the outbox: in IndexedDB, which
 * they share, or in memory where there's none.
 */
export function outboxStore(): OutboxStore {
  if ('indexedDB' in globalThis) return indexedDbOutbox
  inMemory ??= memoryOutbox()
  return inMemory
}
