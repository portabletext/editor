import {isTextBlockNode} from '@portabletext/schema'
import type {EditorSnapshot} from '../editor/editor-snapshot'
import type {Path} from '../engine/interfaces/path'
import {siblingPath} from '../engine/path/sibling-path'
import {parseBlockAtDestination} from '../internal-utils/parse-block-at-destination'
import {serializePath} from '../paths/serialize-path'
import {isSelectionExpanded} from '../selectors'
import {getFocusBlock} from '../selectors/selector.get-focus-block'
import {getFocusInlineObject} from '../selectors/selector.get-focus-inline-object'
import {getFocusTextBlock} from '../selectors/selector.get-focus-text-block'
import {getLastBlock} from '../selectors/selector.get-last-block'
import {getSelectionStartPoint} from '../selectors/selector.get-selection-start-point'
import {isSelectionCollapsed} from '../selectors/selector.is-selection-collapsed'
import type {PickFromUnion} from '../type-utils'
import {getBlockEndPoint} from '../utils/util.get-block-end-point'
import {getBlockStartPoint} from '../utils/util.get-block-start-point'
import {isEmptyTextBlock} from '../utils/util.is-empty-text-block'
import {isEqualSelectionPoints} from '../utils/util.is-equal-selection-points'
import {sliceTextBlock} from '../utils/util.slice-text-block'
import {forward, raise, type BehaviorAction} from './behavior.types.action'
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
    snapshot.indexMap.has(serializePath([{_key: blockKey}])) ||
    snapshot.context.value.some((block) => block._key === blockKey)
  ) {
    return snapshot.context.keyGenerator()
  }

  return blockKey
}

