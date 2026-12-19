import {
  isSpan,
  isTextBlock,
  type PortableTextTextBlock,
} from '@portabletext/schema'
import {getNode, isKeyedSegment, pathEquals} from '@portabletext/traversal'
import {withoutStepDelivery} from '../engine/core/step-channel'
import {withoutNormalizing} from '../engine/editor/normalize'
import type {Node} from '../engine/interfaces/node'
import type {InsertOperation} from '../engine/interfaces/operation'
import type {Path} from '../engine/interfaces/path'
import type {Point} from '../engine/interfaces/point'
import {isBackwardRange} from '../engine/range/is-backward-range'
import {resolveRangeAffinities} from '../engine/range/resolve-range-affinities'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import {applySelect} from './apply-selection'

/**
 * Split a node at the given path and position using only patch-compliant
 * operations.
 *
 * A text block splits by moving its trailing children into a new block. A
 * span splits as text (remove.text + insert), and because those pieces
 * would map refs as a removal, all active refs are pre-transformed with
 * split semantics and the pieces are applied without mapping refs through
 * their steps.
 */
export function applySplitNode(
  editor: PortableTextEditorEngine,
  path: Path,
  position: number,
): void {
  const nodeEntry = getNode(editor.snapshot, path)

  if (!nodeEntry) {
    return
  }

  const node = nodeEntry.node

  if (isTextBlock({schema: editor.snapshot.context.schema}, node)) {
    splitBlock(editor, path, node, position)
    return
  }

  if (!isSpan({schema: editor.snapshot.context.schema}, node)) {
    return
  }

  const newKey = editor.snapshot.context.keyGenerator()

  // Pre-transform all refs with split semantics
  for (const ref of editor.pathRefs) {
    const current = ref.current
    if (current) {
      ref.current = transformPathForSplit(
        current,
        path,
        newKey,
        ref.affinity ?? 'forward',
      )
    }
  }
  for (const ref of editor.pointRefs) {
    const current = ref.current
    if (current) {
      ref.current = transformPointForSplit(
        current,
        path,
        position,
        newKey,
        ref.affinity ?? 'forward',
      )
    }
  }
  for (const ref of editor.rangeRefs) {
    const current = ref.current
    if (current) {
      const [anchorAffinity, focusAffinity] = resolveRangeAffinities(
        current,
        editor.snapshot.context,
        ref.affinity,
      )
      const anchor = transformPointForSplit(
        current.anchor,
        path,
        position,
        newKey,
        anchorAffinity ?? 'forward',
      )
      const focus = transformPointForSplit(
        current.focus,
        path,
        position,
        newKey,
        focusAffinity ?? 'forward',
      )
      if (anchor && focus) {
        ref.current = {anchor, focus}
      } else {
        ref.current = null
        ref.unref()
      }
    }
  }

  let splitSelection = editor.snapshot.context.selection
  if (editor.snapshot.context.selection) {
    const anchor = transformPointForSplit(
      editor.snapshot.context.selection.anchor,
      path,
      position,
      newKey,
      'forward',
    )
    const focus = transformPointForSplit(
      editor.snapshot.context.selection.focus,
      path,
      position,
      newKey,
      'forward',
    )
    if (anchor && focus) {
      splitSelection = {
        anchor,
        focus,
        backward: isBackwardRange({anchor, focus}, editor.snapshot.context),
      }
    }
  }

  withoutNormalizing(editor, () => {
    // Text moving between spans has no step that maps its offsets yet.
    withoutStepDelivery(editor, () => {
      const {text: _text, ...properties} = node
      const afterText = node.text.slice(position)
      const newNode = {...properties, _key: newKey, text: afterText} as Node
      if (afterText.length > 0) {
        editor.apply({
          type: 'remove.text',
          path,
          offset: position,
          text: afterText,
        })
      }
      editor.apply({
        type: 'insert',
        path,
        node: newNode,
        position: 'after',
      })
    })
  })

  if (splitSelection) {
    const decoratorState = editor.snapshot.decoratorState
    applySelect(editor, splitSelection)
    editor.snapshot.decoratorState = decoratorState
  }
}

/**
 * Split a text block before child `position`: insert a copy of the block
 * with no children after it, then move the children from `position` on
 * into the copy, in order. Positions in the moved children follow them.
 */
function splitBlock(
  editor: PortableTextEditorEngine,
  path: Path,
  block: PortableTextTextBlock,
  position: number,
): void {
  const {children, ...properties} = block
  const insert: InsertOperation = {
    type: 'insert',
    path,
    node: {
      ...properties,
      _key: editor.snapshot.context.keyGenerator(),
      children: [],
    } as Node,
    position: 'after',
  }

  withoutNormalizing(editor, () => {
    editor.apply(insert)

    // Each move takes the child at `position`, so the next one slides
    // into its place.
    for (let index = position; index < children.length; index++) {
      const movedCount = index - position
      const newChildrenPath = [
        ...path.slice(0, -1),
        {_key: insert.node._key},
        'children',
      ]

      editor.apply({
        type: 'move',
        from: [...path, 'children', position],
        position: movedCount === 0 ? 'before' : 'after',
        path: [...newChildrenPath, Math.max(movedCount - 1, 0)],
      })
    }
  })
}

/**
 * Transform a path for a span split with keyed paths: the split span's own
 * path moves to the new span under forward affinity.
 */
function transformPathForSplit(
  path: Path,
  splitPath: Path,
  newKey: string,
  affinity: 'forward' | 'backward' = 'forward',
): Path | null {
  if (!pathEquals(splitPath, path) || affinity !== 'forward') {
    return path
  }

  const p = [...path]
  for (let i = p.length - 1; i >= 0; i--) {
    if (isKeyedSegment(p[i])) {
      p[i] = {_key: newKey}
      break
    }
  }

  return p
}

/**
 * Transform a point for a span split with keyed paths.
 *
 * If the point is in the split span at or after the split position, it
 * moves into the new span with an adjusted offset.
 */
function transformPointForSplit(
  point: Point,
  splitPath: Path,
  position: number,
  newKey: string,
  affinity: 'forward' | 'backward' = 'forward',
): Point | null {
  const {path, offset} = point

  if (
    pathEquals(splitPath, path) &&
    (position < offset || (position === offset && affinity === 'forward'))
  ) {
    return {
      path: transformPathForSplit(path, splitPath, newKey, 'forward')!,
      offset: offset - position,
    }
  }

  return point
}
