// thumbjar-test-count: 4
import {runOnDevice, type Step} from 'thumbjar'
import {expect, test} from 'vitest'

// The user composes きょ, a collaborator's text patch lands in the same span, the user finishes and
// converts to 今日. Each case asserts the text after every step, so a failure shows where it diverged.

const url = 'http://localhost:8765/concurrent.html'

function steps(remote: string | null, caret?: number): Array<Step> {
  return [
    ...(caret === undefined
      ? []
      : [{type: 'page', action: 'caret', args: caret} as Step]),
    {type: 'compose', letters: 'kyo', commit: 'none'},
    ...(remote ? [{type: 'page', action: remote} as Step] : []),
    {type: 'compose', letters: 'u', commit: {candidate: '今日'}},
  ]
}

function trace(run: Awaited<ReturnType<typeof runOnDevice>>) {
  return run.steps.map((step) => ({
    type: step.type,
    status: step.status,
    textAfter: step.textAfter,
  }))
}

test('Control: composing without a remote patch', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url,
    prefix: 'foo',
    steps: steps(null),
  })
  expect(trace(run)).toEqual([
    {type: 'compose', status: 'done', textAfter: 'fooきょ'},
    {type: 'compose', status: 'done', textAfter: 'foo今日'},
  ])
})

test('Scenario: a remote insert before the composing word', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url,
    prefix: 'foo',
    steps: steps('remoteInsertBefore'),
  })
  expect(trace(run)).toEqual([
    {type: 'compose', status: 'done', textAfter: 'fooきょ'},
    {type: 'page', status: 'done', textAfter: 'Xfooきょ'},
    {type: 'compose', status: 'done', textAfter: 'Xfoo今日'},
  ])
})

test('Scenario: a remote delete before the composing word', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url,
    prefix: 'foo',
    steps: steps('remoteDeleteBefore'),
  })
  expect(trace(run)).toEqual([
    {type: 'compose', status: 'done', textAfter: 'fooきょ'},
    {type: 'page', status: 'done', textAfter: 'ooきょ'},
    {type: 'compose', status: 'done', textAfter: 'oo今日'},
  ])
})

test('Scenario: a remote append after the composing word', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'ja',
    url,
    prefix: 'foo bar',
    steps: steps('remoteAppend', 3),
  })
  expect(trace(run)).toEqual([
    {type: 'page', status: 'done', textAfter: 'foo bar'},
    {type: 'compose', status: 'done', textAfter: 'fooきょ bar'},
    {type: 'page', status: 'done', textAfter: 'fooきょ bar!'},
    {type: 'compose', status: 'done', textAfter: 'foo今日 bar!'},
  ])
})
