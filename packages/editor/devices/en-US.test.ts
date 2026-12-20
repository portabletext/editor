import {jar} from 'thumbjar/vitest'
import {expect, inject, test} from 'vitest'

declare module 'vitest' {
  export interface ProvidedContext {
    editorDevice: 'android' | 'ios'
  }
}

// On iOS, Return at the start of a sentence arrives with Shift held (auto-capitalisation),
// and the editor reads it as Shift+Enter: the block gets a line break instead of splitting.
// Remove `fails` once the editor tells that Shift apart from a held Shift.
const enterTest = inject('editorDevice') === 'ios' ? test.fails : test

enterTest(
  'Scenario: Pressing Enter in a block that starts with a dash and space',
  async (context) => {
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
  },
)

// A Behavior that answers Enter in a block holding only a dash and a space by deleting those two
// characters is reported to crash Android with `removeChild` (#2275). It did not reproduce on a
// device on next, so this stays a plain test: the writer ends up in one empty block. If it goes
// red with a page exception, make it `test.fails` with `expectPageException(context,
// /NotFoundError.*removeChild/)`, and remove that once Enter no longer crashes.
test('Scenario: Pressing Enter after a dash and space where a Behavior deletes them', async (context) => {
  const run = await jar(context)
    .page('crashFixture', {text: '', deleteDashSpaceOnBreak: true})
    .thumb.type('- ')
    .enter()
    .run()

  const caret = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0}

  expect(run.text).toEqual('')
  expect(run.state).toEqual({
    value: [
      {
        _type: 'block',
        _key: 'k0',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
      },
    ],
    selection: {anchor: caret, focus: caret, backward: false},
  })
})
