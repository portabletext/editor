import type {Json} from 'thumbjar/page'
import {safeParse, safeStringify} from '../../src/internal-utils/safe-json.ts'

/** The editor's value and selection are plain data whose types lack the index signature `Json` asks for. */
export function toJson(value: unknown): Json {
  return safeParse(safeStringify(value ?? null)) as Json
}
