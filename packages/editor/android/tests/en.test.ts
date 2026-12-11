// thumbjar-test-count: 7
import {runOnDevice} from 'thumbjar'
import {expect, test} from 'vitest'

test('Scenario: Typing kyou twice into a plain contenteditable', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'en',
    url: 'http://localhost:8765/plain.html',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: 'space'},
      {type: 'compose', letters: 'kyou', commit: 'space'},
    ],
  })

  // Chrome ends a plain `contenteditable` with a non-breaking space, and sometimes drops it.
  expect(run.text).toBeOneOf(['Kyou kyou ', 'Kyou kyou'])
})

test('Scenario: Typing kyou twice into an empty block', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'en',
    url: 'http://localhost:8765/editor.html?trace=1',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: 'space'},
      {type: 'compose', letters: 'kyou', commit: 'space'},
    ],
  })

  expect(run.text).toEqual('Kyou kyou ')
})

// The placeholder must not count as text before the caret, or Gboard reads the empty block as mid-sentence and leaves the first word lowercase.
test('Scenario: Typing kyou twice into an empty block with a placeholder', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'en',
    url: 'http://localhost:8765/editor.html?placeholder=Type%20something',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: 'space'},
      {type: 'compose', letters: 'kyou', commit: 'space'},
    ],
  })

  expect(run.text).toEqual('Kyou kyou ')
})

// SPIKE: the editor starts from `[]` and renders the placeholder in normal flow after the caret span, not absolutely positioned.
test('Scenario: Typing kyou twice into an empty editor with an in-flow placeholder', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'en',
    url: 'http://localhost:8765/editor.html?empty=1&placeholder=Write&trace=1',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: 'space'},
      {type: 'compose', letters: 'kyou', commit: 'space'},
    ],
  })

  expect(run.text).toEqual('Kyou kyou ')
})

// SPIKE: control for the case above: `[]` with no placeholder, to separate a slot-swap failure from a placeholder one.
test('Scenario: Typing kyou twice into an empty editor with no placeholder', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'en',
    url: 'http://localhost:8765/editor.html?empty=1&trace=1',
    prefix: '',
    steps: [
      {type: 'compose', letters: 'kyou', commit: 'space'},
      {type: 'compose', letters: 'kyou', commit: 'space'},
    ],
  })

  expect(run.text).toEqual('Kyou kyou ')
})

test('Scenario: Typing kyou twice after existing text', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'en',
    url: 'http://localhost:8765/editor.html',
    prefix: 'x',
    steps: [
      {type: 'compose', letters: 'kyou', commit: 'space'},
      {type: 'compose', letters: 'kyou', commit: 'space'},
    ],
  })

  expect(run.text).toEqual('xkyou kyou ')
})

// The collaborator's edit ends the composition, and the keyboard starts the next word fresh instead of rewriting `foo` over `bar`.
test('Scenario: A collaborator sets the text of the word being composed', async (context) => {
  const run = await runOnDevice(context, {
    keyboard: 'en',
    url: 'http://localhost:8765/editor.html',
    prefix: 'x',
    steps: [
      {type: 'compose', letters: 'foo', commit: 'none'},
      {type: 'page', action: 'remoteText', args: 'bar '},
      {type: 'compose', letters: 'baz', commit: 'space'},
    ],
  })

  expect(run.text).toEqual('bar baz ')
})
