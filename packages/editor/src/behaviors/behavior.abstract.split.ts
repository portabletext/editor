import {isTextBlock, isTextBlockNode} from '@portabletext/schema'
import {getParent} from '@portabletext/traversal'
import {siblingPath} from '../engine/path/sibling-path'
import {isSelectionExpanded} from '../selectors'
import {getFocusBlockObject} from '../selectors/selector.get-focus-block-object'
import {getFocusInlineObject} from '../selectors/selector.get-focus-inline-object'
import {getFocusTextBlock} from '../selectors/selector.get-focus-text-block'
import {isEqualSelectionPoints} from '../utils'
import {getBlockEndPoint} from '../utils/util.get-block-end-point'
import {getBlockStartPoint} from '../utils/util.get-block-start-point'
import {getSelectionEndPoint} from '../utils/util.get-selection-end-point'
import {getSelectionStartPoint} from '../utils/util.get-selection-start-point'
import {isSelectionCollapsed} from '../utils/util.is-selection-collapsed'
import {sliceTextBlock} from '../utils/util.slice-text-block'
import {raise} from './behavior.types.action'
import {defineBehavior} from './behavior.types.behavior'

export const abstractSplitBehaviors = [
  /**
   * You can't split an inline object.
   */
  defineBehavior({
    on: 'split',
    guard: ({snapshot}) =>
      isSelectionCollapsed(snapshot.context.selection) &&
      getFocusInlineObject(snapshot),
    actions: [],
  }),

  /**
   * You can't split a block object.
   */
  defineBehavior({
    on: 'split',
    guard: ({snapshot}) =>
      isSelectionCollapsed(snapshot.context.selection) &&
      getFocusBlockObject(snapshot),
    actions: [],
  }),

  defineBehavior({
    on: 'split',
    guard: ({snapshot}) => {
      const selection = snapshot.context.selection

      if (!selection || isSelectionCollapsed(selection)) {
        return false
      }

      const startPoint = getSelectionStartPoint(selection)
      const endPoint = getSelectionEndPoint(selection)

      if (!startPoint || !endPoint) {
        return false
      }

      const startBlock = getParent(snapshot, startPoint.path, {
        match: (node) => isTextBlock({schema: snapshot.context.schema}, node),
      })
      const endBlock = getParent(snapshot, endPoint.path, {
        match: (node) => isTextBlock({schema: snapshot.context.schema}, node),
      })

      if (!startBlock || !endBlock) {
        return false
      }

      const startBlockStartPoint = getBlockStartPoint({
        context: snapshot.context,
        block: startBlock,
      })
      const endBlockEndPoint = getBlockEndPoint({
        context: snapshot.context,
        block: endBlock,
      })

      if (
        isTextBlockNode(snapshot.context, startBlock.node) &&
        isTextBlockNode(snapshot.context, endBlock.node) &&
        !isEqualSelectionPoints(startPoint, startBlockStartPoint) &&
        !isEqualSelectionPoints(endPoint, endBlockEndPoint)
      ) {
        return true
      }

      return false
    },
    actions: [() => [raise({type: 'delete'}), raise({type: 'split'})]],
  }),

  defineBehavior({
    on: 'split',
    guard: ({snapshot}) => {
      return isSelectionExpanded(snapshot)
    },
    actions: [() => [raise({type: 'delete'})]],
  }),

  defineBehavior({
    on: 'split',
    guard: ({snapshot}) => {
      const selection = snapshot.context.selection

      if (!selection || !isSelectionCollapsed(selection)) {
        return false
      }

      const selectionStartPoint = getSelectionStartPoint(selection)

      const focusTextBlock = getFocusTextBlock(snapshot)

      if (!focusTextBlock) {
        return false
      }

      const blockEndPoint = getBlockEndPoint({
        context: snapshot.context,
        block: focusTextBlock,
      })

      const newTextBlockSelection = {
        anchor: selectionStartPoint,
        focus: blockEndPoint,
      }

      const slicedBlock = sliceTextBlock({
        context: snapshot.context,
        block: focusTextBlock.node,
        startPoint: selectionStartPoint,
        endPoint: blockEndPoint,
      })

      return {
        slicedBlock,
        newTextBlockSelection,
        focusTextBlockPath: focusTextBlock.path,
      }
    },
    actions: [
      (
        {snapshot},
        {slicedBlock, newTextBlockSelection, focusTextBlockPath},
      ) => {
        const newBlockKey = snapshot.context.keyGenerator()
        const newTextBlock = {...slicedBlock, _key: newBlockKey}
        const newTextBlockPath = siblingPath(focusTextBlockPath, newBlockKey)
        return [
          ...(isSelectionCollapsed(newTextBlockSelection)
            ? []
            : [raise({type: 'delete', at: newTextBlockSelection})]),
          raise({
            type: 'insert',
            at: focusTextBlockPath,
            value: newTextBlock,
            position: 'after',
          }),
          raise({
            type: 'select.block',
            at: newTextBlockPath,
            select: 'start',
          }),
        ]
      },
    ],
  }),
]
