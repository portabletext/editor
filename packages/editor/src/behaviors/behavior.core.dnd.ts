import {isSpan, isTextBlock, type PortableTextBlock} from '@portabletext/schema'
import {
  getBlock,
  getChildren,
  getEnclosingBlock,
  getLeaf,
} from '@portabletext/traversal'
import type {EditorSnapshot} from '../editor/editor-snapshot'
import type {Path} from '../engine/interfaces/path'
import type {Point} from '../engine/interfaces/point'
import {isAncestorPath} from '../engine/path/is-ancestor-path'
import {parentPath} from '../engine/path/parent-path'
import {pathEquals} from '../engine/path/path-equals'
import {siblingPath} from '../engine/path/sibling-path'
import {comparePoints} from '../engine/point/compare-points'
import {isCollapsedRange} from '../engine/range/is-collapsed-range'
import {rangeEdges} from '../engine/range/range-edges'
import {getCompoundClientRect} from '../internal-utils/compound-client-rect'
import {getDragSelection} from '../selectors/drag-selection'
import {getFocusBlock} from '../selectors/selector.get-focus-block'
import {getFocusInlineObject} from '../selectors/selector.get-focus-inline-object'
import {getFocusTextBlock} from '../selectors/selector.get-focus-text-block'
import {getFragment} from '../selectors/selector.get-fragment'
import {isOverlappingSelection} from '../selectors/selector.is-overlapping-selection'
import {isSelectingEntireBlocks} from '../selectors/selector.is-selecting-entire-blocks'
import type {EditorSelection} from '../types/editor'
import {getBlockEndPoint} from '../utils/util.get-block-end-point'
import {getBlockStartPoint} from '../utils/util.get-block-start-point'
import {isEmptyTextBlock} from '../utils/util.is-empty-text-block'
import {isEqualSelectionPoints} from '../utils/util.is-equal-selection-points'
import {isKeyedSegment} from '../utils/util.is-keyed-segment'
import {effect, forward, raise} from './behavior.types.action'
import {defineBehavior} from './behavior.types.behavior'
import {fitBlocksToDestination} from './fit-blocks-to-destination'

/**
 * Self-drop suppression: returns true when the drop position lands inside the
 * drag origin in a way that would make the drop a no-op.
 *
 * Two expanded selections that only touch at a single endpoint are not treated
 * as a self-drop: the drop position covers an adjacent block (typical when
 * dragging a block-object onto the next block via the expanded fallback in
 * `getEventPosition`), so the drop should go through.
 *
 * Chrome drags emit a collapsed selection pointing AT the dragged container.
 * A drop position whose path descends into that container is dropping the
 * container into itself; suppress it.
 */
function isDropTargetingDragOrigin(
  dropSelection: NonNullable<EditorSelection>,
  dragOriginSelection: NonNullable<EditorSelection>,
  snapshot: EditorSnapshot,
): boolean {
  if (isCollapsedRange(dragOriginSelection)) {
    const originPath = dragOriginSelection.anchor.path
    if (
      isAncestorPath(originPath, dropSelection.anchor.path) ||
      isAncestorPath(originPath, dropSelection.focus.path)
    ) {
      return true
    }
  }

  const overlapping = isOverlappingSelection(dropSelection)({
    ...snapshot,
    context: {
      ...snapshot.context,
      selection: dragOriginSelection,
    },
  })

  if (!overlapping) {
    return false
  }

  if (
    isCollapsedRange(dropSelection) ||
    isCollapsedRange(dragOriginSelection)
  ) {
    return true
  }

  const root = {value: snapshot.context.value}
  const [startA, endA] = rangeEdges(dropSelection, root)
  const [startB, endB] = rangeEdges(dragOriginSelection, root)

  if (
    comparePoints(endA, startB, root) === 0 ||
    comparePoints(endB, startA, root) === 0
  ) {
    return false
  }

  return true
}

