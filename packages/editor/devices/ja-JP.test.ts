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
      domText: '',
    })
  },
)

// Fails on Android, where the field shows 今日今日今日. Remove `fails` once it shows what the model
// holds.
const decoratedConversionTest =
  inject('editorDevice') === 'android' ? test.fails : test

decoratedConversionTest(
  'Scenario: Typing kyou twice next to a decoration that wraps 今日',
  async (context) => {
    const run = await jar(context)
      .page('configure', {text: '', decoration: '今日'})
      .thumb.keys('kyou')
      .pick('今日')
      .keys('kyou')
      .pick('今日')
      .run()

    const caret = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4}

    expect(run.text).toEqual('今日今日')
    expect(run.state).toEqual({
      value: [
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: '今日今日', marks: []}],
        },
      ],
      selection: {anchor: caret, focus: caret, backward: false},
      domText: '今日今日',
    })
  },
)
