import {jar} from 'thumbjar/vitest'
import {expect, test} from 'vitest'
import {createLedger, describeConversion, examine, observe} from './oracle.ts'

const ledger = createLedger('ja-JP.sweep-ios')

type Fixture = {name: string; decorate: string; customStrong: boolean}

const fixtures: ReadonlyArray<Fixture> = [
  {name: 'plain', decorate: '', customStrong: false},
  {
    name: 'a decoration on the reading',
    decorate: 'きょう',
    customStrong: false,
  },
  {name: 'a decoration on the word', decorate: '今日', customStrong: false},
  {name: 'a custom decorator', decorate: '', customStrong: true},
]

// thumbjar 2.4 skips a Japanese iOS step that has no candidate pick ("uncommitted composition"), so
// every case here picks its conversion.
for (const fixture of fixtures) {
  test(`Sweep convert on ${fixture.name}`, async (context) => {
    const observed = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: 'x',
          decorate: fixture.decorate,
          customStrong: fixture.customStrong,
        })
        .page('settle')
        // The keyboard needs a tap to see the loaded text.
        .thumb.tapCaret()
        .keys('kyou')
        .pick('今日')
        .page('settle')
        .run(),
    )

    const label = `convert on ${fixture.name}`
    ledger.note(label, {conversion: describeConversion(observed).outcome})
    const record = ledger.record(label, examine(observed))
    expect(record.ran).toContain('page-exception')
  })

  test(`Sweep undo on ${fixture.name}`, async (context) => {
    const observed = await observe(
      jar(context)
        .page('configure', {
          mount: 'editor',
          text: 'x',
          decorate: fixture.decorate,
          customStrong: fixture.customStrong,
        })
        .page('settle')
        // The keyboard needs a tap to see the loaded text.
        .thumb.tapCaret()
        .keys('kyou')
        .pick('今日')
        .page('settle')
        .page('undo')
        .page('settle')
        .page('redo')
        .page('settle')
        .run(),
    )

    const label = `undo on ${fixture.name}`
    ledger.note(label, {conversion: describeConversion(observed).outcome})
    const record = ledger.record(label, examine(observed))
    expect(record.ran).toContain('page-exception')
  })
}
