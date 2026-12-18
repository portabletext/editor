import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, onTestFinished, test, vi} from 'vitest'
import {createTestEditor} from '../src/test/vitest'

describe('Setup', () => {
  test('Scenario: Unknown block object', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => consoleError.mockRestore())
    const keyGenerator = createTestKeyGenerator()
    const initialValue = [
      {
        _key: keyGenerator(),
        _type: 'block',
        children: [{_type: 'span', _key: keyGenerator(), text: 'foo'}],
      },
      {
        _key: keyGenerator(),
        _type: 'image',
      },
      {
        _key: keyGenerator(),
        _type: 'block',
        children: [{_type: 'span', _key: keyGenerator(), text: 'bar'}],
      },
    ]
    const {editor} = await createTestEditor({initialValue, keyGenerator})

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      'B: foo\n{IMAGE}\nB: bar',
    )

    expect(consoleError.mock.calls).toEqual([
      ['Unable to find Block Object "image" in Schema'],
    ])
  })
})
