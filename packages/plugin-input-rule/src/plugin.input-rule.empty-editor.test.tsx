import {defineBehavior, effect, raise} from '@portabletext/editor/behaviors'
import {BehaviorPlugin} from '@portabletext/editor/plugins'
import {createTestEditor} from '@portabletext/editor/test/vitest'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {expect, test, vi} from 'vitest'
import {defineInputRule} from './input-rule'
import {defineInputRuleBehavior} from './plugin.input-rule'

test('Scenario: A rule runs once on text inserted right after the only block is deleted', async () => {
  const onTrigger = vi.fn()
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const {editor} = await createTestEditor({
    keyGenerator,
    initialValue: [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ],
    children: (
      <BehaviorPlugin
        behaviors={[
          defineInputRuleBehavior({
            rules: [
              defineInputRule({
                on: /:/,
                actions: [() => [effect(onTrigger)]],
              }),
            ],
          }),
          defineBehavior({
            on: 'custom.replace all',
            actions: [
              () => [
                raise({type: 'delete.block', at: [{_key: blockKey}]}),
                raise({type: 'insert.text', text: ':'}),
              ],
            ],
          }),
        ]}
      />
    ),
  })

  editor.send({type: 'custom.replace all'})

  expect(toTextspec(editor.getSnapshot().context)).toEqual('B: :|')
  expect(onTrigger).toHaveBeenCalledTimes(1)
})
