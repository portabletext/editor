import type {Json} from 'thumbjar'
import {jar} from 'thumbjar/vitest'
import type {TestContext} from 'vitest'
import {
  candidateParity,
  compare,
  describeConversion,
  examine,
  observe,
  type createLedger,
} from './oracle.ts'

export type ReadingCase = {
  decorate: string
  customStrong: boolean
  /** A mark-only remote patch applied before the reading is typed. */
  remoteMarkFirst: boolean
  /** What happens between `kyo` and `u`. */
  between: 'none' | 'remote text' | 'remote mark' | 'tap'
  ending: 'compose' | 'convert' | 'undo'
}

const markPatch: Json = {operation: 'mark', mark: 'strong'}

/**
 * Runs one Android ja-JP reading case and its plain baseline: the same steps in a field with no
 * decoration, no custom decorator and no remote patch. A tap stays in the baseline, because it is
 * the user's own touch. The case asserts nothing about the text: the oracle decides, and a
 * candidate the baseline was offered and the variant was not is a `candidate-parity` finding, not a
 * failure.
 */
export async function runReadingCase(
  context: TestContext,
  ledger: ReturnType<typeof createLedger>,
  label: string,
  row: ReadingCase,
) {
  const variant = await observe(readingChain(context, row))
  const baselineRow: ReadingCase = {
    decorate: '',
    customStrong: false,
    remoteMarkFirst: false,
    between: row.between === 'tap' ? 'tap' : 'none',
    ending: row.ending,
  }
  const isBaseline =
    row.decorate === baselineRow.decorate &&
    row.customStrong === baselineRow.customStrong &&
    row.remoteMarkFirst === baselineRow.remoteMarkFirst &&
    row.between === baselineRow.between

  ledger.note(label, {conversion: describeConversion(variant).outcome})
  if (isBaseline) {
    return ledger.record(label, examine(variant))
  }

  const baseline = await observe(readingChain(context, baselineRow))
  // A remote text insert changes the text on purpose, so only the candidate is compared.
  const paired =
    row.between === 'remote text'
      ? candidateParity(baseline, variant)
      : compare(baseline, variant)
  return ledger.record(label, examine(variant), paired)
}

function readingChain(context: TestContext, row: ReadingCase) {
  const configured = jar(context).page('configure', {
    mount: 'editor',
    text: 'foo',
    decorate: row.decorate,
    customStrong: row.customStrong,
  })
  const prepared = (
    row.remoteMarkFirst ? configured.page('remote', markPatch) : configured
  ).page('settle')

  const open = prepared.thumb.keys('kyo')
  // `tapCaret` taps where the caret is, at the end of the reading, so the next key continues it.
  // `tap(at)` touches the middle of a grapheme, so it cannot name the end of a reading.
  const interrupted =
    row.between === 'tap'
      ? open.tapCaret().keys('u')
      : row.between === 'none'
        ? open.keys('u')
        : open
            .page(
              'remote',
              row.between === 'remote mark'
                ? markPatch
                : {operation: 'insert', text: 'X', place: 'composition'},
            )
            .thumb.keys('u')

  if (row.ending === 'compose') {
    return interrupted.page('settle').run()
  }
  const converted = interrupted.pick('今日').page('settle')
  if (row.ending === 'convert') {
    return converted.run()
  }
  return converted.page('undo').page('settle').page('redo').page('settle').run()
}
