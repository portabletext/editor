import {jar, jarTarget} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {createLedger, examine, observe} from './oracle.ts'

const ledger = createLedger('en-US.expand-autocorrect')

// Candidate 2 of the first sweep, seen from the English keyboard: the iOS keyboard replaces a
// misspelled word when Space commits it, and the replacement lands under a decoration that covers
// the word. Autocorrect is on in thumbjar's iOS setup. Whether it corrects "teh" is the keyboard's
// call, so the ledger records the text either way.
test.skipIf(jarTarget().device !== 'ios')(
  'Expand Undo after autocorrect replaces a word under a decoration',
  async (context) => {
    const label = 'undo after autocorrect under a decoration'
    const observed = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: '',
          decorate: 'teh',
          customStrong: false,
        })
        .page('settle')
        .thumb.type('teh ')
        .page('settle')
        .page('undo')
        .page('settle')
        .run(),
    )
    const record = ledger.record(label, examine(observed))
    expect(record.ran).toContain('page-exception')
  },
)
