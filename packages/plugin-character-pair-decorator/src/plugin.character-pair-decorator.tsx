import type {EditorContext} from '@portabletext/editor'
import {
  InputRulePlugin,
  type InputRuleGuard,
} from '@portabletext/plugin-input-rule'
import {useMemo} from 'react'
import {createCharacterPairRule} from './rule.character-pair'

/**
 * @public
 */
export function CharacterPairDecoratorPlugin(props: {
  decorator: ({
    context,
    schema,
  }: {
    context: Pick<EditorContext, 'schema'>
    /**
     * @deprecated Use `context.schema` instead
     */
    schema: EditorContext['schema']
  }) => string | undefined
  pair: {char: string; amount: number}
  /**
   * Runs after the plugin has found a pair it can decorate. Return `false`
   * to leave the pair as typed, for example while the caret is in code.
   */
  guard?: InputRuleGuard
}) {
  const rules = useMemo(
    () => [
      createCharacterPairRule({
        decorator: props.decorator,
        pair: props.pair,
        guard: props.guard,
      }),
    ],
    [props.decorator, props.pair, props.guard],
  )

  return <InputRulePlugin rules={rules} />
}
