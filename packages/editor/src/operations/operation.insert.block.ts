import {
  isSpan,
  isTextBlock,
  type PortableTextTextBlock,
  getSubSchema,
  type Schema,
} from '@portabletext/schema'
import {
  getAncestors,
  getEnclosingBlock,
  getNode,
  getParent,
  getPathSubSchema,
  getSibling,
  getSpan,
  getTextBlock,
  isKeyedSegment,
  pathEquals,
} from '@portabletext/traversal'
import {end as editorEnd} from '../engine/editor/end'
import {pathRef} from '../engine/editor/path-ref'
import {rangeRef} from '../engine/editor/range-ref'
import {start as editorStart} from '../engine/editor/start'
import type {Node} from '../engine/interfaces/node'
import type {InsertOperation} from '../engine/interfaces/operation'
import type {Path} from '../engine/interfaces/path'
import type {Point} from '../engine/interfaces/point'
import type {Range} from '../engine/interfaces/range'
import {parentPath} from '../engine/path/parent-path'
import {siblingPath} from '../engine/path/sibling-path'
import {pointEquals} from '../engine/point/point-equals'
import {isCollapsedRange} from '../engine/range/is-collapsed-range'
import {isExpandedRange} from '../engine/range/is-expanded-range'
import {rangeEdges} from '../engine/range/range-edges'
import {rangeEnd} from '../engine/range/range-end'
import {rangeStart} from '../engine/range/range-start'
import {applyInsertNodeAtPath} from '../internal-utils/apply-insert-node'
import {applyNodeProperties} from '../internal-utils/apply-node-properties'
import {applySelect, resolveSelection} from '../internal-utils/apply-selection'
import {applySplitNode} from '../internal-utils/apply-split-node'
import {deleteRange} from '../internal-utils/delete-range'
import {
  isDeepEqual,
  isEqualChildren,
  isEqualMarks,
} from '../internal-utils/equality'
import {resolveFieldPoint} from '../internal-utils/field-point'
import {toEngineBlock} from '../internal-utils/values'
import {
  collectDeclarations,
  getDeclarationsInScope,
} from '../schema/declarations-in-scope'
import {resolveContainerAt} from '../schema/resolve-container-at'
import type {EditorSelection} from '../types/editor'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import {parseBlock} from '../utils/parse-blocks'
import {isEmptyTextBlock} from '../utils/util.is-empty-text-block'
import type {
  OperationImplementation,
  OperationSnapshot,
} from './operation.types'

/**
 * Describes a concrete insertion strategy resolved from the operation's
 * inputs (editor value, current selection, block being inserted, placement).
 */
type InsertTarget =
  | {kind: 'empty-editor'}
  | {kind: 'before'; blockPath: Path}
  | {kind: 'after'; blockPath: Path}
  | {kind: 'replace'; blockPath: Path}
  | {kind: 'first-child'; insertAt: Path}
  | {kind: 'split-insert'; blockPath: Path; splitAt: Point}
  | {kind: 'fragment'; at: Point; endBlockPath: Path}
  | {kind: 'delete-then-insert'; range: Range; startBlockPath: Path}

export const insertBlockOperationImplementation: OperationImplementation<
  'insert.block'
