import {jarTarget} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {createLedger} from './oracle.ts'
import {runReadingCase, type ReadingCase} from './sweep-japanese.ts'

const ledger = createLedger('ja-JP.expand-remote-mark')

const onAndroid = jarTarget().device === 'android'

type Fixture = {name: string; decorate: string; customStrong: boolean}

// Candidate 3 of the first sweep: with a custom decorator registered, a mark-only remote patch in
// the middle of the reading ended the composition. Each case is paired with the plain field taking
// the same steps without the patch.
const fixtures: ReadonlyArray<Fixture> = [
  {name: 'a custom decorator', decorate: '', customStrong: true},
  {name: 'plain', decorate: '', customStrong: false},
  {
    name: 'a decoration on the reading',
    decorate: 'きょう',
    customStrong: false,
  },
]

const endings: ReadonlyArray<ReadingCase['ending']> = ['compose', 'convert']

for (const fixture of fixtures) {
  for (const ending of endings) {
    const label = `${ending} after a remote mark mid-reading on ${fixture.name}`
    test.skipIf(!onAndroid)(`Expand ${label}`, async (context) => {
      const record = await runReadingCase(context, ledger, label, {
        decorate: fixture.decorate,
        customStrong: fixture.customStrong,
        remoteMarkFirst: false,
        between: 'remote mark',
        ending,
      })
      expect(record.ran).toContain('page-exception')
    })
  }
}
