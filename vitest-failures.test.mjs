import assert from 'node:assert/strict'
import {test} from 'node:test'
import FailureReporter from './vitest-failures.mjs'

test('reports only final failures, even without a location or message', (context) => {
  const output = context.mock.method(console, 'error', () => {})
  const reporter = new FailureReporter()
  const errors = [{message: 'foo'}, {name: 'Error'}, {message: 'bar'}]

  for (const state of ['passed', 'skipped', 'failed']) {
    reporter.onTestCaseResult({
      project: {name: 'unit'},
      module: {relativeModuleId: 'example.test.ts'},
      fullName: 'foo > bar',
      result: () => ({state, errors}),
    })
  }

  assert.deepEqual(
    output.mock.calls.map((call) => call.arguments),
    [['× |unit| example.test.ts > foo > bar\n  foo\n  Error\n  bar']],
  )
})

test('reports the declaration location without a label for an unnamed project', (context) => {
  const output = context.mock.method(console, 'error', () => {})
  const reporter = new FailureReporter()

  reporter.onTestCaseResult({
    project: {name: ''},
    module: {relativeModuleId: 'example.test.ts'},
    location: {line: 13, column: 4},
    fullName: 'foo > bar',
    result: () => ({state: 'failed', errors: [{message: 'boom'}]}),
  })

  assert.deepEqual(
    output.mock.calls.map((call) => call.arguments),
    [['× example.test.ts:13:4 > foo > bar\n  boom']],
  )
})

test('warns only when the current run has no passed or failed case', (context) => {
  const warning = context.mock.method(console, 'warn', () => {})
  const reporter = new FailureReporter()

  for (const state of ['passed', 'failed', 'skipped']) {
    const cases = [{result: () => ({state})}]
    reporter.onTestRunEnd([{children: {allTests: () => cases}}])
    assert.equal(warning.mock.callCount(), state === 'skipped' ? 1 : 0)
  }

  assert.deepEqual(warning.mock.calls[0].arguments, [
    'No test cases passed or failed. The intended test was not verified.',
  ])
})

test('does not warn when a later module has a result after a skipped case', (context) => {
  const warning = context.mock.method(console, 'warn', () => {})
  const reporter = new FailureReporter()
  const skipped = {result: () => ({state: 'skipped'})}

  for (const state of ['passed', 'failed']) {
    const cases = [skipped, {result: () => ({state})}]
    reporter.onTestRunEnd([
      {children: {allTests: () => [skipped]}},
      {children: {allTests: () => cases}},
    ])
    assert.equal(warning.mock.callCount(), 0)
  }
})