> = ({snapshot, operation}) => {
  const {context} = snapshot
  const editor = operation.editor
  // When `placement` is `before` or `after`, the caller has already chosen
  // where the new block should land. Resolving `operation.at` would descend
  // block-level paths to leaves, which `findContainingBlock` then walks back
  // up, losing the caller's intent to anchor at a specific block. We still
  // use `resolveSelection` to detect unresolvable `at` values (referenced
  // block was removed) so we can fall back to the editor selection, which
  // matches the behavior expected by `insert.blocks`-style chained inserts
  // where a previous block in the chain may have been aborted.
  // Resolve both `operation.at` and the editor's own selection through
  // `resolveSelection` so a selection whose endpoints reference nodes that
  // no longer exist (e.g. after a previous `delete` whose target was
  // unset by normalization) doesn't drag `resolveTarget` up to an
  // ancestor that's still in the tree. Treat such stale selections like
  // "no selection at all" — `resolveTarget` then uses the editor's end,
  // which lands the block in the right field of an empty container.
  const resolved = operation.at
    ? resolveSelection(editor, operation.at)
    : resolveSelection(editor, editor.snapshot.context.selection)
  const at =
    resolved && operation.at && operation.placement !== 'auto'
      ? operation.at
      : resolved

  // A collapsed selection on a container's empty field names the field
  // itself, not a block in it, so the block goes into that field whatever
  // the placement: there is no block to place it before or after.
  const fieldPoint =
    at && isCollapsedRange(at)
      ? resolveFieldPoint(editor.snapshot, at.focus)
      : undefined

  if (fieldPoint && fieldPoint.path.length > 0) {
    insertIntoEmptyField({
      editor,
      context,
      block: operation.block,
      select: operation.select ?? 'start',
      fieldPath: fieldPoint.path,
    })
    return
  }

  // Derive the sub-schema scope at the destination so the inserted block is
  // validated against the container it's about to land in. `placement: 'before'`
  // lands at the start of the range; everything else lands at or near the end.
  // When the editor is empty there is no path to derive from, so use root scope.
  const destinationPath = at
    ? operation.placement === 'before'
      ? rangeStart(at, editor.snapshot.context).path
      : rangeEnd(at, editor.snapshot.context).path
    : editor.snapshot.context.value.length > 0
      ? editorEnd(editor, []).path
      : undefined
  const schema = destinationPath
    ? getPathSubSchema(snapshot, destinationPath)
    : context.schema

  if (!schema) {
    // The destination names no node. Noop.
    return
  }

  const parsedBlock = parseBlock({
    block: operation.block,
    keyGenerator: context.keyGenerator,
    profile: 'strict',
    schema,
    scope: destinationPath
      ? getDeclarationsInScope(snapshot, destinationPath)
      : undefined,
  })

  if (!parsedBlock) {
    // Block's type is not allowed in the destination sub-schema. Noop.
    return
  }

  const block = toEngineBlock(parsedBlock, {schemaTypes: context.schema})

  const target = resolveTarget({
    editor,
    block,
    at: at ?? undefined,
    placement: operation.placement,
  })

  if (!target) {
    // Cannot resolve a placement target. Noop.
    return
  }

  dispatchInsert({
    editor,
    context,
    block,
    target,
    select: operation.select ?? 'start',
    selectionAtEntry: editor.snapshot.context.selection,
  })
}

/**
 * Insert the block as the first child of the empty container field at
 * `fieldPath`, validated against that field's own `of`.
 */
function insertIntoEmptyField(args: {
  editor: PortableTextEditorEngine
  context: OperationSnapshot['context']
  block: Parameters<typeof parseBlock>[0]['block']
  select: 'start' | 'end' | 'none'
  fieldPath: Path
}): void {
  const {editor, context, select, fieldPath} = args
  const container = resolveContainerAt(editor.snapshot, fieldPath)

  if (!container || !('field' in container)) {
    return
  }

  const owner = getNode(editor.snapshot, fieldPath)

  if (!owner) {
    return
  }

  const ownerPath = owner.path
  const parsedBlock = parseBlock({
    block: args.block,
    keyGenerator: context.keyGenerator,
    profile: 'strict',
    schema: getSubSchema(context.schema, container.field.of),
    scope: collectDeclarations(
      context.schema,
      [...getAncestors(editor.snapshot, ownerPath).reverse(), owner].map(
        (entry) => ({
          type: entry.node._type,
          field: fieldPath[entry.path.length],
        }),
      ),
    ),
  })

  if (!parsedBlock) {
    // Block's type is not allowed in the field. Noop.
    return
  }

  dispatchInsert({
    editor,
    context,
    block: toEngineBlock(parsedBlock, {schemaTypes: context.schema}),
    target: {kind: 'first-child', insertAt: [...fieldPath, 0]},
    select,
    selectionAtEntry: editor.snapshot.context.selection,
  })
}

// ---------------------------------------------------------------------------
// Phase 1: resolve intent
// ---------------------------------------------------------------------------

/**
 * Resolve the insertion intent into a concrete InsertTarget. Pure: performs
 * no mutations on the editor.
 */
