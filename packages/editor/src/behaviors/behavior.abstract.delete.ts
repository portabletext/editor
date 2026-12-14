import {
  isSpan,
  isTextBlock,
  type PortableTextTextBlock,
  type Schema,
} from '@portabletext/schema'
import {
  getPathSubSchema,
  getSibling,
  getTextBlock,
} from '@portabletext/traversal'
import type {Path} from '../engine/interfaces/path'
import {planMergeKeyRenames} from '../internal-utils/plan-merge-key-renames'
import {getFocusChild} from '../selectors/selector.get-focus-child'
import {getFocusTextBlock} from '../selectors/selector.get-focus-text-block'
import {isAtTheEndOfBlock} from '../selectors/selector.is-at-the-end-of-block'
import {isAtTheStartOfBlock} from '../selectors/selector.is-at-the-start-of-block'
import {isSelectionCollapsed} from '../selectors/selector.is-selection-collapsed'
import {getBlockEndPoint} from '../utils/util.get-block-end-point'
import {getBlockStartPoint} from '../utils/util.get-block-start-point'
import {isEmptyTextBlock} from '../utils/util.is-empty-text-block'
import {raise, type BehaviorAction} from './behavior.types.action'
import {defineBehavior} from './behavior.types.behavior'

export const abstractDeleteBehaviors = [
  defineBehavior({
    on: 'delete.backward',
    guard: ({snapshot}) => {
      return snapshot.context.selection
    },
    actions: [
      ({event}) => [
        raise({
          type: 'delete',
          direction: 'backward',
          unit: event.unit,
        }),
      ],
    ],
  }),
  defineBehavior({
    on: 'delete',
    guard: ({snapshot, event}) => {
      if (event.direction !== 'backward') {
        return false
      }

      const at = event.at ?? snapshot.context.selection

      if (!at) {
        return false
      }

      const adjustedSnapshot = {
        ...snapshot,
        context: {
          ...snapshot.context,
          selection: at,
        },
      }

      const focusTextBlock = getFocusTextBlock(adjustedSnapshot)

      if (!focusTextBlock) {
        return false
      }

      const previousSibling = getSibling(
        adjustedSnapshot,
        focusTextBlock.path,
        {direction: 'backward'},
      )

      if (!previousSibling) {
        return false
      }

      if (!isAtTheStartOfBlock(focusTextBlock)(adjustedSnapshot)) {
        return false
      }

      const previousBlock = getTextBlock(adjustedSnapshot, previousSibling.path)

      if (!previousBlock) {
        return false
      }

      const destinationSchema =
        getPathSubSchema(adjustedSnapshot, previousBlock.path) ??
        snapshot.context.schema

      if (
        !isTextBlock({schema: destinationSchema}, previousBlock.node) ||
        !isTextBlock({schema: destinationSchema}, focusTextBlock.node)
      ) {
        return false
      }

      const previousBlockEndPoint = getBlockEndPoint({
        context: {schema: destinationSchema},
        block: previousBlock,
      })

      const {renamedBlock, renameActions} = planMergeKeyRenameActions({
        context: snapshot.context,
        mergingBlockPath: focusTextBlock.path,
        mergingBlock: focusTextBlock.node,
        destinationBlock: previousBlock.node,
      })

      return {
        previousBlockEndPoint,
        focusTextBlock,
        renamedBlock,
        renameActions,
      }
    },
    actions: [
      (
        _,
        {previousBlockEndPoint, focusTextBlock, renamedBlock, renameActions},
      ) => [
        ...renameActions,
        raise({
          type: 'delete.block',
          at: focusTextBlock.path,
        }),
        raise({
          type: 'select',
          at: {
            anchor: previousBlockEndPoint,
            focus: previousBlockEndPoint,
          },
        }),
        raise({
          type: 'insert.block',
          block: renamedBlock,
          placement: 'auto',
          select: 'start',
        }),
      ],
    ],
  }),
  defineBehavior({
    on: 'delete.forward',
    guard: ({snapshot}) => {
      return snapshot.context.selection
    },
    actions: [
      ({event}) => [
        raise({
          type: 'delete',
          direction: 'forward',
          unit: event.unit,
        }),
      ],
    ],
  }),
  defineBehavior({
    on: 'delete',
    guard: ({snapshot, event}) => {
      if (event.direction !== 'forward') {
        return false
      }

      const at = event.at ?? snapshot.context.selection

      if (!at) {
        return false
      }

      const adjustedSnapshot = {
        ...snapshot,
        context: {
          ...snapshot.context,
          selection: at,
        },
      }

      if (!isSelectionCollapsed(adjustedSnapshot)) {
        return false
      }

      const focusTextBlock = getFocusTextBlock(adjustedSnapshot)

      if (!focusTextBlock) {
        return false
      }

      const nextSibling = getSibling(adjustedSnapshot, focusTextBlock.path, {
        direction: 'forward',
      })

      if (!nextSibling) {
        return false
      }

      if (
        !isEmptyTextBlock(
          {
            schema:
              getPathSubSchema(adjustedSnapshot, focusTextBlock.path) ??
              snapshot.context.schema,
          },
          focusTextBlock.node,
        )
      ) {
        return false
      }

      const nextBlock = getTextBlock(adjustedSnapshot, nextSibling.path)

      if (!nextBlock) {
        return false
      }

      const nextBlockStartPoint = getBlockStartPoint({
        context: {
          schema:
            getPathSubSchema(adjustedSnapshot, nextBlock.path) ??
            snapshot.context.schema,
        },
        block: nextBlock,
      })

      return {focusTextBlock, nextBlockStartPoint}
    },
    actions: [
      (_, {focusTextBlock, nextBlockStartPoint}) => [
        raise({
          type: 'delete.block',
          at: focusTextBlock.path,
        }),
        raise({
          type: 'select',
          at: {
            anchor: nextBlockStartPoint,
            focus: nextBlockStartPoint,
          },
        }),
      ],
    ],
  }),
  defineBehavior({
    on: 'delete',
    guard: ({snapshot, event}) => {
      if (event.direction !== 'forward') {
        return false
      }

      const at = event.at ?? snapshot.context.selection

      if (!at) {
        return false
      }

      const adjustedSnapshot = {
        ...snapshot,
        context: {
          ...snapshot.context,
          selection: at,
        },
      }

      const focusTextBlock = getFocusTextBlock(adjustedSnapshot)

      if (!focusTextBlock) {
        return false
      }

      const nextSibling = getSibling(adjustedSnapshot, focusTextBlock.path, {
        direction: 'forward',
      })

      if (!nextSibling) {
        return false
      }

      if (!isAtTheEndOfBlock(focusTextBlock)(adjustedSnapshot)) {
        return false
      }

      const nextBlock = getTextBlock(adjustedSnapshot, nextSibling.path)

      if (!nextBlock) {
        return false
      }

      const destinationSchema =
        getPathSubSchema(adjustedSnapshot, focusTextBlock.path) ??
        snapshot.context.schema

      if (
        !isTextBlock({schema: destinationSchema}, focusTextBlock.node) ||
        !isTextBlock({schema: destinationSchema}, nextBlock.node)
      ) {
        return false
      }

      const {renamedBlock, renameActions} = planMergeKeyRenameActions({
        context: snapshot.context,
        mergingBlockPath: nextBlock.path,
        mergingBlock: nextBlock.node,
        destinationBlock: focusTextBlock.node,
      })

      return {
        nextBlockPath: nextBlock.path,
        renamedBlock,
        renameActions,
      }
    },
    actions: [
      (_, {nextBlockPath, renamedBlock, renameActions}) => [
        ...renameActions,
        raise({
          type: 'delete.block',
          at: nextBlockPath,
        }),
        raise({
          type: 'insert.block',
          block: renamedBlock,
          placement: 'auto',
          select: 'none',
        }),
      ],
    ],
  }),
  defineBehavior({
    on: 'delete.block',
    actions: [
      ({event}) => [
        raise({
          type: 'delete',
          at: {
            anchor: {
              path: event.at,
              offset: 0,
            },
            focus: {
              path: event.at,
              offset: 0,
            },
          },
          unit: 'block',
        }),
      ],
    ],
  }),
  defineBehavior({
    on: 'delete.child',
    guard: ({snapshot, event}) => {
      const focusChild = getFocusChild({
        ...snapshot,
        context: {
          ...snapshot.context,
          selection: {
            anchor: {
              path: event.at,
              offset: 0,
            },
            focus: {
              path: event.at,
              offset: 0,
            },
          },
        },
      })

      if (!focusChild) {
        return false
      }

      if (isSpan(snapshot.context, focusChild.node)) {
        return {
          selection: {
            anchor: {
              path: event.at,
              offset: 0,
            },
            focus: {
              path: event.at,
              offset: focusChild.node.text.length,
            },
          },
        }
      }

      return {
        selection: {
          anchor: {
            path: event.at,
            offset: 0,
          },
          focus: {
            path: event.at,
            offset: 0,
          },
        },
      }
    },
    actions: [(_, {selection}) => [raise({type: 'delete', at: selection})]],
  }),
  defineBehavior({
    on: 'delete.text',
    actions: [({event}) => [raise({...event, type: 'delete'})]],
  }),
]

