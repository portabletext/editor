import type {EditorContext} from '@portabletext/editor'
import {defineBehavior, raise} from '@portabletext/editor/behaviors'
import * as selectors from '@portabletext/editor/selectors'
import {isSpan} from '@portabletext/editor/utils'
import {
  getPathSubSchema,
  getSibling,
  getTextBlock,
} from '@portabletext/traversal'

export type ObjectWithOptionalKey = {
  _type: string
  _key?: string
  [other: string]: unknown
}

export type MarkdownBehaviorsConfig = {
  horizontalRuleObject?: ({
    context,
  }: {
    context: Pick<EditorContext, 'schema' | 'keyGenerator'>
  }) => ObjectWithOptionalKey | undefined
  defaultStyle?: ({
    context,
  }: {
    context: Pick<EditorContext, 'schema'>
  }) => string | undefined
}

export function createMarkdownBehaviors(config: MarkdownBehaviorsConfig) {
  const automaticHrOnPaste = defineBehavior({
    on: 'clipboard.paste',
    guard: ({snapshot, event}) => {
      const text = event.originEvent.dataTransfer.getData('text/plain')
      const hrRegExp = /^(---)$|^(—-)$|^(___)$|^(\*\*\*)$/
      const hrCharacters = text.match(hrRegExp)?.[0]
      const focusBlock = selectors.getFocusBlock(snapshot)
      const focusTextBlock = selectors.getFocusTextBlock(snapshot)

      const focusSubSchema = focusBlock
        ? getPathSubSchema(snapshot, focusBlock.path)
        : undefined

      if (!focusBlock || !focusSubSchema) {
        return false
      }

      const hrObject = config.horizontalRuleObject?.({
        context: {
          schema: focusSubSchema,
          keyGenerator: snapshot.context.keyGenerator,
        },
      })

      if (!hrCharacters || !hrObject) {
        return false
      }

      return {hrCharacters, hrObject, focusBlock, focusTextBlock}
    },
    actions: [
      (_, {hrCharacters}) => [
        raise({
          type: 'insert.text',
          text: hrCharacters,
        }),
      ],
      ({snapshot}, {hrObject, focusBlock, focusTextBlock}) =>
        focusTextBlock
          ? [
              raise({
                type: 'insert.block',
                block: {
                  _type: snapshot.context.schema.block.name,
                  children: focusTextBlock.node.children,
                },
                placement: 'after',
              }),
              raise({
                type: 'insert.block',
                block: hrObject,
                placement: 'after',
              }),
              raise({
                type: 'delete.block',
                at: focusBlock.path,
              }),
            ]
          : [
              raise({
                type: 'insert.block',
                block: hrObject,
                placement: 'after',
              }),
            ],
    ],
  })

  const clearStyleOnBackspace = defineBehavior({
    on: 'delete.backward',
    guard: ({snapshot}) => {
      const selectionCollapsed = selectors.isSelectionCollapsed(snapshot)
      const focusTextBlock = selectors.getFocusTextBlock(snapshot)
      const focusSpan = selectors.getFocusSpan(snapshot)

      if (!selectionCollapsed || !focusTextBlock || !focusSpan) {
        return false
      }

      const atTheBeginningOfBLock =
        focusTextBlock.node.children[0]._key === focusSpan.node._key &&
        snapshot.context.selection?.focus.offset === 0

      if (!atTheBeginningOfBLock) {
        // A style can only clear at the start of the block; resolving the
        // sub-schema and calling the consumer's `defaultStyle` callback on
        // every other backspace is wasted work with a consumer-visible
        // call frequency.
        return false
      }

      const previousSibling = getSibling(snapshot, focusTextBlock.path, {
        direction: 'backward',
      })

      const previousTextBlock = previousSibling
        ? getTextBlock(snapshot, previousSibling.path)
        : undefined

      const previousSiblingHasTextContent =
        previousTextBlock !== undefined &&
        !previousTextBlock.node.children.every(
          (child) => isSpan(snapshot.context, child) && child.text === '',
        )

      if (previousSibling && !previousSiblingHasTextContent) {
        // An empty or object previous block takes priority over clearing
        // the style: falling through lets core's own Backspace handling
        // (list clearing, block removal) run on it first.
        return false
      }

      const subSchema = getPathSubSchema(snapshot, focusTextBlock.path)

      if (!subSchema) {
        return false
      }

      const defaultStyle = config.defaultStyle?.({
        context: {schema: subSchema},
      })

      if (defaultStyle && focusTextBlock.node.style !== defaultStyle) {
        return {defaultStyle, focusTextBlock}
      }

      return false
    },
    actions: [
      (_, {defaultStyle, focusTextBlock}) => [
        raise({
          type: 'block.set',
          props: {style: defaultStyle},
          at: focusTextBlock.path,
        }),
      ],
    ],
  })

  const markdownBehaviors = [automaticHrOnPaste, clearStyleOnBackspace]

  return markdownBehaviors
}