function resolveTarget(args: {
  editor: PortableTextEditorEngine
  block: Node
  at: Range | undefined
  placement: 'auto' | 'before' | 'after'
}): InsertTarget | undefined {
  const {editor, block, at, placement} = args

  if (editor.snapshot.context.value.length === 0) {
    return {kind: 'empty-editor'}
  }

  const [startPoint, endPoint] = at
    ? rangeEdges(at, editor.snapshot.context)
    : [editorStart(editor, []), editorEnd(editor, [])]

  const startBlockEntry = getEnclosingBlock(editor.snapshot, startPoint.path)
  const endBlockEntry = getEnclosingBlock(editor.snapshot, endPoint.path)

  if (!startBlockEntry || !endBlockEntry) {
    return undefined
  }

  const startBlockPath = startBlockEntry.path
  const endBlock = endBlockEntry.node
  const endBlockPath = endBlockEntry.path

  if (placement === 'before') {
    return {kind: 'before', blockPath: startBlockPath}
  }

  if (placement === 'after') {
    return {kind: 'after', blockPath: endBlockPath}
  }

  const schemaContext = {
    schema:
      getPathSubSchema(editor.snapshot, endBlockPath) ??
      editor.snapshot.context.schema,
  }

  if (!at) {
    if (isEmptyTextBlock(schemaContext, endBlock)) {
      return {kind: 'replace', blockPath: endBlockPath}
    }

    // When the editor's end falls on a registered editable container
    // whose editable field is empty, descend into that field instead of
    // placing the new block as a sibling after the container. Reachable
    // when a behavior raises a `delete` followed by an `insert.block`:
    // the raises run as one batch and normalization hasn't yet inserted
    // a placeholder when the second one starts.
    const containerField = editor.containers.get(endBlock._type)?.field
    const fieldValue =
      containerField &&
      (endBlock as Record<string, unknown>)[containerField.name]
    if (
      containerField &&
      Array.isArray(fieldValue) &&
      fieldValue.length === 0
    ) {
      return {
        kind: 'first-child',
        insertAt: [...endBlockPath, containerField.name, 0],
      }
    }

    return {kind: 'after', blockPath: endBlockPath}
  }

  if (isExpandedRange(at)) {
    return {kind: 'delete-then-insert', range: at, startBlockPath}
  }

  const collapsedPoint = rangeStart(at, editor.snapshot.context)

  if (isEmptyTextBlock(schemaContext, endBlock)) {
    return {kind: 'replace', blockPath: endBlockPath}
  }

  const blockIsText = isTextBlock(schemaContext, block)
  const endBlockIsText =
    getTextBlock(editor.snapshot, endBlockPath) !== undefined

  if (!endBlockIsText) {
    return {kind: 'after', blockPath: endBlockPath}
  }

  const blockStartPoint = editorStart(editor, endBlockPath)
  const blockEndPoint = editorEnd(editor, endBlockPath)
  const atBlockStart = pointEquals(collapsedPoint, blockStartPoint)
  const atBlockEnd = pointEquals(collapsedPoint, blockEndPoint)

  if (blockIsText) {
    return {kind: 'fragment', at: collapsedPoint, endBlockPath}
  }

  if (atBlockStart) {
    return {kind: 'before', blockPath: endBlockPath}
  }

  if (atBlockEnd) {
    return {kind: 'after', blockPath: endBlockPath}
  }

  return {
    kind: 'split-insert',
    blockPath: endBlockPath,
    splitAt: collapsedPoint,
  }
}

// ---------------------------------------------------------------------------
// Phase 2: dispatch to a pseudo-behavior
// ---------------------------------------------------------------------------

