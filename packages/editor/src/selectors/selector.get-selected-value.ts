import {
  isSpan,
  isTextBlock,
  type PortableTextBlock,
  type PortableTextChild,
} from '@portabletext/schema'
import {
  getPathSubSchema,
  isKeyedSegment,
  type RegisteredContainer,
} from '@portabletext/traversal'
import type {EditorSelector} from '../editor/editor-selector'
import type {EditorContext} from '../editor/editor-snapshot'
import type {Path} from '../engine/interfaces/path'
import {getNodeChildren} from '../internal-utils/get-node-children'
import type {EditorSelectionPoint} from '../types/editor'
import {getSelectionEndPoint} from '../utils/util.get-selection-end-point'
import {getSelectionStartPoint} from '../utils/util.get-selection-start-point'
import {sliceBlocks} from '../utils/util.slice-blocks'

type Edge = EditorSelectionPoint | 'array-start' | 'array-end'

type SliceContext = Pick<
  EditorContext,
  'schema' | 'selection' | 'value' | 'containers'
> & {keyGenerator?: () => string}

/**
 * Returns the portion of the document's value covered by the selection,
 * resolved at any depth.
 *
 * Containers fully inside the selection are preserved verbatim. Containers
 * on the selection boundary are recursed into so only the selected portion
 * of their content is kept. Text blocks on the boundary are span-sliced.
 *
 * The result preserves the full ancestor envelope around the selection. For
 * the clipboard-shaped view that unwraps the envelope toward the selection's
 * lowest common ancestor, see {@link getFragment}.
 *
 * @public
 */
export const getSelectedValue: EditorSelector<Array<PortableTextBlock>> = (
  snapshot,
) => {
  const selection = snapshot.context.selection

  if (!selection) {
    return []
  }

  const startPoint = getSelectionStartPoint(selection)
  const endPoint = getSelectionEndPoint(selection)

  if (!startPoint || !endPoint) {
    return []
  }

  return sliceArray({
    context: snapshot.context,
    blocks: snapshot.context.value,
    pathPrefix: [],
    fieldNameInPrefix: undefined,
    startEdge: startPoint,
    endEdge: endPoint,
  })
}

function sliceArray({
  context,
  blocks,
  pathPrefix,
  fieldNameInPrefix,
  startEdge,
  endEdge,
  parent,
}: {
  context: SliceContext
  blocks: ReadonlyArray<PortableTextBlock>
  pathPrefix: Path
  fieldNameInPrefix: string | undefined
  startEdge: Edge
  endEdge: Edge
  parent?: RegisteredContainer
}): Array<PortableTextBlock> {
  if (blocks.length === 0) {
    return []
  }

  const startIdx = resolveIndex(
    blocks,
    pathPrefix,
    fieldNameInPrefix,
    startEdge,
  )
  const endIdx = resolveIndex(blocks, pathPrefix, fieldNameInPrefix, endEdge)

  if (startIdx === -1 || endIdx === -1) {
    return []
  }

  const [lo, hi, loEdge, hiEdge] =
    startIdx <= endIdx
      ? [startIdx, endIdx, startEdge, endEdge]
      : [endIdx, startIdx, endEdge, startEdge]

  const result: Array<PortableTextBlock> = []

  for (let i = lo; i <= hi; i++) {
    const block = blocks[i]!
    const blockPath: Path = [
      ...pathPrefix,
      ...(fieldNameInPrefix ? [fieldNameInPrefix] : []),
      {_key: block._key},
    ]

    const startPointForBlock: Edge = i === lo ? loEdge : 'array-start'
    const endPointForBlock: Edge = i === hi ? hiEdge : 'array-end'

    const startInside = edgeIsInside(startPointForBlock, blockPath)
    const endInside = edgeIsInside(endPointForBlock, blockPath)

    if (!startInside && !endInside) {
      result.push(block)
      continue
    }

    const blockSchema = getPathSubSchema({context}, blockPath) ?? context.schema

    if (isTextBlock({schema: blockSchema}, block)) {
      const sliced = sliceBoundaryTextBlock({
        context: {...context, schema: blockSchema},
        block,
        blockPath,
        startEdge: startPointForBlock,
        endEdge: endPointForBlock,
      })
      if (sliced) {
        result.push(sliced)
      }
      continue
    }

    const childInfo = getNodeChildren(context, block, parent)

    if (!childInfo) {
      result.push(block)
      continue
    }

    const innerSliced = sliceArray({
      context,
      blocks: childInfo.children as Array<PortableTextBlock>,
      pathPrefix: blockPath,
      fieldNameInPrefix: childInfo.fieldName,
      startEdge: startPointForBlock,
      endEdge: endPointForBlock,
      parent: childInfo.parent,
    })

    const updatedBlock: PortableTextBlock = {...block}
    ;(updatedBlock as Record<string, unknown>)[childInfo.fieldName] =
      innerSliced

    result.push(updatedBlock)
  }

  return result
}

