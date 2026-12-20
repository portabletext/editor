import {jar, jarTarget} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {createLedger, examine, observe} from './oracle.ts'

const ledger = createLedger('en-US.canaries')

// Bug 1: on iOS, Return after a sentence arrives as a keydown Enter with `shiftKey` set by
// auto-capitalisation and the editor makes a line break inside the block. The test taps Return and
// holds no Shift, so the intent is a new paragraph whatever events fire.
test.skipIf(jarTarget().device !== 'ios')(
  'Canary bug 1: Return after a sentence on iOS',
  async (context) => {
    const observed = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: 'Hello. ',
          decorate: '',
          customStrong: false,
        })
        .page('settle')
        .thumb.tapCaret()
        .enter()
        .page('settle')
        .run(),
    )

    const record = ledger.record('bug 1 editor', examine(observed))

    expect(record.ran).toContain('intent-vs-effect')
    expect(record.findings.map((finding) => finding.kind)).toContain(
      'intent-vs-effect',
    )
  },
)

test('Control bug 1: Return after a sentence in a plain contenteditable', async (context) => {
  const observed = await observe(
    jar(context)
      .page('configure', {
        mount: 'control',
        text: 'Hello. ',
        decorate: '',
        customStrong: false,
      })
      .page('settle')
      .thumb.tapCaret()
      .enter()
      .page('settle')
      .run(),
  )

  const record = ledger.record('bug 1 control', examine(observed))

  expect(record.ran).toContain('intent-vs-effect')
  expect(record.findings).toEqual([])
})