function dispatchInsert(args: {
  editor: PortableTextEditorEngine
  context: OperationSnapshot['context']
  block: Node
  target: InsertTarget
  select: 'start' | 'end' | 'none'
  selectionAtEntry: EditorSelection
  wasCrossBlock?: boolean
}): void {
  const {
    editor,
    context,
    block,
    target,
    select,
    selectionAtEntry,
    wasCrossBlock,
  } = args

  switch (target.kind) {
    case 'empty-editor': {
      const insertedPath = insertBlockIntoEmptyEditor(editor, block)
      applyPostInsertSelection(editor, insertedPath, select, selectionAtEntry)
      return
    }

    case 'before': {
      const insertedPath = insertSiblingBlock(
        editor,
        block,
        target.blockPath,
        'before',
      )
      applyPostInsertSelection(editor, insertedPath, select, selectionAtEntry)
      return
    }

    case 'after': {
      const insertedPath = insertSiblingBlock(
        editor,
        block,
        target.blockPath,
        'after',
      )
      applyPostInsertSelection(editor, insertedPath, select, selectionAtEntry)
      return
    }

    case 'replace': {
      const insertedPath = replaceBlock(editor, block, target.blockPath)
      applyPostInsertSelection(editor, insertedPath, select, selectionAtEntry)
      return
    }

    case 'first-child': {
      applyInsertNodeAtPath(editor, block, target.insertAt)
      const insertedPath = [...target.insertAt.slice(0, -1), {_key: block._key}]
      applyPostInsertSelection(editor, insertedPath, select, selectionAtEntry)
      return
    }

    case 'split-insert': {
      const insertedPath = splitBlockAndInsert(
        editor,
        block,
        target.blockPath,
        target.splitAt,
      )
      applyPostInsertSelection(editor, insertedPath, select, selectionAtEntry)
      return
    }

    case 'fragment': {
      mergeTextBlockFragment({
        editor,
        context,
        block,
        at: target.at,
        endBlockPath: target.endBlockPath,
        select,
        wasCrossBlock,
      })
      return
    }

    case 'delete-then-insert': {
      executeDeleteThenInsert({
        editor,
        context,
        block,
        range: target.range,
        select,
        selectionAtEntry,
      })
      return
    }
  }
}

// ---------------------------------------------------------------------------
// Pseudo-behaviors
// ---------------------------------------------------------------------------

/**
 * Insert a block into an editor with no existing children. Returns the path
 * of the inserted block.
 */
function insertBlockIntoEmptyEditor(
  editor: PortableTextEditorEngine,
  block: Node,
): Path {
  applyInsertNodeAtPath(editor, block, [0])
  return [{_key: block._key}]
}

/**
 * Insert a block as a sibling of the block at siblingPath (before or after).
 * Uses a pathRef on the container field path so the returned inserted path
 * is valid at any depth.
 */
function insertSiblingBlock(
  editor: PortableTextEditorEngine,
  block: Node,
  siblingNodePath: Path,
  position: 'before' | 'after',
): Path {
  const siblingPathRef = pathRef(editor, siblingNodePath)

  const operation: InsertOperation = {
    type: 'insert',
    path: siblingNodePath,
    node: block,
    position,
  }
  editor.apply(operation)

  const resolvedSiblingPath = siblingPathRef.unref() ?? siblingNodePath

  return siblingPath(resolvedSiblingPath, operation.node._key)
}

/**
 * Replace the block at targetPath with a new block. Inserts the new block
 * before the existing one and unsets the old one. Returns the path of the
 * inserted block.
 */
function replaceBlock(
  editor: PortableTextEditorEngine,
  block: Node,
  targetPath: Path,
): Path {
  const insertedPath = insertSiblingBlock(editor, block, targetPath, 'before')
  editor.apply({type: 'unset', path: targetPath})
  return insertedPath
}

/**
 * Split a text block at a point and insert a block object between the two
 * halves. Returns the path of the inserted block.
 */
function splitBlockAndInsert(
  editor: PortableTextEditorEngine,
  block: Node,
  blockPath: Path,
  splitAt: Point,
): Path {
  const blockPathRef = pathRef(editor, blockPath, {affinity: 'backward'})

  if (splitAt.offset > 0) {
    const spanEntry = getSpan(editor.snapshot, splitAt.path)
    if (spanEntry && splitAt.offset < spanEntry.node.text.length) {
      applySplitNode(editor, splitAt.path, splitAt.offset)
    }
  }

  const currentBlockPath = blockPathRef.current ?? blockPath
  const blockEntry = getTextBlock(editor.snapshot, currentBlockPath)

  if (blockEntry) {
    const childSegment = splitAt.path[blockPath.length + 1]
    const childIndex = resolveChildIndex(blockEntry.node.children, childSegment)
    const splitAtIndex = splitAt.offset > 0 ? childIndex + 1 : childIndex

    if (splitAtIndex > 0 && splitAtIndex < blockEntry.node.children.length) {
      applySplitNode(editor, currentBlockPath, splitAtIndex)
    }
  }

  const firstHalfPath = blockPathRef.unref() ?? currentBlockPath

  return insertSiblingBlock(editor, block, firstHalfPath, 'after')
}

