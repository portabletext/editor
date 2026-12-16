import {jar} from 'thumbjar/vitest'
import {expect, inject, test} from 'vitest'

declare module 'vitest' {
  export interface ProvidedContext {
    /** The device the project runs on, provided by `vitest.android.config.ts` and `vitest.ios.config.ts`. */
    editorDevice: 'android' | 'ios'
  }
}

// iOS autocorrect turns `kyou` into `Khoi`, as it does on a phone. Gboard leaves `kyou` as typed.
const ios = inject('editorDevice') === 'ios'

test('Scenario: Typing kyou twice into a plain contenteditable', async (context) => {
  const run = await jar(context)
    .page('mount', 'plain')
    .thumb.keys('kyou')
    .space()
    .keys('kyou')
    .space()
    .run()

  // Chrome ends a plain `contenteditable` with a non-breaking space, and sometimes drops it.
  expect(run.text).toBeOneOf(
    ios
      ? ['Khoi Khoi\u00a0', 'Khoi Khoi ', 'Khoi Khoi']
      : ['Kyou kyou\u00a0', 'Kyou kyou'],
  )
})

test('Scenario: Typing kyou twice into an empty block', async (context) => {
  const run = await jar(context)
    .page('mount', 'editor')
    .thumb.keys('kyou')
    .space()
    .keys('kyou')
    .space()
    .run()

  expect(run.text).toEqual(ios ? 'Khoi Khoi ' : 'Kyou kyou ')
})

test('Scenario: Typing kyou twice after existing text', async (context) => {
  const run = await jar(context)
    .page('mount', 'editor')
    .page('load', 'x')
    .thumb.keys('kyou')
    .space()
    .keys('kyou')
    .space()
    .run()

  expect(run.text).toEqual(ios ? 'xKhoi Khoi ' : 'xkyou kyou ')
})