/**
 * Raise the child/markDef renames `planMergeKeyRenames` computed as
 * `set`/`child.set` events against the still-living `mergingBlock`, so
 * they land on the wire before the merge's `unset`.
 */
function planMergeKeyRenameActions(args: {
  context: {schema: Schema; keyGenerator: () => string}
  mergingBlockPath: Path
  mergingBlock: PortableTextTextBlock
  destinationBlock: PortableTextTextBlock
}): {
  renamedBlock: PortableTextTextBlock
  renameActions: Array<BehaviorAction>
} {
  const {context, mergingBlockPath, mergingBlock, destinationBlock} = args

  const {renamedBlock, childRenames, markDefRenames} = planMergeKeyRenames({
    context,
    mergingBlock,
    destinationBlock,
  })

  const renameActions: Array<BehaviorAction> = []

  for (const {markDefKey, newKey} of markDefRenames) {
    renameActions.push(
      raise({
        type: 'set',
        at: [...mergingBlockPath, 'markDefs', {_key: markDefKey}, '_key'],
        value: newKey,
      }),
    )
  }

  for (const {childKey, props} of childRenames) {
    renameActions.push(
      raise({
        type: 'child.set',
        at: [...mergingBlockPath, 'children', {_key: childKey}],
        props,
      }),
    )
  }

  return {renamedBlock, renameActions}
}