/**
 * Merge a text block's children into an existing text block at a point.
 * Reassigns colliding keys, unions markDefs, optionally splits the target
 * span, then prepends or inserts the fragment's children. Applies its own
 * post-insert selection because the correct caret position depends on state
 * captured before the insert.
 */
function mergeTextBlockFragment(args: {
  editor: PortableTextEditorEngine
  context: OperationSnapshot['context']
  block: Node
  at: Point
  endBlockPath: Path
  select: 'start' | 'end' | 'none'
  wasCrossBlock?: boolean
}): void {
  const {editor, context, block, at, endBlockPath, select, wasCrossBlock} = args

  const endBlockEntry = getTextBlock(editor.snapshot, endBlockPath)

  if (!endBlockEntry) {
    return
  }

  const endBlock = endBlockEntry.node
  const endBlockSchema =
    getPathSubSchema(editor.snapshot, endBlockPath) ?? context.schema

  const {adjustedBlock, adjustedMarkDefs} = adjustFragmentKeys({
    context,
    schema: endBlockSchema,
    block,
    endBlock,
  })

  applyNodeProperties(
    editor,
    {
      markDefs: [...(endBlock.markDefs ?? []), ...(adjustedMarkDefs ?? [])],
    },
    endBlockPath,
  )

  const atPathRef = pathRef(editor, at.path)

  const endBlockStartPoint = editorStart(editor, endBlockPath)
  const atBlockStart = pointEquals(at, endBlockStartPoint)
  const firstInsertedKey = insertFragmentChildren(
    editor,
    endBlockSchema,
    adjustedBlock,
    at,
  )

  const resolvedAtPath = atPathRef.unref()

  if (select === 'none') {
    if (wasCrossBlock || !atBlockStart) {
      applySelect(editor, at)
    }
    return
  }

  if (select === 'end') {
    return
  }

  if (select === 'start' && firstInsertedKey && resolvedAtPath) {
    const firstInsertedPath: Path = siblingPath(
      resolvedAtPath,
      firstInsertedKey,
    )
    const startPoint = editorStart(editor, firstInsertedPath)
    applySelect(editor, startPoint)
  }
}

/**
 * Apply the appropriate selection after a block has been inserted at
 * insertedBlockPath. For select === 'none', restores the selection that was
 * active when the operation started.
 */
function applyPostInsertSelection(
  editor: PortableTextEditorEngine,
  insertedBlockPath: Path,
  select: 'start' | 'end' | 'none',
  selectionAtEntry: EditorSelection,
): void {
  if (select === 'none') {
    if (selectionAtEntry) {
      applySelect(editor, selectionAtEntry)
      return
    }

    if (editor.snapshot.context.selection) {
      editor.apply({
        type: 'set.selection',
        properties: editor.snapshot.context.selection,
        newProperties: null,
      })
    }
    return
  }

  const point =
    select === 'end'
      ? editorEnd(editor, insertedBlockPath)
      : editorStart(editor, insertedBlockPath)

  applySelect(editor, point)
}

// ---------------------------------------------------------------------------
// delete-then-insert: delete the range, re-resolve, recurse into dispatcher
// ---------------------------------------------------------------------------

/**
 * Delete an expanded range, re-resolve the insertion target against the
 * post-delete (collapsed) state, then recurse into the dispatcher. The
 * cross-block status of the original range is threaded through so that the
 * fragment pseudo-behavior can restore the caret correctly.
 */
