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

// On iOS, Backspace in an empty editor removes the paragraph from the page while the editor still
// holds it, and the next letter is lost. Remove `fails` once the letter lands in the paragraph.
const backspaceTest = inject('editorDevice') === 'ios' ? test.fails : test

backspaceTest(
  'Scenario: Typing a letter after Backspace in an empty editor',
  async (context) => {
    const run = await jar(context)
      .page('load', '')
      .thumb.backspace()
      .type('a')
      .run()

    const caret = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1}

    expect(run.state).toEqual({
      value: [
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'a', marks: []}],
        },
      ],
      selection: {anchor: caret, focus: caret, backward: false},
    })
  },
)

// On iOS, pressing Backspace twice in an empty editor loses the paragraph the same way. Remove
// `fails` once the letter lands in the paragraph.
backspaceTest(
  'Scenario: Typing a letter after Backspace twice in an empty editor',
  async (context) => {
    const run = await jar(context)
      .page('load', '')
      .thumb.backspace(2)
      .type('a')
      .run()

    const caret = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1}

    expect(run.state).toEqual({
      value: [
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'a', marks: []}],
        },
      ],
      selection: {anchor: caret, focus: caret, backward: false},
    })
  },
)
