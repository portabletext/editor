import {expectConversionRowGone, jar} from 'thumbjar/vitest'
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

if (inject('editorDevice') === 'android') {
  // When a collaborator edits the text the writer is composing in, Gboard can no longer convert the
  // whole word: the writer sees the reading (きょう) with no 今日 to pick. Remove `fails` once the whole
  // reading converts after a remote edit.
  test.fails('Scenario: Converting a word after a collaborator edits the text before it', async (context) => {
    await expectConversionRowGone(context)
      .page('load', 'foo')
      .thumb.keys('kyou')
      .page('remote', {operation: 'insertText', offset: 0, text: 'X'})
      .thumb.keys('')
      .pick('今日')
      .run()
  })
} else {
  test('Scenario: Converting a word after a collaborator edits the text before it', async (context) => {
    const run = await jar(context)
      .page('load', 'foo')
      .thumb.tapCaret()
      .keys('kyou')
      .page('remote', {operation: 'insertText', offset: 0, text: 'X'})
      .thumb.keys('')
      .pick('今日')
      .run()

    const caret = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 6}

    expect(run.text).toEqual('Xfoo今日')
    expect(run.state).toEqual({
      value: [
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'Xfoo今日', marks: []}],
        },
      ],
      selection: {anchor: caret, focus: caret, backward: false},
      remoteLog: [{operation: 'insertText', composing: true}],
    })
  })
}

if (inject('editorDevice') === 'android') {
  // When a collaborator bolds the span the writer is composing in and the field renders `strong` with
  // its own markup, Gboard stops offering 今日: the writer sees the reading (きょう) with nothing to
  // pick. Remove `fails` once 今日 can be picked after the remote bold.
  test.fails('Scenario: Converting a word after a collaborator bolds the span with custom strong markup', async (context) => {
    await expectConversionRowGone(context)
      .page('load', 'foo')
      .page('customStrong')
      .thumb.keys('kyou')
      .page('remote', {operation: 'setMarks', marks: ['strong']})
      .thumb.keys('')
      .pick('今日')
      .run()
  })
} else {
  test('Scenario: Converting a word after a collaborator bolds the span with custom strong markup', async (context) => {
    const run = await jar(context)
      .page('load', 'foo')
      .page('customStrong')
      .thumb.tapCaret()
      .keys('kyou')
      .page('remote', {operation: 'setMarks', marks: ['strong']})
      .thumb.keys('')
      .pick('今日')
      .run()

    const caret = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 5}

    expect(run.text).toEqual('foo今日')
    expect(run.state).toEqual({
      value: [
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [
            {_type: 'span', _key: 'k1', text: 'foo今日', marks: ['strong']},
          ],
        },
      ],
      selection: {anchor: caret, focus: caret, backward: false},
      remoteLog: [{operation: 'setMarks', composing: true}],
    })
  })
}
