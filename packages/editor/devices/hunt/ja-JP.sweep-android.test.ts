import {expect, test} from 'vitest'
import {createLedger} from './oracle.ts'
import {runReadingCase, type ReadingCase} from './sweep-japanese.ts'

const ledger = createLedger('ja-JP.sweep-android')

type Fixture = {
  name: string
  customStrong: boolean
  remoteMarkFirst: boolean
}

type Interleave = {
  name: string
  between: Exclude<ReadingCase['between'], 'none'>
}

const fixtures: ReadonlyArray<Fixture> = [
  {name: 'plain', customStrong: false, remoteMarkFirst: false},
  {name: 'remote edit', customStrong: false, remoteMarkFirst: true},
  {name: 'custom decorator', customStrong: true, remoteMarkFirst: false},
]

const interleaves: ReadonlyArray<Interleave> = [
  {name: 'a remote text insert', between: 'remote text'},
  {name: 'a remote mark', between: 'remote mark'},
  {name: 'a tap', between: 'tap'},
]

const endings: ReadonlyArray<ReadingCase['ending']> = [
  'compose',
  'convert',
  'undo',
]

// 3 fixtures x 3 interleaves x 3 endings is 27. The remote edit fixture already carries the mark, so
// a second mark patch on it changes nothing and its three cases are left out: 24.
for (const fixture of fixtures) {
  for (const interleave of interleaves) {
    if (fixture.remoteMarkFirst && interleave.between === 'remote mark') {
      continue
    }
    for (const ending of endings) {
      const label = `${ending} after ${interleave.name} on ${fixture.name}`
      test(`Sweep ${label}`, async (context) => {
        const record = await runReadingCase(context, ledger, label, {
          decorate: '',
          customStrong: fixture.customStrong,
          remoteMarkFirst: fixture.remoteMarkFirst,
          between: interleave.between,
          ending,
        })
        expect(record.ran).toContain('page-exception')
      })
    }
  }
}
