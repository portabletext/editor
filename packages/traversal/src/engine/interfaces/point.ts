// Keep in sync with `packages/editor/src/engine/interfaces/point.ts`.
import type {Path} from './path'

/**
 * `Point` objects refer to a specific location in a text node in the editor
 * document. Its path refers to the location of the node in the tree, and its
 * offset refers to the distance into the node's string of text. Points can
 * only refer to `Text` nodes.
 */

export interface Point {
  readonly path: Path
  readonly offset: number
}