function executeDeleteThenInsert(args: {
  editor: PortableTextEditorEngine
  context: OperationSnapshot['context']
  block: Node
  range: Range
  select: 'start' | 'end' | 'none'
  selectionAtEntry: EditorSelection
}): void {
  const {editor, context, block, range, select, selectionAtEntry} = args

  const rangeStartPoint = rangeStart(range, editor.snapshot.context)
  const rangeEndPoint = rangeEnd(range, editor.snapshot.context)

  const startBlockEntry = getEnclosingBlock(
    editor.snapshot,
    rangeStartPoint.path,
  )
  const endBlockEntry = getEnclosingBlock(editor.snapshot, rangeEndPoint.path)
  const wasCrossBlock =
    startBlockEntry !== undefined &&
    endBlockEntry !== undefined &&
    !pathEquals(startBlockEntry.path, endBlockEntry.path)

  const startBlockPath = startBlockEntry?.path
  const startOfStartBlock = startBlockPath
    ? editorStart(editor, startBlockPath)
    : undefined
  const isAtStartOfBlock = startOfStartBlock
    ? pointEquals(rangeStartPoint, startOfStartBlock)
    : false

  const collapsedRangeRef = rangeRef(editor, range, {affinity: 'inward'})

  deleteRange(editor, range, {
    selection: 'preserve',
    removeEmptyStartBlock: false,
  })

  const collapsedRange =
    collapsedRangeRef.unref() ?? editor.snapshot.context.selection
  const collapsedPoint = collapsedRange
    ? rangeStart(collapsedRange, editor.snapshot.context)
    : undefined

  if (!collapsedPoint) {
    return
  }

  const resolvedBlock = getParent(editor.snapshot, collapsedPoint.path, {
    match: (node) => isTextBlock(editor.snapshot.context, node),
  })
  const blockIsText = isTextBlock(editor.snapshot.context, block)

  // For `select: 'none'`, the desired restored selection is the collapsed
  // post-delete range (not the original expanded range). Track it through
  // the subsequent insert so paths/offsets remain valid.
  const postDeleteSelection: EditorSelection =
    select === 'none' ? collapsedRange : selectionAtEntry

  if (blockIsText && resolvedBlock) {
    // Only treat the block as "empty target to replace" when the range was
    // within a single block (i.e. the delete emptied it). Cross-block
    // deletes always merge into a fragment even if the result looks empty
    // at this instant.
    if (!wasCrossBlock && isEmptyTextBlock(context, resolvedBlock.node)) {
      dispatchInsert({
        editor,
        context,
        block,
        target: {kind: 'replace', blockPath: resolvedBlock.path},
        select,
        selectionAtEntry: postDeleteSelection,
      })
      return
    }

    dispatchInsert({
      editor,
      context,
      block,
      target: {
        kind: 'fragment',
        at: collapsedPoint,
        endBlockPath: resolvedBlock.path,
      },
      select,
      selectionAtEntry: postDeleteSelection,
      wasCrossBlock,
    })
    return
  }

  const containingBlockEntry =
    resolvedBlock ?? getEnclosingBlock(editor.snapshot, collapsedPoint.path)

  if (!containingBlockEntry) {
    return
  }

  const insertedPath = insertSiblingBlock(
    editor,
    block,
    containingBlockEntry.path,
    isAtStartOfBlock ? 'before' : 'after',
  )

  applyPostInsertSelection(editor, insertedPath, select, postDeleteSelection)

  // If inserting an object block next to a text block that is now empty,
  // remove the empty text block.
  if (!blockIsText) {
    removeAdjacentEmptyTextBlock({
      editor,
      context,
      insertedPath,
    })
  }
}

/**
 * After inserting a non-text block, remove the adjacent empty text block
 * if one is left behind.
 */
