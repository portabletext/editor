import {jar, jarTarget} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {
  candidateParity,
  createLedger,
  describeConversion,
  examine,
  observe,
} from './oracle.ts'

const ledger = createLedger('ja-JP.expand-undo')

const onIos = jarTarget().device === 'ios'

type Steps = 'undo' | 'undo then redo' | 'undo twice'

const cases: ReadonlyArray<Steps> = ['undo', 'undo then redo', 'undo twice']

// Candidate 2 of the first sweep: Undo after a conversion that a decoration on the word covers
// crashed the editor on iOS. The same table runs on Android. Android's baseline is the same steps
// without the decoration, for candidate-parity; iOS picks its conversion, so a missing candidate
// there is a driver fault.
for (const steps of cases) {
  const label = `${steps} after converting under a decoration on the word`
  test(`Expand ${label}`, async (context) => {
    const variant = await observe(chain(context, '今日', steps))
    ledger.note(label, {conversion: describeConversion(variant).outcome})
    if (onIos) {
      const record = ledger.record(label, examine(variant))
      expect(record.ran).toContain('page-exception')
      return
    }
    const baseline = await observe(chain(context, '', steps))
    const record = ledger.record(
      label,
      examine(variant),
      candidateParity(baseline, variant),
    )
    expect(record.ran).toContain('page-exception')
  })
}

function chain(
  context: Parameters<typeof jar>[0],
  decorate: string,
  steps: Steps,
) {
  const prepared = jar(context)
    .page('configure', {
      mount: 'editor',
      text: onIos ? 'x' : 'foo',
      decorate,
      customStrong: false,
    })
    .page('settle')
  // The iOS keyboard needs a tap to see the loaded text.
  const typing = onIos ? prepared.thumb.tapCaret() : prepared.thumb
  const converted = typing.keys('kyou').pick('今日').page('settle')
  if (steps === 'undo') {
    return converted.page('undo').page('settle').run()
  }
  if (steps === 'undo then redo') {
    return converted
      .page('undo')
      .page('settle')
      .page('redo')
      .page('settle')
      .run()
  }
  return converted.page('undo').page('settle').page('undo').page('settle').run()
}
