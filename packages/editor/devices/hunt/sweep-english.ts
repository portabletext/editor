import type {Json} from 'thumbjar'
import {jar, jarTarget} from 'thumbjar/vitest'
import type {TestContext} from 'vitest'
import {examine, observe, type createLedger} from './oracle.ts'

export type EnglishCase = {
  action: 'Enter' | 'Backspace'
  /** `sentence` is `Hello. ` with the caret at its end; `empty` is an empty block. */
  position: 'sentence' | 'empty'
  decoration: boolean
  customDecorator: boolean
  remoteMark: boolean
}

/**
 * Runs one English sweep case and returns what the ledger recorded. The case asserts nothing about
 * the text: the oracle decides, and a finding is a ledger entry, not a failure.
 */
export async function runEnglishCase(
  context: TestContext,
  ledger: ReturnType<typeof createLedger>,
  label: string,
  row: EnglishCase,
) {
  const remote: Json = {operation: 'mark', mark: 'strong'}
  const configured = jar(context).page('configure', {
    mount: 'editor',
    text: row.position === 'sentence' ? 'Hello. ' : '',
    decorate: row.decoration ? 'Hello' : '',
    customStrong: row.customDecorator,
  })
  const prepared = (
    row.remoteMark ? configured.page('remote', remote) : configured
  ).page('settle')

  // `configure` already put the caret at the end of the editor's last block through the editor's own
  // select event, which is a page action. The empty block takes that caret because thumbjar's
  // `tapCaret` refuses the editor's empty line today (Jar is fixing it). Only the sentence cases tap,
  // and only on iOS, whose keyboard needs a tap to see the loaded text.
  const ready =
    row.position === 'sentence' && jarTarget().device === 'ios'
      ? prepared.thumb.tapCaret()
      : prepared.thumb
  const observed = await observe(
    (row.action === 'Enter' ? ready.enter() : ready.backspace())
      .page('settle')
      .run(),
  )
  return ledger.record(label, examine(observed))
}

export type BackspaceCase = {
  presses: 1 | 2
  typeAfter: boolean
  fixture: 'plain' | 'decoration' | 'custom decorator' | 'remote mark'
}

/**
 * Backspace in an empty editor, then optionally a letter. The decoration matches the letter, so it
 * covers what is typed afterwards. Like the sweep cases, it records the ledger and asserts nothing
 * about the text.
 */
export async function runBackspaceCase(
  context: TestContext,
  ledger: ReturnType<typeof createLedger>,
  label: string,
  row: BackspaceCase,
) {
  const configured = jar(context).page('configure', {
    mount: 'editor',
    text: '',
    decorate: row.fixture === 'decoration' ? 'a' : '',
    customStrong: row.fixture === 'custom decorator',
  })
  const prepared = (
    row.fixture === 'remote mark'
      ? configured.page('remote', {operation: 'mark', mark: 'strong'})
      : configured
  ).page('settle')

  // The caret is already in the empty block (see `runEnglishCase`), so there is no tap.
  const deleted = prepared.thumb.backspace(row.presses)
  const observed = await observe(
    (row.typeAfter ? deleted.type('a') : deleted).page('settle').run(),
  )
  return ledger.record(label, examine(observed))
}
