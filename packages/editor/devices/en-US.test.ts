import {jar} from 'thumbjar/vitest'
import {expect, test} from 'vitest'

declare module 'vitest' {
  export interface ProvidedContext {
    editorDevice: 'android' | 'ios'
  }
}

test('Scenario: Pressing Enter in a block that starts with a dash and space', async (context) => {
  const run = await jar(context).page('load', '- ').thumb.enter().run()

  const caret = {
    path: [{_key: 'k4'}, 'children', {_key: 'k5'}],
    offset: 0,
  }

  expect(run.text).toEqual('- \n')
  // The page's `getState` returns the editor's value and selection.
  expect({
    state: run.state,
    insertParagraphs: run.events.filter(
      (event) =>
        event.type === 'beforeinput' && event.inputType === 'insertParagraph',
    ).length,
  }).toEqual({
    state: {
      value: [
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: '- ', marks: []}],
        },
        {
          _type: 'block',
          _key: 'k4',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
        },
      ],
      selection: {anchor: caret, focus: caret, backward: false},
    },
    insertParagraphs: 1,
  })
})
