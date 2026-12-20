import {expectPageException, jar} from 'thumbjar/vitest'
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

// On Android, converting きょう to 今日 while a decoration wraps the reading makes the editor throw
// `removeChild` as the decoration disappears, and the writer's field breaks. Remove `fails`, and the
// `expectPageException`, once the conversion completes without a page exception.
if (inject('editorDevice') === 'android') {
  test.fails('Scenario: Converting kyou while a decoration wraps the reading', async (context) => {
    await expectPageException(context, /NotFoundError.*removeChild/)
      .page('crashFixture', {text: '', decoration: 'きょう'})
      .thumb.keys('kyou')
      .pick('今日')
      .run()
  })
} else {
  test('Scenario: Converting kyou while a decoration wraps the reading', async (context) => {
    const run = await jar(context)
      .page('crashFixture', {text: '', decoration: 'きょう'})
      .thumb.keys('kyou')
      .pick('今日')
      .run()

    const caret = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2}

    expect(run.text).toEqual('今日')
    expect(run.state).toEqual({
      value: [
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: '今日', marks: []}],
        },
      ],
      selection: {anchor: caret, focus: caret, backward: false},
    })
  })
}