function resolveIndex(
  blocks: ReadonlyArray<PortableTextBlock>,
  pathPrefix: Path,
  fieldNameInPrefix: string | undefined,
  edge: Edge,
): number {
  if (edge === 'array-start') {
    return 0
  }
  if (edge === 'array-end') {
    return blocks.length - 1
  }
  return findBlockIndexForPoint(blocks, pathPrefix, fieldNameInPrefix, edge)
}

function findBlockIndexForPoint(
  blocks: ReadonlyArray<PortableTextBlock>,
  pathPrefix: Path,
  fieldNameInPrefix: string | undefined,
  point: EditorSelectionPoint,
): number {
  // Below the root, the point's path must name this level's child field
  // between the parent's segment and the block's.
  let nodeSegmentIndex = pathPrefix.length

  if (fieldNameInPrefix !== undefined) {
    if (point.path[nodeSegmentIndex] !== fieldNameInPrefix) {
      return -1
    }
    nodeSegmentIndex++
  }

  const segment = point.path[nodeSegmentIndex]

  if (segment === undefined) {
    return -1
  }

  if (isKeyedSegment(segment)) {
    return blocks.findIndex((block) => block._key === segment._key)
  }

  if (typeof segment === 'number') {
    return segment >= 0 && segment < blocks.length ? segment : -1
  }

  return -1
}

function edgeIsInside(edge: Edge, blockPath: Path): boolean {
  if (edge === 'array-start' || edge === 'array-end') {
    return false
  }
  return edge.path.length > blockPath.length
}

function sliceBoundaryTextBlock({
  context,
  block,
  blockPath,
  startEdge,
  endEdge,
}: {
  context: SliceContext
  block: PortableTextBlock
  blockPath: Path
  startEdge: Edge
  endEdge: Edge
}): PortableTextBlock | undefined {
  if (!isTextBlock({schema: context.schema}, block)) {
    return block
  }

  const firstChild = block.children[0]
  const lastChild = block.children[block.children.length - 1]

  // Build block-relative selection points. `sliceBlocks` assumes paths start
  // at the block level (e.g. `[{block}, 'children', {child}]`), so we strip
  // any ancestor container prefix from the path.
  const blockRelativeStart = stripPrefix(startEdge, blockPath, block, {
    fallback: 'block-start',
    firstChild,
  })
  const blockRelativeEnd = stripPrefix(endEdge, blockPath, block, {
    fallback: 'block-end',
    lastChild,
    context,
  })

  const sliced = sliceBlocks({
    context: {
      ...context,
      selection: {anchor: blockRelativeStart, focus: blockRelativeEnd},
    },
    blocks: [block],
  })

  return sliced[0]
}

function stripPrefix(
  edge: Edge,
  blockPath: Path,
  block: PortableTextBlock,
  opts: {
    fallback: 'block-start' | 'block-end'
    firstChild?: PortableTextChild
    lastChild?: PortableTextChild
    context?: SliceContext
  },
): EditorSelectionPoint {
  if (edge !== 'array-start' && edge !== 'array-end') {
    // Is the point inside this block? If yes, strip the prefix.
    if (edge.path.length > blockPath.length) {
      return {
        path: edge.path.slice(blockPath.length - 1),
        offset: edge.offset,
      }
    }
  }
  // Fall back to block start or end.
  if (opts.fallback === 'block-start') {
    return {
      path: [
        {_key: block._key},
        'children',
        {_key: opts.firstChild?._key ?? ''},
      ],
      offset: 0,
    }
  }
  return {
    path: [{_key: block._key}, 'children', {_key: opts.lastChild?._key ?? ''}],
    offset:
      opts.lastChild &&
      opts.context &&
      isSpan({schema: opts.context.schema}, opts.lastChild)
        ? opts.lastChild.text.length
        : 0,
  }
}
