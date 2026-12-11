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

// SPIKE: control for the case above: `[]` with no placeholder, to separate a slot-swap failure from a placeholder one.
test('Scenario: Typing kyou twice into an empty editor with no placeholder', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/editor.html?empty=1&trace=1',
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
