import type {EditorSchema} from '@portabletext/editor'
import {raise} from '@portabletext/editor/behaviors'
import {getPathSubSchema} from '@portabletext/editor/traversal'
import {defineInputRule} from './input-rule'

export function createStockTickerRule(config: {
  stockTickerObject: (context: {
    schema: EditorSchema
    symbol: string
  }) => {name: string; value?: {[prop: string]: unknown}} | undefined
}) {
  return defineInputRule({
    on: /\{(?<symbol>.+)\}/,
    guard: ({snapshot, event}) => {
      const match = event.matches.at(0)

      if (!match) {
        return false
      }

      const symbolMatch = match.groups['symbol']

      if (symbolMatch === undefined) {
        return false
      }

      const subSchema = getPathSubSchema(snapshot, event.focusBlock.path)

      if (!subSchema) {
        return false
      }

      const stockTickerObject = config.stockTickerObject({
        schema: subSchema,
        symbol: symbolMatch.text,
      })

      if (!stockTickerObject) {
        return false
      }

      return {match, stockTickerObject}
    },
    actions: [
      ({snapshot, event}, {match, stockTickerObject}) => {
        const stockTickerKey = snapshot.context.keyGenerator()

        return [
          raise({
            type: 'delete',
            at: match.targetOffsets,
          }),
          raise({
            type: 'insert.child',
            child: {
              ...stockTickerObject.value,
              _key: stockTickerKey,
              _type: stockTickerObject.name,
            },
          }),
          raise({
            type: 'select',
            at: {
              anchor: {
                path: [
                  ...event.focusBlock.path,
                  'children',
                  {_key: stockTickerKey},
                ],
                offset: 0,
              },
              focus: {
                path: [
                  ...event.focusBlock.path,
                  'children',
                  {_key: stockTickerKey},
                ],
                offset: 0,
              },
            },
          }),
        ]
      },
    ],
  })
}
