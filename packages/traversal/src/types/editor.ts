// Keep in sync with `packages/editor/src/types/editor.ts`.
import type {Path} from './paths'

/** @public */
export type EditorSelectionPoint = {path: Path; offset: number}
/** @public */
export type EditorSelection = {
  anchor: EditorSelectionPoint
  focus: EditorSelectionPoint
  backward?: boolean
} | null
