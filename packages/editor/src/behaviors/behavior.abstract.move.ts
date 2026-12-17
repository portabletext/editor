import {getSibling} from '@portabletext/traversal'
import {raise} from './behavior.types.action'
import {defineBehavior} from './behavior.types.behavior'

export const abstractMoveBehaviors = [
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
