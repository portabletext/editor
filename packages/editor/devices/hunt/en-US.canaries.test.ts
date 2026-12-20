import {jar, jarTarget} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {createLedger, examine, observe} from './oracle.ts'

const ledger = createLedger('en-US.canaries')

// Bug 1: on iOS, Return after a sentence arrives with an automatic Shift and the editor makes a
// line break inside the block. The oracle must flag it from the Return alone.
test.skipIf(jarTarget().device !== 'ios')(
  'Canary bug 1: Return after a sentence on iOS',
  async (context) => {
    const observed = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: '',
          decorate: '',
          customStrong: false,
        })
        .page('settle')
        .thumb.tapCaret()
        .type('Hello. ')
        .enter()
        .page('settle')
        .run(),
    )

    const record = ledger.record('bug 1 editor', examine(observed))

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
        text: '',
        decorate: '',
        customStrong: false,
      })
      .page('settle')
      .thumb.tapCaret()
      .type('Hello. ')
      .enter()
      .page('settle')
      .run(),
  )

  const record = ledger.record('bug 1 control', examine(observed))

  expect(record.ran).toContain('intent-vs-effect')
  expect(record.findings).toEqual([])
})