function removeAdjacentEmptyTextBlock(args: {
  editor: PortableTextEditorEngine
  context: OperationSnapshot['context']
  insertedPath: Path
}): void {
  const {editor, context, insertedPath} = args

  for (const direction of ['forward', 'backward'] as const) {
    const sibling = getSibling(editor.snapshot, insertedPath, {direction})
    if (sibling && isEmptyTextBlock(context, sibling.node)) {
      editor.apply({type: 'unset', path: sibling.path})
      return
    }
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Resolve a path segment (keyed or numeric) to a child index within a
 * parent's children array. Returns -1 if the segment cannot be resolved.
 */
function resolveChildIndex(
  children: Array<{_key: string}>,
  segment: unknown,
): number {
  if (typeof segment === 'number') {
    return segment
  }
  if (isKeyedSegment(segment)) {
    return children.findIndex((child) => child._key === segment._key)
  }
  return -1
}

/**
 * Reassign keys on spans, inline objects and markDefs that collide with the
 * end block's existing keys. A colliding markDef that is deeply equal to
 * the end block's is left out of the returned `adjustedMarkDefs` instead
 * of renamed, since the end block already carries it; its key isn't
 * remapped, so the fragment's marks keep pointing at it unchanged. The
 * caller must merge the returned `adjustedMarkDefs` into the end block's
 * own `markDefs`, or the deduped defs are lost.
 */
function adjustFragmentKeys(args: {
  context: OperationSnapshot['context']
  schema: Schema
  block: Node
  endBlock: PortableTextTextBlock
}): {adjustedBlock: Node; adjustedMarkDefs: Array<{_key: string}> | undefined} {
  const {context, schema, block, endBlock} = args

  if (!isTextBlock({schema}, block)) {
    return {adjustedBlock: block, adjustedMarkDefs: undefined}
  }

  const endBlockChildKeys = endBlock.children.map((child) => child._key)
  const endBlockMarkDefsByKey = new Map(
    (endBlock.markDefs ?? []).map((markDef) => [markDef._key, markDef]),
  )

  const markDefKeyMap = new Map<string, string>()
  const adjustedMarkDefs = block.markDefs?.flatMap((markDef) => {
    const endBlockMarkDef = endBlockMarkDefsByKey.get(markDef._key)
    if (!endBlockMarkDef) {
      return [markDef]
    }

    if (isDeepEqual(markDef, endBlockMarkDef)) {
      return []
    }

    const newKey = context.keyGenerator()
    markDefKeyMap.set(markDef._key, newKey)
    return [{...markDef, _key: newKey}]
  })

  const adjustedChildren = block.children.map((child) => {
    if (isSpan(context, child)) {
      const marks =
        child.marks?.map((mark) => markDefKeyMap.get(mark) ?? mark) ?? []

      if (!isEqualMarks(child.marks, marks)) {
        return {
          ...child,
          _key: endBlockChildKeys.includes(child._key)
            ? context.keyGenerator()
            : child._key,
          marks,
        }
      }
    }

    if (endBlockChildKeys.includes(child._key)) {
      return {...child, _key: context.keyGenerator()}
    }

    return child
  })

  const adjustedBlock = !isEqualChildren(
    block.children,
    adjustedChildren,
    context.schema.span.name,
  )
    ? {...block, children: adjustedChildren}
    : block

  return {adjustedBlock, adjustedMarkDefs}
}

/**
 * Insert a text block's children at a point within another text block.
 * Prepending a single span at offset 0 uses insert.text so React's DOM
 * selection stays valid through deferred normalization.
 */
function insertFragmentChildren(
  editor: PortableTextEditorEngine,
  schema: Schema,
  block: Node,
  at: Point,
): string | undefined {
  if (!isTextBlock({schema}, block)) {
    return undefined
  }

  if (at.offset > 0) {
    const textNodeEntry = getSpan(editor.snapshot, at.path)

    if (textNodeEntry) {
      applySplitNode(editor, at.path, at.offset)
    }
  }

  const parent = parentPath(at.path)
  let firstInsertedKey: string | undefined

  if (at.offset === 0 && block.children.length === 1) {
    const firstChild = block.children[0]!
    const existingEntry = getSpan(editor.snapshot, at.path)

    if (existingEntry && isSpan(editor.snapshot.context, firstChild)) {
      if (firstChild.text.length > 0) {
        editor.apply({
          type: 'insert.text',
          path: at.path,
          offset: 0,
          text: firstChild.text,
        })
      }
      return existingEntry.node._key
    }
  }

  let insertAfterPath = at.path

  for (const child of block.children) {
    const operation: InsertOperation = {
      type: 'insert',
      path: insertAfterPath,
      node: child,
      position:
        at.offset > 0 || child !== block.children[0] ? 'after' : 'before',
    }
    editor.apply(operation)
    insertAfterPath = [...parent, 'children', {_key: operation.node._key}]
    if (firstInsertedKey === undefined) {
      firstInsertedKey = operation.node._key
    }
  }

  return firstInsertedKey
}
