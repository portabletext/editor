import {jar} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {toDeviceTextspec} from '../scripts/gherkin.ts'

test('Scenario: Pressing Enter in a block that starts with a dash and space', async (context) => {
  const run = await jar(context)
    .page('mount', 'editor')
    .page('load', '- ')
    .thumb.enter()
    .run()

  expect({
    text: run.text,
    state: toDeviceTextspec(run.state),
    steps: run.steps
      .filter((step) => step.type !== 'page')
      .map((step) => ({
        type: step.type,
        status: step.status,
        textAfter: step.textAfter,
        stateAfter: toDeviceTextspec(step.stateAfter),
        selectionAfter: step.selectionAfter,
        focusedAfter: step.focusedAfter,
        insertParagraphs: step.events.filter(
          (event) =>
            event.type === 'beforeinput' &&
            event.inputType === 'insertParagraph',
        ).length,
      })),
  }).toEqual({
    text: '- \n',
    state: 'B: -\\s\nB: |',
    steps: [
      {
        type: 'enter',
        status: 'done',
        textAfter: '- \n',
        stateAfter: 'B: -\\s\nB: |',
        selectionAfter: {anchor: 2, focus: 2},
        focusedAfter: true,
        insertParagraphs: 1,
      },
    ],
  })
})

test('Scenario: Pressing Enter after typing a dash and space on the symbol layout', async (context) => {
  const run = await jar(context)
    .page('mount', 'editor')
    .thumb.type('- ')
    .enter()
    .run()

  expect({
    text: run.text,
    state: toDeviceTextspec(run.state),
    steps: run.steps
      .filter((step) => step.type !== 'page')
      .map((step) => ({
        type: step.type,
        status: step.status,
        textAfter: step.textAfter,
        stateAfter: toDeviceTextspec(step.stateAfter),
        selectionAfter: step.selectionAfter,
        focusedAfter: step.focusedAfter,
        insertParagraphs: step.events.filter(
          (event) =>
            event.type === 'beforeinput' &&
            event.inputType === 'insertParagraph',
        ).length,
      })),
  }).toEqual({
    text: '- \n',
    state: 'B: -\\s\nB: |',
    steps: [
      {
        type: 'type',
        status: 'done',
        textAfter: '- ',
        stateAfter: 'B: - |',
        selectionAfter: {anchor: 2, focus: 2},
        focusedAfter: true,
        insertParagraphs: 0,
      },
      {
        type: 'enter',
        status: 'done',
        textAfter: '- \n',
        stateAfter: 'B: -\\s\nB: |',
        selectionAfter: {anchor: 2, focus: 2},
        focusedAfter: true,
        insertParagraphs: 1,
      },
    ],
  })
})
