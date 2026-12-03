// thumbjar-test-count: 2
import {runOnDevice} from 'thumbjar'
import {expect, test} from 'vitest'

// English Gboard commits words without composing, so these cases type Japanese, which composes.

test('Scenario: Pressing Enter while a word is composing', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/editor.html',
    prefix: 'x',
    steps: [
      {type: 'compose', letters: 'kyou', commit: 'none'},
      {type: 'enter'},
    ],
  })

  // Gboard decides whether Enter commits the word or also splits the block. Either way the word stays.
  expect(run.steps.map((step) => step.status)).toEqual(['done', 'done'])
  expect(run.text).toMatch(/^xきょう/)
})

test('Scenario: Undo after converting a word removes the whole word', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/editor.html',
    prefix: 'x',
    steps: [
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
      {type: 'page', action: 'undo'},
    ],
  })

  expect(
    run.steps.map((step) => ({
      type: step.type,
      status: step.status,
      textAfter: step.textAfter,
    })),
  ).toEqual([
    {type: 'compose', status: 'done', textAfter: 'x今日'},
    {type: 'page', status: 'done', textAfter: 'x'},
  ])
})
