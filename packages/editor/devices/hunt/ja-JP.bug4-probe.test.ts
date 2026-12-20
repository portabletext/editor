import {jar, jarTarget} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {createLedger, describeConversion, examine, observe} from './oracle.ts'

const ledger = createLedger('ja-JP.bug4-probe')

// Bug 4: a remote edit inside the reading being composed stops Gboard from converting the whole
// reading. This records whether `keys('')` after a page step can still pick the whole word. It does
// not judge the outcome: both answers settle whether "convert after a page step" is reachable.
test.skipIf(jarTarget().device !== 'android')(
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
        .page('remote', {operation: 'insert', text: 'X'})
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
