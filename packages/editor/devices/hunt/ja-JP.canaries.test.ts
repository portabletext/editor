import {jar, jarTarget} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {compare, createLedger, examine, observe} from './oracle.ts'

const ledger = createLedger('ja-JP.canaries')

const onAndroid = jarTarget().device === 'android'

// Bug 2: a decoration that depends on the text appears while the reading is typed and disappears
// when it converts, and the editor throws `removeChild`. Gboard offering no candidate for the
// reading under the decoration, where it offers one without, is the same fault seen from the
// keyboard: the decoration cut the composition short before the page threw.
test.skipIf(!onAndroid)(
  'Canary bug 2: a decoration on the reading while converting',
  async (context) => {
    const baseline = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: '',
          decorate: '',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .pick('今日')
        .page('settle')
        .run(),
    )
    const decorated = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: '',
          decorate: 'きょう',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .pick('今日')
        .page('settle')
        .run(),
    )

    const record = ledger.record(
      'bug 2 editor',
      examine(decorated),
      compare(baseline, decorated),
    )

    const kinds = record.findings.map((finding) => finding.kind)
    expect(
      kinds.includes('page-exception') || kinds.includes('candidate-parity'),
    ).toBe(true)
  },
)

test.skipIf(!onAndroid)(
  'Control bug 2: converting in a plain contenteditable',
  async (context) => {
    const observed = await observe(
      jar(context)
        .page('configure', {
          mount: 'control',
          text: '',
          decorate: 'きょう',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .pick('今日')
        .page('settle')
        .run(),
    )

    const record = ledger.record('bug 2 control', examine(observed))

    expect(record.ran).toContain('page-exception')
    expect(record.findings).toEqual([])
  },
)

// Bug 3: a decoration on the converted word shows an extra copy of the text, or stops the
// conversion. The same steps without the decoration are the baseline.
test.skipIf(!onAndroid)(
  'Canary bug 3: a decoration on the converted word',
  async (context) => {
    const baseline = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: '',
          decorate: '',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .pick('今日')
        .keys('kyou')
        .pick('今日')
        .page('settle')
        .run(),
    )
    const decorated = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: '',
          decorate: '今日',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .pick('今日')
        .keys('kyou')
        .pick('今日')
        .page('settle')
        .run(),
    )

    const record = ledger.record(
      'bug 3 editor',
      examine(decorated),
      compare(baseline, decorated),
    )

    const kinds = record.findings.map((finding) => finding.kind)
    expect(
      kinds.includes('model-dom-text') ||
        kinds.includes('metamorphic-text') ||
        kinds.includes('candidate-parity'),
    ).toBe(true)
  },
)

test.skipIf(!onAndroid)(
  'Control bug 3: converting twice in a plain contenteditable',
  async (context) => {
    const baseline = await observe(
      jar(context)
        .page('configure', {
          mount: 'control',
          text: '',
          decorate: '',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .pick('今日')
        .keys('kyou')
        .pick('今日')
        .page('settle')
        .run(),
    )
    const decorated = await observe(
      jar(context)
        .page('configure', {
          mount: 'control',
          text: '',
          decorate: '今日',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .pick('今日')
        .keys('kyou')
        .pick('今日')
        .page('settle')
        .run(),
    )

    const record = ledger.record(
      'bug 3 control',
      examine(decorated),
      compare(baseline, decorated),
    )

    expect(record.ran).toContain('metamorphic-text')
    expect(record.findings).toEqual([])
  },
)

// Bug 5: Undo right after a conversion leaves the reading instead of the text before it.
test.skipIf(!onAndroid)(
  'Canary bug 5: Undo after a conversion',
  async (context) => {
    const observed = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: 'x',
          decorate: '',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .pick('今日')
        .page('settle')
        .page('undo')
        .page('settle')
        .page('redo')
        .page('settle')
        .run(),
    )

    const record = ledger.record('bug 5 editor', examine(observed))

    expect(record.findings.map((finding) => finding.kind)).toContain(
      'undo-redo-roundtrip',
    )
  },
)

test.skipIf(!onAndroid)(
  'Control bug 5: Undo after a conversion in a plain contenteditable',
  async (context) => {
    const observed = await observe(
      jar(context)
        .page('configure', {
          mount: 'control',
          text: 'x',
          decorate: '',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .pick('今日')
        .page('settle')
        .page('undo')
        .page('settle')
        .page('redo')
        .page('settle')
        .run(),
    )

    const record = ledger.record('bug 5 control', examine(observed))

    expect(record.ran).toContain('undo-redo-roundtrip')
    expect(record.findings).toEqual([])
  },
)

// Bug 6: a remote edit that only changes the marks of the span being composed makes the committed
// word appear twice when the decorator renders its own markup. The same steps without the remote
// edit are the baseline.
test.skipIf(!onAndroid)(
  'Canary bug 6: a remote bold on the span being composed',
  async (context) => {
    const baseline = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: 'foo',
          decorate: '',
          customStrong: true,
        })
        .page('settle')
        .thumb.keys('kyo')
        .page('remote', {operation: 'none'})
        .thumb.keys('u')
        .pick('今日')
        .page('settle')
        .run(),
    )
    const remoteBold = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: 'foo',
          decorate: '',
          customStrong: true,
        })
        .page('settle')
        .thumb.keys('kyo')
        .page('remote', {operation: 'mark', mark: 'strong'})
        .thumb.keys('u')
        .pick('今日')
        .page('settle')
        .run(),
    )

    const record = ledger.record(
      'bug 6 editor',
      examine(remoteBold),
      compare(baseline, remoteBold),
    )

    const kinds = record.findings.map((finding) => finding.kind)
    expect(
      kinds.includes('candidate-parity') ||
        kinds.includes('metamorphic-text') ||
        kinds.includes('model-dom-text'),
    ).toBe(true)
  },
)

test.skipIf(!onAndroid)(
  'Control bug 6: a mark-only change in a plain contenteditable',
  async (context) => {
    const baseline = await observe(
      jar(context)
        .page('configure', {
          mount: 'control',
          text: 'foo',
          decorate: '',
          customStrong: true,
        })
        .page('settle')
        .thumb.keys('kyo')
        .page('remote', {operation: 'none'})
        .thumb.keys('u')
        .pick('今日')
        .page('settle')
        .run(),
    )
    const remoteBold = await observe(
      jar(context)
        .page('configure', {
          mount: 'control',
          text: 'foo',
          decorate: '',
          customStrong: true,
        })
        .page('settle')
        .thumb.keys('kyo')
        .page('remote', {operation: 'mark', mark: 'strong'})
        .thumb.keys('u')
        .pick('今日')
        .page('settle')
        .run(),
    )

    const record = ledger.record(
      'bug 6 control',
      examine(remoteBold),
      compare(baseline, remoteBold),
    )

    expect(record.ran).toContain('metamorphic-text')
    expect(record.findings).toEqual([])
  },
)
