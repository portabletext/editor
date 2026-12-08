import {
  isSpan,
  isTextBlock,
  type PortableTextTextBlock,
  type Schema,
} from '@portabletext/schema'
import {getSibling} from '@portabletext/traversal'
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

      if (!isTextBlock(snapshot.context, previousSibling.node)) {
        return false
      }

      const previousBlock = {
        node: previousSibling.node,
        path: previousSibling.path,
      }

      const previousBlockEndPoint = getBlockEndPoint({
        context: snapshot.context,
        block: previousBlock,
      })

      const mergeActions = planMergeActions({
        context: snapshot.context,
        mergingBlockPath: focusTextBlock.path,
        mergingBlock: focusTextBlock.node,
        destinationBlockPath: previousBlock.path,
        destinationBlock: previousBlock.node,
      })

      return {
        previousBlockEndPoint,
        focusTextBlock,
        mergeActions,
      }
    },
    actions: [
      (_, {previousBlockEndPoint, focusTextBlock, mergeActions}) => [
        ...mergeActions,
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

      if (!isEmptyTextBlock(snapshot.context, focusTextBlock.node)) {
        return false
      }

      if (!isTextBlock(snapshot.context, nextSibling.node)) {
        return false
      }

      const nextBlockStartPoint = getBlockStartPoint({
        context: snapshot.context,
        block: {node: nextSibling.node, path: nextSibling.path},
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

      if (!isTextBlock(snapshot.context, nextSibling.node)) {
        return false
      }

      const mergeActions = planMergeActions({
        context: snapshot.context,
        mergingBlockPath: nextSibling.path,
        mergingBlock: nextSibling.node,
        destinationBlockPath: focusTextBlock.path,
        destinationBlock: focusTextBlock.node,
      })

      return {
        nextBlockPath: nextSibling.path,
        mergeActions,
      }
    },
    actions: [
      (_, {nextBlockPath, mergeActions}) => [
        ...mergeActions,
        raise({
          type: 'delete.block',
          at: nextBlockPath,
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
 * Plan the events that carry `mergingBlock`'s children and markDefs into
 * `destinationBlock` before the merging block is deleted. The caller raises
 * these ahead of the `delete.block`, so the move reads on the wire as
 * key-preserving renames, a markDefs merge, per-child inserts into the
 * destination, and finally the merging block's removal.
 *
 * Primitive `insert` events carry each child verbatim: the content already
 * lives in the document under the destination's schema scope, so routing
 * it through a parse here would strip fields and marks the schema does not
 * declare from values the document already accepted.
 */
function planMergeActions(args: {
  context: {schema: Schema; keyGenerator: () => string}
  mergingBlockPath: Path
  mergingBlock: PortableTextTextBlock
  destinationBlockPath: Path
  destinationBlock: PortableTextTextBlock
}): Array<BehaviorAction> {
  const {
    context,
    mergingBlockPath,
    mergingBlock,
    destinationBlockPath,
    destinationBlock,
  } = args

  const {renamedBlock, childRenames, markDefRenames, dedupedMarkDefKeys} =
    planMergeKeyRenames({
      context,
      mergingBlock,
      destinationBlock,
    })

  const actions: Array<BehaviorAction> = []

  for (const {markDefKey, newKey} of markDefRenames) {
    actions.push(
      raise({
        type: 'set',
        at: [...mergingBlockPath, 'markDefs', {_key: markDefKey}, '_key'],
        value: newKey,
      }),
    )
  }

  for (const {childKey, props} of childRenames) {
    actions.push(
      raise({
        type: 'child.set',
        at: [...mergingBlockPath, 'children', {_key: childKey}],
        props,
      }),
    )
  }

  const destinationMarkDefs = destinationBlock.markDefs ?? []
  const dedupedMarkDefKeySet = new Set(dedupedMarkDefKeys)
  const markDefsToMerge = (renamedBlock.markDefs ?? []).filter(
    (markDef) => !dedupedMarkDefKeySet.has(markDef._key),
  )

  if (markDefsToMerge.length > 0) {
    actions.push(
      raise({
        type: 'set',
        at: [...destinationBlockPath, 'markDefs'],
        value: [...destinationMarkDefs, ...markDefsToMerge],
      }),
    )
  }

  const lastDestinationChild =
    destinationBlock.children[destinationBlock.children.length - 1]

  let anchorChildKey: string | undefined = lastDestinationChild?._key
  for (const child of renamedBlock.children) {
    actions.push(
      raise({
        type: 'insert',
        at:
          anchorChildKey !== undefined
            ? [...destinationBlockPath, 'children', {_key: anchorChildKey}]
            : [...destinationBlockPath, 'children', 0],
        value: child,
        position: anchorChildKey !== undefined ? 'after' : 'before',
      }),
    )
    anchorChildKey = child._key
  }

  return actions
}
