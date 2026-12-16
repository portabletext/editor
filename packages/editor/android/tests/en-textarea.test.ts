import {jar} from 'thumbjar/vitest'
import {expect, test} from 'vitest'

test('Scenario: Typing kyou twice into a plain textarea', async (context) => {
  const run = await jar(context)
    .page('mount', 'textarea')
    .thumb.keys('kyou')
    .space()
    .keys('kyou')
    .space()
    .run()

  expect(run.text).toEqual('Kyou kyou ')
})
