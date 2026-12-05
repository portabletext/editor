import {isTextBlockNode} from '@portabletext/schema'
import type {EditorSnapshot} from '../editor/editor-snapshot'
import type {Path} from '../engine/interfaces/path'
import {siblingPath} from '../engine/path/sibling-path'
import {rangeEnd} from '../engine/range/range-end'
import {rangeStart} from '../engine/range/range-start'
import {serializePath} from '../paths/serialize-path'
import {isSelectionExpanded} from '../selectors'
import {getFocusBlock} from '../selectors/selector.get-focus-block'
import {getFocusInlineObject} from '../selectors/selector.get-focus-inline-object'
import {getFocusTextBlock} from '../selectors/selector.get-focus-text-block'
import {getLastBlock} from '../selectors/selector.get-last-block'
import {isSelectionCollapsed} from '../selectors/selector.is-selection-collapsed'
import {getChildren} from '../traversal/get-children'
import {getEnclosingBlock} from '../traversal/get-enclosing-block'
import {getNode} from '../traversal/get-node'
import type {PickFromUnion} from '../type-utils'
import type {EditorSelection} from '../types/editor'
import {getBlockEndPoint} from '../utils/util.get-block-end-point'
import {getBlockStartPoint} from '../utils/util.get-block-start-point'
import {isEmptyTextBlock} from '../utils/util.is-empty-text-block'
import {isEqualPaths} from '../utils/util.is-equal-paths'
import {isEqualSelectionPoints} from '../utils/util.is-equal-selection-points'
import {sliceTextBlock} from '../utils/util.slice-text-block'
import {raise, type BehaviorAction} from './behavior.types.action'
import {defineBehavior} from './behavior.types.behavior'
import type {SyntheticBehaviorEvent} from './behavior.types.event'

function getUniqueBlockKey(
  snapshot: EditorSnapshot,
  blockKey: string | undefined,
): string {
  if (!blockKey) {
    return snapshot.context.keyGenerator()
  }

  if (
    snapshot.blockIndexMap.has(serializePath([{_key: blockKey}])) ||
    snapshot.context.value.some((block) => block._key === blockKey)
  ) {
    return snapshot.context.keyGenerator()
  }

  return blockKey
}

/**
 * Build a collapsed selection on the start of the block at `path`.
 */
function selectionAt(path: Path): {
  anchor: {path: Path; offset: number}
  focus: {path: Path; offset: number}
} {
  return {
    anchor: {path, offset: 0},
    focus: {path, offset: 0},
  }
}

/**
 * Build a collapsed selection on the block that has as many siblings after it
 * as the block at the end of `at` has now, or on the last root block without
 * one. Each `insert.block` after the first in a chain lands after this. It
 * names the last block actually inserted even when a Behavior aborts one, and
 * it stays in that block's array when the caret ends up inside an inserted
 * container. Blocks after the end of `at` survive the chain deleting `at`.
 */
function chainAnchor(snapshot: EditorSnapshot, at: EditorSelection) {
  const endBlock = at
    ? getEnclosingBlock(snapshot, rangeEnd(at, snapshot.context).path)
    : undefined

  if (!endBlock) {
    return selectionAt([-1])
  }

  const siblings = getChildren(snapshot, endBlock.path.slice(0, -2))
  const index = siblings.findIndex((sibling) =>
    isEqualPaths(sibling.path, endBlock.path),
  )

  return selectionAt([...endBlock.path.slice(0, -1), index - siblings.length])
}

/**
 * Build the canonical path for a new block about to be inserted as a sibling
 * of `referencePath`, or as a root-level block when `referencePath` is empty.
 */
function newBlockPath(referencePath: Path, key: string): Path {
  return referencePath.length === 0
    ? [{_key: key}]
    : siblingPath(referencePath, key)
}