export const coreDndBehaviors = [
  /**
   * Core Behavior that:
   * 1. Calculates and selects a "drag selection"
   * 2. Constructs and sets a drag ghost element
   * 3. Forwards the dragstart event
   */
  defineBehavior({
    on: 'drag.dragstart',
    guard: ({snapshot, dom, event}) => {
      const dragSelection = getDragSelection({
        snapshot,
        eventSelection: event.position.selection,
      })
      const selectingEntireBlocks = isSelectingEntireBlocks({
        ...snapshot,
        context: {
          ...snapshot.context,
          selection: dragSelection,
        },
      })
      const dragSnapshot = {
        ...snapshot,
        context: {
          ...snapshot.context,
          selection: dragSelection,
        },
      }
      const draggedDomNodes = {
        blockNodes: dom.getBlockNodes(dragSnapshot),
        childNodes: dom.getChildNodes(dragSnapshot),
      }

      return {
        draggedDomNodes,
        selectingEntireBlocks,
      }
    },
    actions: [
      ({dom, event}, {draggedDomNodes, selectingEntireBlocks}) => {
        const dragGhost = document.createElement('div')
        const nodes = selectingEntireBlocks
          ? draggedDomNodes.blockNodes
          : draggedDomNodes.childNodes

        // Clone the DOM Nodes so they won't be visually clipped by scroll-containers etc.
        for (const clone of nodes.map((node) => node.cloneNode(true))) {
          if (selectingEntireBlocks && clone instanceof HTMLElement) {
            clone.style.position = 'relative'
          }
          dragGhost.appendChild(clone)
        }

        if (selectingEntireBlocks) {
          // Setting the `data-dragged` attribute so the consumer can style the element while it’s dragged
          dragGhost.setAttribute('data-dragged', '')
        }

        dragGhost.style.position = 'absolute'
        dragGhost.style.left = '-99999px'
        dragGhost.style.boxSizing = 'border-box'
        document.body.appendChild(dragGhost)

        const rect = getCompoundClientRect(nodes)
        const x = event.originEvent.clientX - rect.left
        const y = event.originEvent.clientY - rect.top
        dragGhost.style.width = `${rect.width}px`
        dragGhost.style.height = `${rect.height}px`

        return [
          effect(() => {
            dom.setDragGhost({
              event,
              ghost: {element: dragGhost, x, y},
            })
          }),
          forward(event),
        ]
      },
    ],
  }),

  defineBehavior({
    on: 'drag.dragover',
    guard: ({snapshot, event}) => {
      const dropFocusBlock = getFocusBlock({
        ...snapshot,
        context: {...snapshot.context, selection: event.position.selection},
      })
      if (
        !dropFocusBlock ||
        isTextBlock(snapshot.context, dropFocusBlock.node) ||
        !event.dragOrigin
      ) {
        return false
      }
      const dragSelection = getDragSelection({
        eventSelection: event.dragOrigin.selection,
        snapshot,
      })
      const dragSnapshot = {
        ...snapshot,
        context: {...snapshot.context, selection: dragSelection},
      }
      return (
        isSelectingEntireBlocks(dragSnapshot) &&
        !isDropTargetingDragOrigin(
          event.position.selection,
          dragSelection,
          snapshot,
        )
      )
    },
    actions: [],
  }),

  /**
   * When dragging over the drag origin, we don't want to show the caret in the
   * text.
   */
  defineBehavior({
    on: 'drag.dragover',
    guard: ({snapshot, event}) => {
      const dragOrigin = event.dragOrigin
      const draggingOverDragOrigin = dragOrigin
        ? isDropTargetingDragOrigin(
            event.position.selection,
            dragOrigin.selection,
            snapshot,
          )
        : false

      return draggingOverDragOrigin
    },
    actions: [],
  }),

  /**
   * If the drop position overlaps the drag origin, then the event should be
   * cancelled.
   */
  defineBehavior({
    on: 'drag.drop',
    guard: ({snapshot, event}) => {
      const dragOrigin = event.dragOrigin
      const dropPosition = event.position.selection
      const droppingOnDragOrigin = dragOrigin
        ? isDropTargetingDragOrigin(
            dropPosition,
            dragOrigin.selection,
            snapshot,
          )
        : false
      return droppingOnDragOrigin
    },
    actions: [],
  }),
  /**
   * If we drop and have access to a drag origin, then we can deserialize
   * without creating a new selection.
   */
  defineBehavior({
    on: 'drag.drop',
    guard: ({event}) => event.dragOrigin !== undefined,
    actions: [
      ({event}) => [
        raise({
          type: 'deserialize',
          originEvent: event,
        }),
      ],
    ],
  }),
  /**
   * Otherwise, we should to create a new selection.
   */
  defineBehavior({
    on: 'drag.drop',
    actions: [
      ({event}) => [
        raise({
          type: 'select',
          at: event.position.selection,
        }),
        raise({
          type: 'deserialize',
          originEvent: event,
        }),
      ],
    ],
  }),

  /**
   * Core Behavior that uses the drag origin to mimic a move operation during
   * internal dragging.
   */
  defineBehavior({
    on: 'deserialization.success',
    guard: ({snapshot, event}) => {
      if (
        event.originEvent.type !== 'drag.drop' ||
        event.originEvent.dragOrigin === undefined
      ) {
        return false
      }

      const dragOrigin = event.originEvent.dragOrigin
      const dragSelection = getDragSelection({
        eventSelection: dragOrigin.selection,
        snapshot,
      })
      const dropPosition = event.originEvent.position.selection
      const droppingOnDragOrigin = dragOrigin
        ? isDropTargetingDragOrigin(dropPosition, dragSelection, snapshot)
        : false

      const dragSnapshot = {
        ...snapshot,
        context: {
          ...snapshot.context,
          selection: dragSelection,
        },
      }

      const draggingEntireBlocks = isSelectingEntireBlocks(dragSnapshot)

      // A collapsed drag on a single inline object: the moved object keeps its
      // `_key`, so it can be re-selected at the destination after the move. A
      // text-range drag ending on an inline object is excluded by the
      // collapsed-range guard so we don't mistake it for a single-object drag.
      const movedInlineObjectKey =
        !draggingEntireBlocks && isCollapsedRange(dragSelection)
          ? getFocusInlineObject(dragSnapshot)?.node._key
          : undefined

      const draggedNodes = getFragment(dragSnapshot)
      // An entire-blocks drag moves nodes the document already holds, so it
      // carries those nodes rather than `event.data`, the lossy round-trip
      // the Portable Text converter made of them. `getFragment` slices and
      // leniently parses a text block whose own endpoints bound the
      // selection, so each node is read back from the document by its path.
      const movedBlocks = draggingEntireBlocks
        ? draggedNodes.flatMap(
            (entry) => getBlock(snapshot, entry.path)?.node ?? [],
          )
        : event.data
      const dropSnapshot = {
        ...snapshot,
        context: {
          ...snapshot.context,
          selection: dropPosition,
        },
      }

      const destination = draggingEntireBlocks
        ? getMoveDestination(snapshot, dropPosition, event.originEvent)
        : undefined
      // The moved nodes land in the array that holds the destination block,
      // which is not the array the drop position names: a chrome drop names a
      // container, and the nodes land among its content. Fitting asks that
      // same array what it accepts, so a type it rejects is left behind
      // rather than inserted raw.
      const destinationSnapshot = destination
        ? {
            ...snapshot,
            context: {
              ...snapshot.context,
              selection: {
                anchor: {path: destination.path, offset: 0},
                focus: {path: destination.path, offset: 0},
              },
            },
          }
        : dropSnapshot
      const fittedBlocks = fitBlocksToDestination(
        destinationSnapshot,
        movedBlocks,
      )

      // A collapsed drop strictly inside a non-empty text block's own
      // characters (not on an inline object leaf, which snaps like a void)
      // resolves 'auto' placement to `split-insert` instead of snapping the
      // dragged block before or after the hovered block.
      const focusTextBlock = getFocusTextBlock(dropSnapshot)
      const droppedInsideTextBlock =
        isCollapsedRange(dropPosition) &&
        focusTextBlock !== undefined &&
        !isEmptyTextBlock(snapshot.context, focusTextBlock.node) &&
        getFocusInlineObject(dropSnapshot) === undefined &&
        !isEqualSelectionPoints(
          dropPosition.focus,
          getBlockStartPoint({
            context: snapshot.context,
            block: focusTextBlock,
          }),
        ) &&
        !isEqualSelectionPoints(
          dropPosition.focus,
          getBlockEndPoint({context: snapshot.context, block: focusTextBlock}),
        ) &&
        fittedBlocks.length > 0

      // Entire blocks that snap before or after the hovered block move by raw
      // `unset` and `insert` of the nodes themselves, the way `move.block`
      // does. Routing them through `insert.blocks` would parse them against
      // the schema a second time and strip whatever it does not declare. A
      // drop inside a text block splits that block instead of snapping beside
      // it, which only `insert.blocks` does.
      const moveDestination = droppedInsideTextBlock ? undefined : destination

      if (!droppingOnDragOrigin) {
        return {
          dropPosition,
          draggingEntireBlocks,
          draggedNodes,
          dragOrigin,
          originEvent: event.originEvent,
          fittedBlocks,
          movedInlineObjectKey,
          droppedInsideTextBlock,
          moveDestination,
        }
      }

      return false
    },
    actions: [
      (
        {snapshot},
        {
          draggingEntireBlocks,
          draggedNodes,
          dragOrigin,
          dropPosition,
          originEvent,
          fittedBlocks,
          movedInlineObjectKey,
          droppedInsideTextBlock,
          moveDestination,
        },
      ) => {
        // Nothing survives `fitBlocksToDestination`: leave the source where
        // it is instead of deleting it with nothing to show for the drop.
        if (fittedBlocks.length === 0) {
          return []
        }

        if (moveDestination) {
          // A block landing beside a different node that already carries its
          // `_key` would be renamed by the apply layer, under a key the
          // selection below cannot name. Rename it here instead, the way
          // `insert.blocks` does. A sibling that is itself dragged leaves
          // the array before the insert, so its key is free.
          const takenKeys = new Set(
            getChildren(snapshot, parentPath(moveDestination.path))
              .filter(
                (sibling) =>
                  !draggedNodes.some((entry) =>
                    pathEquals(entry.path, sibling.path),
                  ),
              )
              .map((sibling) => sibling.node._key),
          )
          const movedBlocks = fittedBlocks.map((block) =>
            takenKeys.has(block._key)
              ? {...block, _key: snapshot.context.keyGenerator()}
              : block,
          )
          const lastMovedBlock = movedBlocks.at(-1)!

          return [
            raise({type: 'select', at: dropPosition}),
            ...draggedNodes.map((entry) =>
              raise({
                type: 'unset',
                at: entry.path,
              }),
            ),
            // Every insert anchors on the destination block, so an `after`
            // drop inserts back to front to end up in the dragged order.
            ...(moveDestination.position === 'before'
              ? movedBlocks
              : [...movedBlocks].reverse()
            ).map((block) =>
              raise({
                type: 'insert',
                at: moveDestination.path,
                value: block,
                position: moveDestination.position,
              }),
            ),
            raise({
              type: 'select',
              at: getBlockEndSelection(
                snapshot,
                lastMovedBlock,
                siblingPath(moveDestination.path, lastMovedBlock._key),
              ),
            }),
          ]
        }

        // The dropped object lives in the drop position's block, keyed by its
        // preserved `_key`. Re-selecting it keeps the moved inline object
        // selected, mirroring inserting an inline object, instead of leaving
        // the caret on the span that follows it.
        const movedInlineObjectPath = movedInlineObjectKey
          ? [
              ...dropPosition.anchor.path.slice(0, -2),
              'children' as const,
              {_key: movedInlineObjectKey},
            ]
          : undefined
        const movedInlineObjectSelection = movedInlineObjectPath
          ? {
              anchor: {path: movedInlineObjectPath, offset: 0},
              focus: {path: movedInlineObjectPath, offset: 0},
            }
          : undefined
        // Source removal mirrors what the serializer carried: per dragged
        // node for an entire-blocks drag, by text range for a partial drag.
        const deleteEvents = draggingEntireBlocks
          ? draggedNodes.map((entry) =>
              raise({
                type: 'unset',
                at: entry.path,
              }),
            )
          : [
              raise({
                type: 'delete',
                at: dragOrigin.selection,
              }),
            ]

        return [
          raise({
            type: 'select',
            at: dropPosition,
          }),
          ...deleteEvents,
          raise({
            type: 'insert.blocks',
            blocks: fittedBlocks,
            placement: draggingEntireBlocks
              ? droppedInsideTextBlock
                ? 'auto'
                : originEvent.position.block === 'start'
                  ? 'before'
                  : 'after'
              : 'auto',
            select: movedInlineObjectSelection ? 'none' : undefined,
          }),
          ...(movedInlineObjectSelection
            ? [raise({type: 'select', at: movedInlineObjectSelection})]
            : []),
        ]
      },
    ],
  }),
]

