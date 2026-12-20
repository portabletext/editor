import {jar, jarTarget} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {
  compare,
  createLedger,
  describeConversion,
  examine,
  observe,
} from './oracle.ts'

const ledger = createLedger('ja-JP.bug4-probe')

const onAndroid = jarTarget().device === 'android'

// Bug 4: a remote edit inside the reading being composed stops Gboard from converting the whole
// reading. The probe records whether `keys('')` after a page step can still pick the whole word.
// Not offered is bug 4's own symptom, not proof that the step cannot be reached: the plain-field
// probe below makes the same steps in a field with no editor.
test.skipIf(!onAndroid)(
  'Probe bug 4: converting the reading after a remote edit inside it',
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
        .thumb.keys('kyou')
        .page('remote', {operation: 'insert', text: 'X', place: 'composition'})
        .thumb.keys('')
        .pick('今日')
        .page('settle')
        .run(),
    )

    const conversion = describeConversion(observed)
    ledger.note('bug 4 probe', {
      conversion: conversion.outcome,
      message: conversion.message,
    })
    const record = ledger.record('bug 4 probe', examine(observed))

    expect(['offered', 'not-offered']).toContain(conversion.outcome)
    expect(record.ran).toContain('page-exception')
  },
)

// Bug 4 reaches further than the inventory says: the editor ends the composition on any remote
// edit in the block, so the reading is not converted after an edit outside it either. The plain
// contenteditable with the same steps is the baseline. It passes when the plain field converts and
// the editor does not, which `compare` records as `candidate-parity`.
test.skipIf(!onAndroid)(
  'Canary bug 4: converting the reading after a remote edit outside it',
  async (context) => {
    const baseline = await observe(
      jar(context)
        .page('configure', {
          mount: 'control',
          text: 'foo',
          decorate: '',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .page('remote', {operation: 'insert', text: 'X', place: 'start'})
        .thumb.keys('')
        .pick('今日')
        .page('settle')
        .run(),
    )
    const editor = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: 'foo',
          decorate: '',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .page('remote', {operation: 'insert', text: 'X', place: 'start'})
        .thumb.keys('')
        .pick('今日')
        .page('settle')
        .run(),
    )

    const record = ledger.record(
      'bug 4 canary',
      examine(editor),
      compare(baseline, editor),
    )

    expect(record.ran).toContain('candidate-parity')
    expect(record.findings.map((finding) => finding.kind)).toContain(
      'candidate-parity',
    )
  },
)

// A plain contenteditable has no editor to re-render, so this separates the two readings of the
// canary above. Converts here: any remote edit in the editor's block ends the composition, which
// makes bug 4 wider than the inventory says. Does not convert either: the step after a page action
// is not reachable, which is for Jar. It is a probe, so it asserts neither outcome.
test.skipIf(!onAndroid)(
  'Probe bug 4: converting the reading after a DOM edit outside it in a plain contenteditable',
  async (context) => {
    const observed = await observe(
      jar(context)
        .page('configure', {
          mount: 'control',
          text: 'foo',
          decorate: '',
          customStrong: false,
        })
        .page('settle')
        .thumb.keys('kyou')
        .page('remote', {operation: 'insert', text: 'X', place: 'start'})
        .thumb.keys('')
        .pick('今日')
        .page('settle')
        .run(),
    )

    const conversion = describeConversion(observed)
    ledger.note('bug 4 plain', {
      conversion: conversion.outcome,
      message: conversion.message,
    })
    const record = ledger.record('bug 4 plain', examine(observed))

    expect(['offered', 'not-offered']).toContain(conversion.outcome)
    expect(record.ran).toContain('page-exception')
  },
)