export const abstractInsertBehaviors = [
  defineBehavior({
    on: 'insert.blocks',
    guard: ({event}) => {
      const onlyBlock =
        event.blocks.length === 1 ? event.blocks.at(0) : undefined

      if (!onlyBlock) {
        return false
      }

      return {onlyBlock}
    },
    actions: [
      ({event}, {onlyBlock}) => [
        raise({
          type: 'insert.block',
          block: onlyBlock,
          placement: event.placement,
          select: event.select ?? 'end',
          ...(event.at ? {at: event.at} : {}),
        }),
      ],
    ],
  }),

  defineBehavior({
    on: 'insert.blocks',
    guard: ({snapshot, event}) => {
      if (event.placement !== 'before' && event.placement !== 'after') {
        return false
      }

      const referenceSelection = event.at ?? snapshot.context.selection

      const referenceBlock = referenceSelection
        ? getEnclosingBlock(
            snapshot,
            event.placement === 'before'
              ? rangeStart(referenceSelection, snapshot.context).path
              : referenceSelection.focus.path,
          )
        : undefined

      const referenceBlockPath: Path = referenceBlock ? referenceBlock.path : []

      return {
        referenceBlockPath,
        originalSelection: snapshot.context.selection,
      }
    },
    actions: [
      ({snapshot, event}, {referenceBlockPath, originalSelection}) => {
        const {actions, firstBlockPath} = raiseSequentialInserts(
          snapshot,
          event,
          referenceBlockPath,
        )

        const select = event.select ?? 'end'

        if (select === 'none') {
          actions.push(
            raise({
              type: 'select',
              at: originalSelection,
            }),
          )
        } else if (select === 'start' && firstBlockPath) {
          actions.push(
            raise({
              type: 'select.block',
              at: firstBlockPath,
              select: 'start',
            }),
          )
        }

        return actions
      },
    ],
  }),

  defineBehavior({
    on: 'insert.blocks',
    guard: ({snapshot, event}) => {
      if (event.placement !== 'auto') {
        return false
      }

      const selection = event.at ?? snapshot.context.selection
      const focusNode = selection
        ? getNode(snapshot, selection.focus.path)
        : undefined

      if (!selection || !focusNode) {
        return false
      }

      const at = {
        ...selection,
        focus: {path: focusNode.path, offset: selection.focus.offset},
      }
      const adjustedSnapshot = {
        ...snapshot,
        context: {
          ...snapshot.context,
          selection: at,
        },
      }

      const focusTextBlock = getFocusTextBlock(adjustedSnapshot)

      if (
        !focusTextBlock ||
        isEmptyTextBlock(snapshot.context, focusTextBlock.node)
      ) {
        return false
      }

      const focusBlockStartPoint = getBlockStartPoint({
        context: snapshot.context,
        block: focusTextBlock,
      })
      const focusBlockEndPoint = getBlockEndPoint({
        context: snapshot.context,
        block: focusTextBlock,
      })
      const focusTextBlockAfter = sliceTextBlock({
        context: snapshot.context,
        block: focusTextBlock.node,
        startPoint: at.focus,
        endPoint: focusBlockEndPoint,
      })

      const isFirstBlockTextBlock = isTextBlockNode(
        snapshot.context,
        event.blocks.at(0),
      )

      return {
        focusTextBlock,
        focusBlockStartPoint,
        focusBlockEndPoint,
        focusTextBlockAfter,
        at,
        originalSelection: snapshot.context.selection,
        isFirstBlockTextBlock,
      }
    },
    actions: [
      (
        {snapshot, event},
        {
          focusTextBlock,
          focusBlockEndPoint,
          focusTextBlockAfter,
          at,
          focusBlockStartPoint,
          isFirstBlockTextBlock,
          originalSelection,
        },
      ) => {
        const referenceBlockPath = focusTextBlock.path
        let firstBlockPath: Path | undefined
        const actions: Array<BehaviorAction> = []

        let index = -1
        for (const block of event.blocks) {
          index++
          const key = getUniqueBlockKey(snapshot, block._key)

          if (index > 0) {
            actions.push(
              raise({
                type: 'insert.block',
                block: key !== block._key ? {...block, _key: key} : block,
                placement: 'after',
                select: 'end',
                at: chainAnchor(
                  snapshot,
                  event.at ?? snapshot.context.selection,
                ),
              }),
            )

            continue
          }

          if (!isEqualSelectionPoints(at.focus, focusBlockEndPoint)) {
            actions.push(
              raise({
                type: 'delete',
                at: {
                  anchor: at.focus,
                  focus: focusBlockEndPoint,
                },
              }),
            )
          }

          if (event.at) {
            actions.push(
              raise({
                type: 'select',
                at: {anchor: at.focus, focus: at.focus},
              }),
            )
          }

          const deletingEndToEnd = isEqualSelectionPoints(
            at.focus,
            focusBlockStartPoint,
          )

          firstBlockPath =
            isTextBlockNode(snapshot.context, block) && !deletingEndToEnd
              ? focusTextBlock.path
              : newBlockPath(referenceBlockPath, key)

          actions.push(
            raise({
              type: 'insert.block',
              block: key !== block._key ? {...block, _key: key} : block,
              placement: 'auto',
              select: 'end',
              ...(event.at ? {at: event.at} : {}),
            }),
          )
        }

        if (!isEmptyTextBlock(snapshot.context, focusTextBlockAfter)) {
          actions.push(
            raise({
              type: 'insert.block',
              block: focusTextBlockAfter,
              placement: 'auto',
              select: (event.select ?? 'end') === 'end' ? 'none' : 'end',
            }),
          )
        }

        if (event.select === 'none') {
          actions.push(
            raise({
              type: 'select',
              at: originalSelection,
            }),
          )
        }

        if (event.select === 'start') {
          if (
            (isEqualSelectionPoints(at.focus, focusBlockStartPoint) ||
              !isFirstBlockTextBlock) &&
            firstBlockPath
          ) {
            actions.push(
              raise({
                type: 'select.block',
                at: firstBlockPath,
                select: 'start',
              }),
            )
          } else {
            actions.push(
              raise({
                type: 'select',
                at: {
                  anchor: at.focus,
                  focus: at.focus,
                },
              }),
            )
          }
        }

        return actions
      },
    ],
  }),

  defineBehavior({
    on: 'insert.blocks',
    guard: ({snapshot, event}) => {
      if (event.placement !== 'auto') {
        return false
      }

      const referenceSelection = event.at ?? snapshot.context.selection

      const referenceBlock = referenceSelection
        ? getFocusBlock({
            ...snapshot,
            context: {...snapshot.context, selection: referenceSelection},
          })
        : undefined

      const referenceBlockPath: Path = referenceBlock ? referenceBlock.path : []

      return {
        referenceBlockPath,
        originalSelection: snapshot.context.selection,
      }
    },
    actions: [
      ({snapshot, event}, {referenceBlockPath, originalSelection}) => {
        const {actions, firstBlockPath} = raiseSequentialInserts(
          snapshot,
          event,
          referenceBlockPath,
        )

        const select = event.select ?? 'end'

        if (select === 'none') {
          actions.push(
            raise({
              type: 'select',
              at: originalSelection,
            }),
          )
        } else if (select === 'start' && firstBlockPath) {
          actions.push(
            raise({
              type: 'select.block',
              at: firstBlockPath,
              select: 'start',
            }),
          )
        }

        return actions
      },
    ],
  }),
  defineBehavior({
    on: 'insert.break',
    actions: [() => [raise({type: 'split'})]],
  }),
  defineBehavior({
    on: 'insert.child',
    guard: ({snapshot}) => {
      const lastBlock = getLastBlock(snapshot)

      if (!lastBlock) {
        return false
      }

      if (snapshot.context.selection) {
        return false
      }

      const lastBlockEndPoint = getBlockEndPoint({
        context: snapshot.context,
        block: lastBlock,
      })

      return {lastBlockEndPoint}
    },
    actions: [
      ({event}, {lastBlockEndPoint}) => [
        raise({
          type: 'select',
          at: {
            anchor: lastBlockEndPoint,
            focus: lastBlockEndPoint,
          },
        }),
        raise(event),
      ],
    ],
  }),
  defineBehavior({
    on: 'insert.child',
    guard: ({snapshot}) => {
      const focusTextBlock = getFocusTextBlock(snapshot)

      return snapshot.context.selection && !focusTextBlock
    },
    actions: [
      ({snapshot, event}) => [
        raise({
          type: 'insert.block',
          block: {
            _type: snapshot.context.schema.block.name,
            children: [
              {
                _type: snapshot.context.schema.span.name,
                text: '',
                marks: [],
              },
            ],
          },
          placement: 'auto',
          select: 'end',
        }),
        raise(event),
      ],
    ],
  }),
  defineBehavior({
    on: 'insert.inline object',
    actions: [
      ({event}) => [
        raise({
          type: 'insert.child',
          child: {
            _type: event.inlineObject.name,
            ...event.inlineObject.value,
          },
        }),
      ],
    ],
  }),
  defineBehavior({
    on: 'insert.soft break',
    actions: [() => [raise({type: 'insert.text', text: '\n'})]],
  }),
  defineBehavior({
    on: 'insert.span',
    guard: ({snapshot}) => !getFocusTextBlock(snapshot),
    actions: [
      ({snapshot, event}) => [
        raise({
          type: 'insert.block',
          block: {
            _type: snapshot.context.schema.block.name,
            children: [
              {
                _type: snapshot.context.schema.span.name,
                text: '',
                marks: [],
              },
            ],
          },
          placement: 'auto',
          select: 'end',
        }),
        raise(event),
      ],
    ],
  }),
  defineBehavior({
    on: 'insert.span',
    guard: ({snapshot, event}) => {
      const focusTextBlock = getFocusTextBlock(snapshot)
      const markDefs =
        event.annotations?.map((annotation) => ({
          _type: annotation.name,
          _key: snapshot.context.keyGenerator(),
          ...annotation.value,
        })) ?? []

      return {markDefs, focusTextBlock}
    },
    actions: [
      ({snapshot, event}, {markDefs, focusTextBlock}) => [
        ...(focusTextBlock
          ? [
              raise({
                type: 'block.set',
                at: focusTextBlock.path,
                props: {
                  markDefs: [
                    ...(focusTextBlock.node.markDefs ?? []),
                    ...markDefs,
                  ],
                },
              }),
            ]
          : []),
        raise({
          type: 'insert.child',
          child: {
            _type: snapshot.context.schema.span.name,
            text: event.text,
            marks: [
              ...(event.decorators ?? []),
              ...markDefs.map((markDef) => markDef._key),
            ],
          },
        }),
      ],
    ],
  }),

  /**
   * When the selection is on an inline object, move the selection past it
   * before inserting text.
   */
  defineBehavior({
    on: 'insert.text',
    guard: ({snapshot, event}) =>
      (event.at === undefined || event.offset === undefined) &&
      isSelectionCollapsed(snapshot) &&
      getFocusInlineObject(snapshot),
    actions: [
      ({event}) => [raise({type: 'move.forward', distance: 1}), raise(event)],
    ],
  }),

  /**
   * If there's an expanded selection, then we delete the selection before we
   * insert the text.
   */
  defineBehavior({
    on: 'insert.text',
    guard: ({snapshot, event}) => {
      if (event.at !== undefined && event.offset !== undefined) {
        return false
      }

      return isSelectionExpanded(snapshot)
    },
    actions: [({event}) => [raise({type: 'delete'}), raise(event)]],
  }),

  /**
   * If there's no selection, then we select the end of the editor before we
   * we insert the text.
   */
  defineBehavior({
    on: 'insert.text',
    guard: ({snapshot, event}) => {
      if (event.at !== undefined && event.offset !== undefined) {
        return false
      }

      if (snapshot.context.selection) {
        return false
      }

      const lastBlok = getLastBlock(snapshot)

      if (!lastBlok) {
        return false
      }

      const endPoint = getBlockEndPoint({
        context: snapshot.context,
        block: lastBlok,
      })
      return {endPoint}
    },
    actions: [
      ({event}, {endPoint}) => [
        raise({
          type: 'select',
          at: {
            anchor: endPoint,
            focus: endPoint,
          },
        }),
        raise(event),
      ],
    ],
  }),
]

