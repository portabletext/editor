import {
  getChildren,
  getNode,
  getSibling,
  pathContains,
  pathEquals,
} from '@portabletext/traversal'
import {parentPath} from '../engine/path/parent-path'
import {raise} from './behavior.types.action'
import {defineBehavior} from './behavior.types.behavior'

export const abstractMoveBehaviors = [
  defineBehavior({
    on: 'move.block',
    guard: ({snapshot, event}) => {
      const originEntry = getNode(snapshot, event.at)
      const destinationEntry = getNode(snapshot, event.to)

      if (!originEntry || !destinationEntry) {
        return false
      }

      // Moving a block onto its own resolved path is a no-op. Bailing here
      // avoids decomposing into an unset+insert pair where the insert's
      // keyed path no longer resolves after the unset, which the apply
      // layer would throw on and leave the source block eaten.
      if (pathEquals(originEntry.path, destinationEntry.path)) {
        return false
      }

      const siblings = getChildren(snapshot, parentPath(originEntry.path))
      const originIndex = siblings.findIndex(
        (sibling) => sibling.node._key === originEntry.node._key,
      )
      const sameParent = pathEquals(
        parentPath(originEntry.path),
        parentPath(destinationEntry.path),
      )
      // Direction is meaningful only when origin and destination share a
      // parent. A destination in another container can reuse the key of one
      // of the origin's siblings, so the key lookup alone is not enough. For
      // cross-container moves `destinationIndex` is -1, falling back to
      // `position: 'before'`, which inserts the block immediately before the
      // destination inside its container.
      const destinationIndex = sameParent
        ? siblings.findIndex(
            (sibling) => sibling.node._key === destinationEntry.node._key,
          )
        : -1
      const movingDown =
        originIndex !== -1 &&
        destinationIndex !== -1 &&
        originIndex < destinationIndex

      const selection = snapshot.context.selection
      const movedSelection =
        selection &&
        sameParent &&
        (pathContains(originEntry.path, selection.anchor.path) ||
          pathContains(originEntry.path, selection.focus.path))
          ? selection
          : undefined

      return {
        originEntry,
        destinationEntry,
        movingDown,
        movedSelection,
      }
    },
    actions: [
      (_, {originEntry, destinationEntry, movingDown, movedSelection}) => [
        raise({type: 'unset', at: originEntry.path}),
        raise({
          type: 'insert',
          at: destinationEntry.path,
          value: originEntry.node,
          position: movingDown ? 'after' : 'before',
        }),
        ...(movedSelection
          ? [raise({type: 'select', at: movedSelection})]
          : []),
      ],
    ],
  }),
  defineBehavior({
    on: 'move.block up',
    guard: ({snapshot, event}) => {
      const previousSibling = getSibling(snapshot, event.at, {
        direction: 'backward',
      })

      if (previousSibling) {
        return {
          previousSibling,
          savedSelection: snapshot.context.selection,
        }
      }

      return false
    },
    actions: [
      ({event}, {previousSibling, savedSelection}) => {
        const actions = [
          raise({
            type: 'move.block',
            at: event.at,
            to: previousSibling.path,
          }),
        ]

        if (savedSelection) {
          actions.push(raise({type: 'select', at: savedSelection}))
        }

        return actions
      },
    ],
  }),
  defineBehavior({
    on: 'move.block down',
    guard: ({snapshot, event}) => {
      const nextSibling = getSibling(snapshot, event.at, {direction: 'forward'})

      if (nextSibling) {
        return {
          nextSibling,
          savedSelection: snapshot.context.selection,
        }
      }

      return false
    },
    actions: [
      ({event}, {nextSibling, savedSelection}) => {
        const actions = [
          raise({
            type: 'move.block',
            at: event.at,
            to: nextSibling.path,
          }),
        ]

        if (savedSelection) {
          actions.push(raise({type: 'select', at: savedSelection}))
        }

        return actions
      },
    ],
  }),
]
