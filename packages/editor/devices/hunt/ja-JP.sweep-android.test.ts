import type {Json} from 'thumbjar'
import {jar} from 'thumbjar/vitest'
import {expect, test, type TestContext} from 'vitest'
import {createLedger, describeConversion, examine, observe} from './oracle.ts'

const ledger = createLedger('ja-JP.sweep-android')

type Fixture = {
  name: string
  customStrong: boolean
  /** A mark-only remote patch applied before the reading is typed. */
  remoteMarkFirst: boolean
}

type Interleave = {
  name: string
  /** What happens between `kyo` and `u`. */
  between: 'remote text' | 'remote mark' | 'tap'
}

type Ending = 'compose' | 'convert' | 'undo'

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

const endings: ReadonlyArray<Ending> = ['compose', 'convert', 'undo']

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
        const observed = await observe(
          build(context, fixture, interleave, ending),
        )

        ledger.note(label, {conversion: describeConversion(observed).outcome})
        const record = ledger.record(label, examine(observed))
        expect(record.ran).toContain('page-exception')
      })
    }
  }
}

function build(
  context: TestContext,
  fixture: Fixture,
  interleave: Interleave,
  ending: Ending,
) {
  const markPatch: Json = {operation: 'mark', mark: 'strong'}
  const configured = jar(context).page('configure', {
    mount: 'editor',
    text: 'foo',
    decorate: '',
    customStrong: fixture.customStrong,
  })
  const prepared = (
    fixture.remoteMarkFirst ? configured.page('remote', markPatch) : configured
  ).page('settle')

  const open = prepared.thumb.keys('kyo')
  const interrupted =
    interleave.between === 'tap'
      ? open.tap(1).keys('u')
      : open
          .page(
            'remote',
            interleave.between === 'remote mark'
              ? markPatch
              : {operation: 'insert', text: 'X', place: 'composition'},
          )
          .thumb.keys('u')

  if (ending === 'compose') {
    return interrupted.page('settle').run()
  }
  const converted = interrupted.pick('今日').page('settle')
  if (ending === 'convert') {
    return converted.run()
  }
  return converted.page('undo').page('settle').page('redo').page('settle').run()
}
