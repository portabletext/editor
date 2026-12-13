import {pluginUndoing} from '../engine-plugins/engine-plugin.undoing'
import {pluginWithoutHistory} from '../engine-plugins/engine-plugin.without-history'
import {withoutNormalizing} from '../engine/editor/normalize'
import {inverseOperation} from '../engine/operation/inverse-operation'
import {createHistory, undo} from '../history'
import {applyDeselect} from '../internal-utils/apply-selection'
import type {OperationImplementation} from './operation.types'

export const historyUndoOperationImplementation: OperationImplementation<
  'history.undo'
> = ({operation}) => {
  const editor = operation.editor

  undo(
    () => editor.history,
    (operations) => {
      const reversedOperations = operations.map(inverseOperation).reverse()

      try {
        withoutNormalizing(editor, () => {
          pluginUndoing(editor, () => {
            pluginWithoutHistory(editor, () => {
              reversedOperations.forEach((op) => {
                editor.apply(op)
              })
            })
          })
        })
      } catch (err) {
        console.error(
          `Could not perform 'history.undo' operation: ${err instanceof Error ? err.message : err}`,
        )

        applyDeselect(editor)
        editor.history = createHistory()
        editor.onChange()
        return false
      }
      return undefined
    },
  )
}
