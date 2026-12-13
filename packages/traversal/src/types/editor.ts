// Keep in sync with `packages/editor/src/types/editor.ts`.
import type {Path} from './paths'

/** @public */
export type EditorSelectionPoint = {
  readonly path: Path
  readonly offset: number
}
/** @public */
export type EditorSelection = {
  readonly anchor: EditorSelectionPoint
  readonly focus: EditorSelectionPoint
  readonly backward?: boolean
} | null