/**
 * The collapsed selection on the end of `block` once it sits at `blockPath`.
 *
 * `select.block` with `select: 'end'` resolves a block object or a container
 * to its own path, which the `select` operation then descends to the node's
 * FIRST leaf: the caret would land at the top of a moved container instead of
 * its end. Walking `block`'s own structure names the end leaf for a text
 * block, a block object and a container alike.
 */
function getBlockEndSelection(
  snapshot: EditorSnapshot,
  block: PortableTextBlock,
  blockPath: Path,
): NonNullable<EditorSelection> {
  const blockSnapshot = {
    ...snapshot,
    context: {...snapshot.context, value: [block]},
    indexMap: new Map<string, number>(),
  }
  const leaf = getLeaf(blockSnapshot, [{_key: block._key}], {edge: 'end'})
  const point = {
    path: [...blockPath, ...(leaf?.path ?? [{_key: block._key}]).slice(1)],
    offset:
      leaf && isSpan(snapshot.context, leaf.node) ? leaf.node.text.length : 0,
  }

  return {anchor: point, focus: point}
}

/**
 * Resolve the block the dragged nodes snap next to, and which side of it they
 * land on. `undefined` when the drop position names no block, which leaves the
 * drop to the `insert.blocks` path.
 */
function getMoveDestination(
  snapshot: EditorSnapshot,
  dropPosition: NonNullable<EditorSelection>,
  originEvent: {position: {block: 'start' | 'end'}},
): {path: Path; position: 'before' | 'after'} | undefined {
  const position = originEvent.position.block === 'start' ? 'before' : 'after'
  const [startPoint, endPoint] = rangeEdges(dropPosition, {
    value: snapshot.context.value,
  })
  const edgePoint: Point = position === 'before' ? startPoint : endPoint

  // A drop onto a container itself (chrome drop) names the container, whose
  // own content is the destination array. Descending to its edge leaf puts
  // the moved nodes inside it rather than beside it.
  const leaf = getLeaf(snapshot, edgePoint.path, {
    edge: position === 'before' ? 'start' : 'end',
  })
  const destination = getEnclosingBlock(snapshot, leaf?.path ?? edgePoint.path)

  return destination && isKeyedSegment(destination.path.at(-1))
    ? {path: destination.path, position}
    : undefined
}
