import type {PortableTextBlock} from '@portabletext/schema'
import {
  getEnclosingBlock,
  getPathSubSchema,
  getBlock,
  isBlock,
  getNodes,
} from '@portabletext/traversal'
import type {Path} from '../engine/interfaces/path'
import {getDefaultStyle} from '../selectors/selector.get-default-style'
import {getFocusInlineObject} from '../selectors/selector.get-focus-inline-object'
import {getFocusSpan} from '../selectors/selector.get-focus-span'
import {getFocusTextBlock} from '../selectors/selector.get-focus-text-block'
import {isAtTheEndOfBlock} from '../selectors/selector.is-at-the-end-of-block'
import {isAtTheStartOfBlock} from '../selectors/selector.is-at-the-start-of-block'
import {isSelectionCollapsed} from '../selectors/selector.is-selection-collapsed'
import {isSelectionExpanded} from '../selectors/selector.is-selection-expanded'
import {getBlockEndPoint} from '../utils/util.get-block-end-point'
import {getBlockStartPoint} from '../utils/util.get-block-start-point'
import {getSelectionEndPoint} from '../utils/util.get-selection-end-point'
import {getSelectionStartPoint} from '../utils/util.get-selection-start-point'
import {isEqualSelectionPoints} from '../utils/util.is-equal-selection-points'
import {textBlockNameAt} from '../utils/util.text-block-name-at'
import {raise} from './behavior.types.action'
import {defineBehavior} from './behavior.types.behavior'

const breakingAtTheEndOfTextBlock = defineBehavior({
  on: 'insert.break',
  guard: ({snapshot}) => {
    const focusTextBlock = getFocusTextBlock(snapshot)
    const selectionCollapsed = isSelectionCollapsed(snapshot)

    if (!snapshot.context.selection || !focusTextBlock || !selectionCollapsed) {
      return false
    }

    const atTheEndOfBlock = isAtTheEndOfBlock(focusTextBlock)(snapshot)

    const focusListItem = focusTextBlock.node.listItem
    const focusLevel = focusTextBlock.node.level

    if (atTheEndOfBlock) {
      return {
        focusBlockName: textBlockNameAt(snapshot, focusTextBlock.path),
        focusListItem,
        focusLevel,
      }
    }

    return false
  },
  actions: [
    ({snapshot}, {focusBlockName, focusListItem, focusLevel}) => [
      raise({
        type: 'insert.block',
        block: {
          _type: focusBlockName,
          children: [
            {
              _type: snapshot.context.schema.span.name,
              text: '',
              marks: [],
            },
          ],
          markDefs: [],
          listItem: focusListItem,
          level: focusLevel,
          style: getDefaultStyle(snapshot),
        },
        placement: 'after',
      }),
    ],
  ],
})

const breakingAtTheStartOfTextBlock = defineBehavior({
  on: 'insert.break',
  guard: ({snapshot}) => {
    const focusTextBlock = getFocusTextBlock(snapshot)
    const selectionCollapsed = isSelectionCollapsed(snapshot)

    if (!snapshot.context.selection || !focusTextBlock || !selectionCollapsed) {
      return false
    }

    const focusSubSchema = getPathSubSchema(snapshot, focusTextBlock.path)

    if (!focusSubSchema) {
      return false
    }

    const focusSpan = getFocusSpan(snapshot)

    const focusDecorators = focusSpan?.node.marks?.filter(
      (mark) =>
        focusSubSchema.decorators.some(
          (decorator) => decorator.name === mark,
        ) ?? [],
    )
    const focusAnnotations =
      focusSpan?.node.marks?.filter(
        (mark) =>
          !focusSubSchema.decorators.some(
            (decorator) => decorator.name === mark,
          ),
      ) ?? []
    const focusListItem = focusTextBlock.node.listItem
    const focusLevel = focusTextBlock.node.level

    const atTheStartOfBlock = isAtTheStartOfBlock(focusTextBlock)(snapshot)

    if (atTheStartOfBlock) {
      return {
        focusAnnotations,
        focusBlockName: textBlockNameAt(snapshot, focusTextBlock.path),
        focusDecorators,
        focusListItem,
        focusLevel,
      }
    }

    return false
  },
  actions: [
    (
      {snapshot},
      {
        focusAnnotations,
        focusBlockName,
        focusDecorators,
        focusListItem,
        focusLevel,
      },
    ) => [
      raise({
        type: 'insert.block',
        block: {
          _type: focusBlockName,
          children: [
            {
              _type: snapshot.context.schema.span.name,
              marks: focusAnnotations.length === 0 ? focusDecorators : [],
              text: '',
            },
          ],
          listItem: focusListItem,
          level: focusLevel,
          style: getDefaultStyle(snapshot),
        },
        placement: 'before',
        select: 'none',
      }),
    ],
  ],
})

