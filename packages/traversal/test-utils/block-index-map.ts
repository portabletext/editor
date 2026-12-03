// Keep in sync with `packages/editor/src/internal-utils/block-index-map.ts`.
import {serializePath} from '../src/paths/serialize-path'

/**
 * A `Map<string, number>` keyed by serialized keyed paths (e.g.
 * `[_key=="b0"]`). `.get` and `.has` accept either a serialized path or a
 * bare `_key` so older consumers reading by `_key` keep working.
 */
export class BlockIndexMap extends Map<string, number> {
  // Paths that more than one node has. Any other path belongs to a single
  // node, so `transformBlockIndexMap` can re-derive its entries from that
  // node alone instead of scanning its siblings.
  readonly #repeatedPaths = new Set<string>()

  override get(key: string): number | undefined {
    if (key.startsWith('[_key==')) {
      return super.get(key)
    }
    return super.get(serializePath([{_key: key}]))
  }

  override has(key: string): boolean {
    if (key.startsWith('[_key==')) {
      return super.has(key)
    }
    return super.has(serializePath([{_key: key}]))
  }

  /**
   * Set `path` to `index` unless an earlier node already has the path, in
   * which case the path is marked as repeated and keeps its index.
   */
  add(path: string, index: number): void {
    if (super.has(path)) {
      this.#repeatedPaths.add(path)
      return
    }
    super.set(path, index)
  }

  isRepeated(path: string): boolean {
    return this.#repeatedPaths.has(path)
  }

  override delete(path: string): boolean {
    this.#repeatedPaths.delete(path)
    return super.delete(path)
  }

  override clear(): void {
    this.#repeatedPaths.clear()
    super.clear()
  }
}
