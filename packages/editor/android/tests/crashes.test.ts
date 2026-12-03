// thumbjar-test-count: 3
import {runOnDevice} from 'thumbjar'
import {expect, test} from 'vitest'
import {toDeviceTextspec} from '../scripts/gherkin.ts'

// Each case used to throw `NotFoundError: Failed to execute 'removeChild' on 'Node'` on Android and leave
// the editor broken. The page records every error it sees in its state.

function errorsOf(state: unknown) {
  return state && typeof state === 'object' && 'errors' in state
    ? state.errors
    : 'no state'
}

test('Scenario: Picking 今日 for a composing きょう that is decorated until 今日 replaces it', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/crash.html?decorate=きょう',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
    ],
  })

  expect({text: run.text, errors: errorsOf(run.state)}).toEqual({
    text: '今日今日',
    errors: [],
  })
})

test('Scenario: Typing while each 今日 is decorated as it is committed', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/crash.html?decorate=今日',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
      {type: 'compose', letters: 'kyou', commit: {candidate: '今日'}},
    ],
  })

  expect({text: run.text, errors: errorsOf(run.state)}).toEqual({
    text: '今日今日',
    errors: [],
  })
})

test('Scenario: Pressing Enter after "- " with a behavior that deletes the text instead of splitting', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url: 'http://localhost:8765/crash.html?behavior=dissolve-on-break',
    prefix: '- ',
    steps: [{type: 'enter'}],
  })

  expect({
    text: run.text,
    state: toDeviceTextspec(run.state),
    errors: errorsOf(run.state),
  }).toEqual({text: '', state: 'B: |', errors: []})
})
