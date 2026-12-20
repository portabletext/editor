import {expect, test} from 'vitest'
import {createLedger} from './oracle.ts'
import {runBackspaceCase, type BackspaceCase} from './sweep-english.ts'

const fixtures: ReadonlyArray<BackspaceCase['fixture']> = [
  'plain',
  'decoration',
  'custom decorator',
  'remote mark',
]

/**
 * Candidate 1 of the first sweep: Backspace in an empty editor on iOS removed the block from the
 * DOM. One file per press count keeps each iOS project at 8 cases or fewer.
 */
export function defineBackspaceCases(name: string, presses: 1 | 2) {
  const ledger = createLedger(name)
  for (const typeAfter of [false, true]) {
    for (const fixture of fixtures) {
      const label = `Expand Backspace x${presses} in an empty editor${typeAfter ? ', then type a' : ''}, ${fixture}`
      test(label, async (context) => {
        const record = await runBackspaceCase(context, ledger, label, {
          presses,
          typeAfter,
          fixture,
        })
        expect(record.ran).toContain('page-exception')
      })
    }
  }
}
