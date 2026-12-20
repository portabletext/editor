import {expect, test} from 'vitest'
import {createLedger} from './oracle.ts'
import {runEnglishCase, type EnglishCase} from './sweep-english.ts'

const ledger = createLedger('en-US.sweep-backspace')

// The eight fixtures are the grid of a range decoration, a custom decorator and a remote mark-only
// patch. The position alternates down the table, so Backspace meets both positions on four fixtures.
// Enter and Backspace are two files so that each iOS project stays well inside thumbjar's time for
// one attempt.
const cases: ReadonlyArray<EnglishCase> = [
  {
    action: 'Backspace',
    position: 'empty',
    decoration: false,
    customDecorator: false,
    remoteMark: false,
  },
  {
    action: 'Backspace',
    position: 'sentence',
    decoration: true,
    customDecorator: false,
    remoteMark: false,
  },
  {
    action: 'Backspace',
    position: 'empty',
    decoration: false,
    customDecorator: true,
    remoteMark: false,
  },
  {
    action: 'Backspace',
    position: 'sentence',
    decoration: true,
    customDecorator: true,
    remoteMark: false,
  },
  {
    action: 'Backspace',
    position: 'empty',
    decoration: false,
    customDecorator: false,
    remoteMark: true,
  },
  {
    action: 'Backspace',
    position: 'sentence',
    decoration: true,
    customDecorator: false,
    remoteMark: true,
  },
  {
    action: 'Backspace',
    position: 'empty',
    decoration: false,
    customDecorator: true,
    remoteMark: true,
  },
  {
    action: 'Backspace',
    position: 'sentence',
    decoration: true,
    customDecorator: true,
    remoteMark: true,
  },
]

for (const row of cases) {
  const label = `Sweep ${row.action} at ${row.position}, decoration ${row.decoration}, custom decorator ${row.customDecorator}, remote mark ${row.remoteMark}`
  test(label, async (context) => {
    const record = await runEnglishCase(context, ledger, label, row)
    expect(record.ran).toContain('page-exception')
  })
}
