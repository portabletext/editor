import {runOnDevice} from 'thumbjar'
import {expect, test} from 'vitest'

test('Scenario: Typing kyou twice into a plain contenteditable', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/plain.html',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
    ],
  })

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
    compositionstartPerWord: run.steps.map(
      (step) =>
        step.events.filter((event) => event.type === 'compositionstart').length,
    ),
  }).toEqual({nested: 0, compositionstartPerWord: [1, 1]})
})

test('Scenario: Typing kyou twice into an empty block', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/editor.html?trace=1',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
    ],
  })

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
    compositionstartPerWord: run.steps.map(
      (step) =>
        step.events.filter((event) => event.type === 'compositionstart').length,
    ),
  }).toEqual({nested: 0, compositionstartPerWord: [1, 1]})
})

// SPIKE: the editor starts from `[]` and renders the placeholder in normal flow after the caret span. A leftover `ｋ` shows as `ｋ用今日今日` or `き今日今日`.
test('Scenario: Typing kyou twice into an empty editor with an in-flow placeholder', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/editor.html?empty=1&placeholder=Write&trace=1',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: 'none'},
      {type: 'compose', letters: '', commit: {candidate: '今日'}},
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
    ],
  })

  // The first word composes without committing, so a slot that broke the
  // composition is read as text instead of killing the step: with the first
  // keystroke doubled, Gboard composes `ｋようｋ`, never offers 今日, and the
  // case ends `inconclusive`, which says nothing about the page (device run
  // 48798908558). Leaving the composition open lets the step finish and the
  // assertion below name the text, and the next step still converts it, so
  // the case proves the same conversion as before.
  expect(
    run.steps.map((step) => ({status: step.status, textAfter: step.textAfter})),
  ).toEqual([
    {status: 'done', textAfter: 'きょう'},
    {status: 'done', textAfter: '今日'},
    {status: 'done', textAfter: '今日今日'},
  ])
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
    compositionstartPerWord: run.steps.map(
      (step) =>
        step.events.filter((event) => event.type === 'compositionstart').length,
    ),
    // The middle step only taps the candidate, so it opens no composition.
  }).toEqual({nested: 0, compositionstartPerWord: [1, 0, 1]})
})

// SPIKE: control for the case above: `[]` with no placeholder, to separate a slot-swap failure from a placeholder one.
test('Scenario: Typing kyou twice into an empty editor with no placeholder', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/editor.html?empty=1&trace=1',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: 'none'},
      {type: 'compose', letters: '', commit: {candidate: '今日'}},
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
    ],
  })

  // The first word composes without committing, so a slot that broke the
  // composition is read as text instead of killing the step: with the first
  // keystroke doubled, Gboard composes `ｋようｋ`, never offers 今日, and the
  // case ends `inconclusive`, which says nothing about the page (device run
  // 48798908558). Leaving the composition open lets the step finish and the
  // assertion below name the text, and the next step still converts it, so
  // the case proves the same conversion as before.
  expect(
    run.steps.map((step) => ({status: step.status, textAfter: step.textAfter})),
  ).toEqual([
    {status: 'done', textAfter: 'きょう'},
    {status: 'done', textAfter: '今日'},
    {status: 'done', textAfter: '今日今日'},
  ])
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
    compositionstartPerWord: run.steps.map(
      (step) =>
        step.events.filter((event) => event.type === 'compositionstart').length,
    ),
    // The middle step only taps the candidate, so it opens no composition.
  }).toEqual({nested: 0, compositionstartPerWord: [1, 0, 1]})
})

test('Scenario: Typing kyou twice after existing text', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/editor.html',
    prefix: 'x',
    steps: [
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
    ],
  })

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
    compositionstartPerWord: run.steps.map(
      (step) =>
        step.events.filter((event) => event.type === 'compositionstart').length,
    ),
  }).toEqual({nested: 0, compositionstartPerWord: [1, 1]})
})