const breakingEntireBlocks = defineBehavior({
  on: 'insert.break',
  guard: ({snapshot}) => {
    if (!snapshot.context.selection) {
      return false
    }

    if (!isSelectionExpanded(snapshot)) {
      return false
    }

    const selectionStartPoint = getSelectionStartPoint(
      snapshot.context.selection,
    )
    const selectionEndPoint = getSelectionEndPoint(snapshot.context.selection)

    if (!selectionStartPoint || !selectionEndPoint) {
      return false
    }

    const selectionStartBlock = getEnclosingBlock(
      snapshot,
      selectionStartPoint.path,
    )
    const selectionEndBlock = getEnclosingBlock(
      snapshot,
      selectionEndPoint.path,
    )

    if (!selectionStartBlock || !selectionEndBlock) {
      return false
    }

    const startBlockStartPoint = getBlockStartPoint({
      context: {
        schema:
          getPathSubSchema(snapshot, selectionStartBlock.path) ??
          snapshot.context.schema,
      },
      block: selectionStartBlock,
    })
    const endBlockEndPoint = getBlockEndPoint({
      context: {
        schema:
          getPathSubSchema(snapshot, selectionEndBlock.path) ??
          snapshot.context.schema,
      },
      block: selectionEndBlock,
    })

    if (
      isEqualSelectionPoints(selectionStartPoint, startBlockStartPoint) &&
      isEqualSelectionPoints(selectionEndPoint, endBlockEndPoint)
    ) {
      const selectedBlocks: Array<{node: PortableTextBlock; path: Path}> = []
      for (const entry of getNodes(snapshot, {
        from: selectionStartBlock.path,
        to: selectionEndBlock.path,
        match: (_, path) => isBlock(snapshot, path),
      })) {
        const block = getBlock(snapshot, entry.path)
        if (block) {
          selectedBlocks.push(block)
        }
      }
      return {
        selectedBlocks,
        startBlockName: textBlockNameAt(snapshot, selectionStartBlock.path),
      }
    }

    return false
  },
  actions: [
    ({snapshot}, {selectedBlocks, startBlockName}) => [
      raise({
        type: 'insert.block',
        block: {
          _type: startBlockName,
          children: [
            {
              _type: snapshot.context.schema.span.name,
              text: '',
              marks: [],
            },
          ],
        },
        placement: 'before',
        select: 'start',
      }),
      ...selectedBlocks.map((block) =>
        raise({
          type: 'delete.block',
          at: block.path,
        }),
      ),
    ],
  ],
})

const breakingInlineObject = defineBehavior({
  on: 'insert.break',
  guard: ({snapshot}) => {
    const selectionCollapsed = isSelectionCollapsed(snapshot)
    const focusInlineObject = getFocusInlineObject(snapshot)

    return selectionCollapsed && focusInlineObject
  },
  actions: [
    () => [raise({type: 'move.forward', distance: 1}), raise({type: 'split'})],
  ],
})

export const coreInsertBreakBehaviors = {
  breakingAtTheEndOfTextBlock,
  breakingAtTheStartOfTextBlock,
  breakingEntireBlocks,
  breakingInlineObject,
}
