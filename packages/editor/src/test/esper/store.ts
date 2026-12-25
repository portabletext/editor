import {
  appendFileSync,
  closeSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
} from 'node:fs'
import {join, resolve, sep} from 'node:path'
import {safeStringify} from '../../internal-utils/safe-json.ts'

const reference = /^([0-9a-f]{24})\/([1-9]\d*)$/

export function storeDirectory(packageRoot: string) {
  if (!process.getuid) {
    throw new Error('requires a local POSIX /tmp')
  }
  const temporary = realpathSync('/tmp')
  const stats = lstatSync(temporary)
  if (stats.uid !== 0 || !(stats.mode & 0o1000)) {
    throw new Error('unsafe /tmp')
  }
  const store = join(temporary, `pte-esper-${process.getuid()}`)
  const repository = realpathSync(resolve(packageRoot, '../..'))
  if (store === repository || store.startsWith(repository + sep)) {
    throw new Error('store inside checkout')
  }
  return store
}

export class SessionWriter {
  #directory: string

  constructor(store: string, session: string) {
    if (!reference.test(`${session}/1`)) {
      throw new Error('invalid session')
    }
    mkdirSync(store, {recursive: true, mode: 0o700})
    checkPrivate(store)
    this.#directory = join(store, session)
    mkdirSync(this.#directory, {mode: 0o700})
  }

  write(cycle: number, record: object) {
    checkPrivate(this.#directory)
    const line = safeStringify(record)
    if (!line.startsWith('{')) {
      throw new Error('record is not JSON')
    }
    const path = join(this.#directory, `${cycle}.jsonl`)
    const start = 'type' in record && record.type === 'start'
    if (!start) {
      checkPrivate(path, true)
    }
    const descriptor = openSync(path, start ? 'wx' : 'a', 0o600)
    try {
      appendFileSync(descriptor, `${line}\n`)
    } finally {
      closeSync(descriptor)
    }
  }
}

export function readCycle(store: string, selection: string) {
  const match = reference.exec(selection)
  if (!match) {
    throw new Error('expected an explicit session/cycle')
  }
  checkPrivate(store)
  const directory = join(store, match[1]!)
  checkPrivate(directory)
  const path = join(directory, `${match[2]}.jsonl`)
  checkPrivate(path, true)
  return readFileSync(path, 'utf8')
}

function checkPrivate(path: string, file = false) {
  const stats = lstatSync(path)
  if (
    stats.uid !== process.getuid?.() ||
    (stats.mode & 0o077) !== 0 ||
    !(file ? stats.isFile() && stats.nlink === 1 : stats.isDirectory())
  ) {
    throw new Error('unsafe recording path')
  }
}
