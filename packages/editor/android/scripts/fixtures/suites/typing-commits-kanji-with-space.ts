import type {Run, RunOnDeviceOptions} from 'thumbjar'
import {vi} from 'vitest'

vi.mock(import('thumbjar'), () => ({
  runOnDevice: (
    _context: unknown,
    {prefix, steps: requested}: RunOnDeviceOptions,
  ): Promise<Run> => {
    // The SPIKE slot cases leave the first word composing and convert it in a
    // step of its own, so they ask for three steps where the others ask for
    // two. Answer whichever shape the case asked for.
    const steps: Run['steps'] =
      requested.length === 3
        ? [
            {
              type: 'compose',
              status: 'done',
              textAfter: `${prefix}きょう`,
              selectionAfter: null,
              focusedAfter: true,
              events: [{type: 'compositionstart'}],
              keys: ['k', 'y', 'o', 'u'],
            },
            {
              type: 'compose',
              status: 'done',
              textAfter: `${prefix}今日`,
              selectionAfter: null,
              focusedAfter: true,
              events: [{type: 'compositionend'}],
              keys: ['今日'],
            },
            {
              type: 'compose',
              status: 'done',
              textAfter: `${prefix}今日今日`,
              selectionAfter: null,
              focusedAfter: true,
              events: [{type: 'compositionstart'}, {type: 'compositionend'}],
              keys: ['k', 'y', 'o', 'u', '今日'],
            },
          ]
        : [
            {
              type: 'compose',
              status: 'done',
              textAfter: `${prefix}今日`,
              selectionAfter: null,
              focusedAfter: true,
              events: [{type: 'compositionstart'}, {type: 'compositionend'}],
              keys: ['k', 'y', 'o', 'u', '今日'],
            },
            {
              type: 'compose',
              status: 'done',
              textAfter: `${prefix}今日今日`,
              selectionAfter: null,
              focusedAfter: true,
              events: [{type: 'compositionstart'}, {type: 'compositionend'}],
              keys: ['k', 'y', 'o', 'u', '今日'],
            },
          ]
    return Promise.resolve({
      text: `${prefix}今日今日`,
      selection: null,
      steps,
      events: steps.flatMap((step) => step.events),
    })
  },
}))
