import type {Run} from 'thumbjar'
import {afterAll, expect, vi} from 'vitest'
import {editorState} from '../editor-state.ts'

const device = vi.hoisted(() => ({calls: 0}))

vi.mock('../../gherkin.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../gherkin.ts')>()
  return {
    ...original,
    deviceDefinitions: (
      _run: Parameters<typeof original.deviceDefinitions>[0],
      differences: Parameters<typeof original.deviceDefinitions>[1],
    ) =>
      original.deviceDefinitions((context, steps): Promise<Run> => {
        device.calls++
        expect(context.task.name).toEqual(
          'Pressing Enter when selecting the entire content',
        )
        expect(steps).toEqual([
          {type: 'page', name: 'state', args: 'B: foo\n{IMAGE}\nB: bar'},
          {type: 'page', name: 'focus'},
          {type: 'page', name: 'all', args: 'forwards'},
          {type: 'enter'},
          {type: 'page', name: 'undo'},
        ])
        return Promise.resolve({
          text: 'foo\nbar',
          selection: null,
          events: [],
          steps: steps.map((step, index) => {
            const stateAfter = stateAt(index)
            return {
              type: step.type,
              status: 'done',
              ...(stateAfter === undefined ? {} : {stateAfter}),
              textAfter: 'foo\nbar',
              selectionAfter: null,
              focusedAfter: true,
              events: [],
              keys: [],
            }
          }),
        })
      }, differences),
  }
})

afterAll(() => {
  expect(device.calls).toEqual(1)
})

await import('../../../tests/en.insert.break.test.ts')

function stateAt(index: number) {
  const probe = process.env['RACEJAR_DEVICE_PROBE']
  if (probe === 'nostate') {
    return undefined
  }
  if (probe === 'malformed' && index === 0) {
    return {value: [null], selection: null}
  }
  if (index === 3) {
    if (probe === 'fixed' || probe === 'enter-fixed') {
      return editorState('B: |')
    }
    return editorState(probe === 'garbage' ? 'B: zzz|' : 'B:\nB: |')
  }
  if (index === 4 && probe !== 'fixed' && probe !== 'undo-fixed') {
    return editorState('B: |')
  }
  return editorState('B: ^foo\n{IMAGE}\nB: bar|')
}
