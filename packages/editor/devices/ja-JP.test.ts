import {jar} from 'thumbjar/vitest'
import {expect, inject, test} from 'vitest'

test('Scenario: Typing kyou twice into an empty block', async (context) => {
  const run = await jar(context)
    .thumb.keys('kyou')
    .pick('今日')
    .keys('kyou')
    .pick('今日')
    .run()

  expect(run.text).toEqual('今日今日')
  let nested = 0
  let open = false
  for (const event of run.events) {
    if (event.type === 'compositionstart') {
      if (open) {
        nested += 1
      }
      open = true
    } else if (event.type === 'compositionend') {
      open = false
    }
  }
  expect({
    nested,
    compositionstartPerWord: run.steps
      .filter((step) => step.type === 'compose')
      .map(
        (step) =>
          step.events.filter((event) => event.type === 'compositionstart')
            .length,
      ),
  }).toEqual({nested: 0, compositionstartPerWord: [1, 1]})
})

test('Scenario: Typing kyou twice after existing text', async (context) => {
  const run = await jar(context)
    .page('load', 'x')
    .thumb.keys('kyou')
    .pick('今日')
    .keys('kyou')
    .pick('今日')
    .run()

  expect(run.text).toEqual('x今日今日')
  let nested = 0
  let open = false
  for (const event of run.events) {
    if (event.type === 'compositionstart') {
      if (open) {
        nested += 1
      }
      open = true
    } else if (event.type === 'compositionend') {
      open = false
    }
  }
  expect({
    nested,
    compositionstartPerWord: run.steps
      .filter((step) => step.type === 'compose')
      .map(
        (step) =>
          step.events.filter((event) => event.type === 'compositionstart')
            .length,
      ),
  }).toEqual({nested: 0, compositionstartPerWord: [1, 1]})
})

// On Android, Undo right after converting a word leaves the reading the writer typed (きょう)
// instead of removing the word. Remove `fails` once Undo takes back the whole conversion.
const undoConversionTest =
  inject('editorDevice') === 'android' ? test.fails : test

undoConversionTest(
  'Scenario: Undoing a conversion in an empty block',
  async (context) => {
    const run = await jar(context)
      .thumb.keys('kyou')
      .pick('今日')
      .page('undo')
      .run()

    const caret = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0}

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
  },
)

// On iOS and Android, Undo after converting a word that a decoration covers makes the editor throw
// `NotFoundError` (`removeChild` on Android), and the writer's earlier text goes with it: `x`
// becomes empty. Remove `fails` once Undo takes back only the conversion and leaves `x`.
// The iOS keyboard needs a tap to see the text the page loaded.
const onIos = inject('editorDevice') === 'ios'
const decoratedUndoTest = test.fails

decoratedUndoTest(
  'Scenario: Undoing a conversion under a decoration after existing text',
  async (context) => {
    const loaded = jar(context).page('decorateFixture', {
      text: 'x',
      decoration: '今日',
    })
    const run = await (onIos ? loaded.thumb.tapCaret() : loaded.thumb)
      .keys('kyou')
      .pick('今日')
      .page('settleField')
      .page('undo')
      .page('settleField')
      .run()

    const caret = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1}

    expect(run.state).toEqual({
      value: [
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'x', marks: []}],
        },
      ],
      selection: {anchor: caret, focus: caret, backward: false},
    })
  },
)

// On iOS and Android, Undo then Redo after converting a word that a decoration covers throws the
// same `NotFoundError` at Undo, and Redo does not bring the word back. Remove `fails` once Redo
// restores `x今日`.
decoratedUndoTest(
  'Scenario: Redoing a conversion under a decoration after existing text',
  async (context) => {
    const loaded = jar(context).page('decorateFixture', {
      text: 'x',
      decoration: '今日',
    })
    const run = await (onIos ? loaded.thumb.tapCaret() : loaded.thumb)
      .keys('kyou')
      .pick('今日')
      .page('settleField')
      .page('undo')
      .page('settleField')
      .page('redoHistory')
      .page('settleField')
      .run()

    const caret = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3}

    expect(run.state).toEqual({
      value: [
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'x今日', marks: []}],
        },
      ],
      selection: {anchor: caret, focus: caret, backward: false},
    })
  },
)