/**
 * Build a collapsed selection on the start of the block at `path`. Used to
 * anchor subsequent `insert.block` raises when chaining multiple inserts.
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
    on: 'insert.block',
    guard: ({snapshot, event}) =>
      !isTextBlockNode(snapshot.context, event.block) &&
      event.placement === 'auto' &&
      event.at === undefined &&
      isSelectionExpanded(snapshot) &&
      isAcceptedAtSelectionStart(snapshot, event.block),
    actions: [({event}) => [raise({type: 'delete'}), forward(event)]],
  }),

  defineBehavior({
    on: 'insert.blocks',
    guard: ({snapshot, event}) => {
      if (
        event.blocks.length <= 1 ||
        event.placement !== 'auto' ||
        event.at !== undefined ||
        !isSelectionExpanded(snapshot)
      ) {
        return false
      }

      return {
        someBlockAccepted: event.blocks.some((block) =>
          isAcceptedAtSelectionStart(snapshot, block),
        ),
      }
    },
    actions: [
      ({event}, {someBlockAccepted}) => {
        if (!someBlockAccepted) {
          // Nothing would be inserted, and the planner would still delete
          // the selection when it puts the focus block's tail back.
          return []
        }

        return [raise({type: 'delete'}), forward(event)]
      },
    ],
  }),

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
        ? getFocusBlock({
            ...snapshot,
            context: {...snapshot.context, selection: referenceSelection},
          })
        : undefined

      const referenceBlockPath: Path = referenceBlock ? referenceBlock.path : []

      return {referenceBlockPath}
    },
    actions: [
      ({snapshot, event}, {referenceBlockPath}) => {
        const {actions, firstBlockPath, lastBlockPath} = raiseSequentialInserts(
          snapshot,
          event,
          referenceBlockPath,
        )

        const select = event.select ?? 'end'

        if (select === 'start' && firstBlockPath) {
          actions.push(
            raise({
              type: 'select.block',
              at: firstBlockPath,
              select: 'start',
            }),
          )
        }

        if (select === 'end' && lastBlockPath) {
          actions.push(
            raise({
              type: 'select.block',
              at: lastBlockPath,
              select: 'end',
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
        let previousBlockPath: Path | undefined
        let firstBlockPath: Path | undefined
        const actions: Array<BehaviorAction> = []

        let index = -1
        for (const block of event.blocks) {
          index++

          if (index === 0) {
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

            const key = getUniqueBlockKey(snapshot, block._key)

            const deletingEndToEnd = isEqualSelectionPoints(
              at.focus,
              focusBlockStartPoint,
            )

            if (isTextBlockNode(snapshot.context, block) && !deletingEndToEnd) {
              firstBlockPath = focusTextBlock.path
              previousBlockPath = focusTextBlock.path
            } else {
              firstBlockPath = newBlockPath(referenceBlockPath, key)
              previousBlockPath = firstBlockPath
            }

            actions.push(
              raise({
                type: 'insert.block',
                block: key !== block._key ? {...block, _key: key} : block,
                placement: 'auto',
                select: 'end',
                ...(event.at ? {at: event.at} : {}),
              }),
            )

            continue
          }

          if (index === event.blocks.length - 1) {
            const lastKey = getUniqueBlockKey(snapshot, block._key)

            actions.push(
              raise({
                type: 'insert.block',
                block:
                  lastKey !== block._key ? {...block, _key: lastKey} : block,
                placement: 'after',
                select: 'end',
                at: previousBlockPath
                  ? selectionAt(previousBlockPath)
                  : undefined,
              }),
            )

            previousBlockPath = newBlockPath(referenceBlockPath, lastKey)

            continue
          }

          const key = getUniqueBlockKey(snapshot, block._key)

          actions.push(
            raise({
              type: 'insert.block',
              block: key !== block._key ? {...block, _key: key} : block,
              placement: 'after',
              select: previousBlockPath ? 'none' : 'end',
              at: previousBlockPath
                ? selectionAt(previousBlockPath)
                : undefined,
            }),
          )

          previousBlockPath = newBlockPath(referenceBlockPath, key)
        }

        if (!isEmptyTextBlock(snapshot.context, focusTextBlockAfter)) {
          actions.push(
            raise({
              type: 'insert.block',
              block: focusTextBlockAfter,
              placement: 'auto',
              select: event.select === 'end' ? 'none' : 'end',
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
        const {actions, firstBlockPath, lastBlockPath} = raiseSequentialInserts(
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
        } else if (lastBlockPath) {
          actions.push(
            raise({
              type: 'select.block',
              at: lastBlockPath,
              select: 'end',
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
  lastBlockPath: Path | undefined
} {
  let firstBlockPath: Path | undefined
  let lastBlockPath: Path | undefined
  let previousBlockPath: Path | undefined
  const actions: Array<BehaviorAction> = []

  let index = -1
  for (const block of event.blocks) {
    index++
    const key = getUniqueBlockKey(snapshot, block._key)
    const blockPath: Path = newBlockPath(referenceBlockPath, key)

    if (index === 0) {
      firstBlockPath = blockPath
    }

    if (index === event.blocks.length - 1) {
      lastBlockPath = blockPath
    }

    actions.push(
      raise({
        type: 'insert.block',
        block: key !== block._key ? {...block, _key: key} : block,
        placement: index === 0 ? event.placement : 'after',
        select: 'none',
        ...(previousBlockPath
          ? {at: selectionAt(previousBlockPath)}
          : event.at
            ? {at: event.at}
            : {}),
      }),
    )

    previousBlockPath = blockPath
  }

  return {actions, firstBlockPath, lastBlockPath}
}

/**
 * Whether `insert.block` would accept `block` once `delete` has collapsed
 * the selection to its start. The insert parses the block against the
 * schema at its destination and does nothing when the block is rejected, so
 * deleting first would lose the selected content for nothing.
 */
function isAcceptedAtSelectionStart(
  snapshot: EditorSnapshot,
  block: unknown,
): boolean {
  const selectionStartPoint = getSelectionStartPoint(snapshot)

  if (!selectionStartPoint) {
    return false
  }

  return (
    parseBlockAtDestination({
      snapshot,
      block,
      destinationPath: selectionStartPoint.path,
      // Only the verdict is used, so don't advance the editor's key sequence.
      keyGenerator: () => '',
    }) !== undefined
  )
}
