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

// On Android and iOS, Enter with the whole content selected, an image block included, leaves two
// empty paragraphs where the Gherkin scenario expects one: the writer sees an extra empty line.
// Remove `fails` once Enter over a selection that spans a block object leaves a single empty block.
const selectAllEnterTest = test.fails

selectAllEnterTest(
  'Scenario: Pressing Enter when selecting the entire content',
  async (context) => {
    const run = await jar(context)
      .page('loadSelectAllEnterFixture', 'foo-image-bar')
      .page('selectAllContent')
      .thumb.enter()
      .run()

    const caret = {
      path: [{_key: 'k7'}, 'children', {_key: 'k8'}],
      offset: 0,
    }

    expect(run.text).toEqual('')
    expect(run.state).toEqual({
      value: [
        {
          _type: 'block',
          _key: 'k7',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
        },
      ],
      selection: {anchor: caret, focus: caret, backward: false},
    })
  },
)
