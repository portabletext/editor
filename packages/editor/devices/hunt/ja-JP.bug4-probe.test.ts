import {jar, jarTarget} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {createLedger, describeConversion, examine, observe} from './oracle.ts'

const ledger = createLedger('ja-JP.bug4-probe')

const onAndroid = jarTarget().device === 'android'

// Bug 4: a remote edit inside the reading being composed stops Gboard from converting the whole
// reading. The probe records whether `keys('')` after a page step can still pick the whole word.
// Not offered is bug 4's own symptom, not proof that the step cannot be reached: the control below
// makes the same steps with the remote edit outside the word.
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

// Offered here means converting after a page step is reachable, so a probe that was not offered
// reproduced bug 4. Not offered here means the step is unreachable and the probe says nothing.
test.skipIf(!onAndroid)(
  'Control bug 4: converting the reading after a remote edit outside it',
  async (context) => {
    const observed = await observe(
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

    const conversion = describeConversion(observed)
    ledger.note('bug 4 control', {
      conversion: conversion.outcome,
      message: conversion.message,
    })
    const record = ledger.record('bug 4 control', examine(observed))

    expect(conversion.outcome).toEqual('offered')
    expect(record.findings).toEqual([])
  },
)

// A plain contenteditable has no editor to re-render, so this separates the two readings of the
// control above. Converts here: any remote edit in the editor's block ends the composition, which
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