function raiseSequentialInserts(
  snapshot: EditorSnapshot,
  event: PickFromUnion<SyntheticBehaviorEvent, 'type', 'insert.blocks'>,
  referenceBlockPath: Path,
): {
  actions: Array<BehaviorAction>
  firstBlockPath: Path | undefined
} {
  // A Behavior can abort any block in the chain, so no anchor names a block
  // raised earlier in it. A `before` anchor is keyed, since a numeric one
  // would name the block just inserted.
  const firstRootBlock = snapshot.context.value.at(0)
  const beforeAnchor =
    event.placement === 'before'
      ? referenceBlockPath.length > 0
        ? selectionAt(referenceBlockPath)
        : (event.at ??
          (firstRootBlock
            ? selectionAt([{_key: firstRootBlock._key}])
            : undefined))
      : undefined
  const actions: Array<BehaviorAction> = []

  if (!beforeAnchor && event.at) {
    actions.push(raise({type: 'select', at: event.at}))
  }

  let firstBlockPath: Path | undefined
  let index = -1
  for (const block of event.blocks) {
    index++
    const key = getUniqueBlockKey(snapshot, block._key)

    if (index === 0) {
      firstBlockPath = newBlockPath(referenceBlockPath, key)
    }

    actions.push(
      raise({
        type: 'insert.block',
        block: key !== block._key ? {...block, _key: key} : block,
        placement: beforeAnchor
          ? 'before'
          : index === 0
            ? event.placement
            : 'after',
        select: 'end',
        ...(beforeAnchor
          ? {at: beforeAnchor}
          : index > 0
            ? {
                at: chainAnchor(
                  snapshot,
                  event.at ?? snapshot.context.selection,
                ),
              }
            : event.at
              ? {at: event.at}
              : {}),
      }),
    )
  }

  return {actions, firstBlockPath}
}
