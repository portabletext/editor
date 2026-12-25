import {lstatSync, mkdtempSync, rmSync, symlinkSync} from 'node:fs'
import {join} from 'node:path'
import {expect, test} from 'vitest'
import {readCycle, SessionWriter, storeDirectory} from './store'

const posixTest = test.runIf(typeof process.getuid === 'function')

test('requires POSIX storage outside the checkout', () => {
  if (!process.getuid) {
    expect(() => storeDirectory(process.cwd())).toThrow(
      'requires a local POSIX /tmp',
    )
    return
  }
  expect(storeDirectory(process.cwd()).startsWith(process.cwd())).toEqual(false)
})

posixTest('does not follow a preexisting session link', ({onTestFinished}) => {
  const root = mkdtempSync('/tmp/esper-test-')
  onTestFinished(() => rmSync(root, {recursive: true}))
  const session = 'a'.repeat(24)
  symlinkSync(root, join(root, session))
  expect(() => new SessionWriter(root, session)).toThrow()
  expect(() => readCycle(root, `${session}/1`)).toThrow('unsafe recording path')
})

posixTest(
  'requires an explicit private cycle and never recreates a deleted recording',
  ({onTestFinished}) => {
    const root = mkdtempSync('/tmp/esper-test-')
    onTestFinished(() => rmSync(root, {recursive: true}))
    const session = 'a'.repeat(24)
    const writer = new SessionWriter(root, session)
    writer.write(1, {type: 'start'})
    writer.write(2, {type: 'start'})
    writer.write(2, {type: 'end'})
    expect(readCycle(root, `${session}/1`)).toEqual('{"type":"start"}\n')
    expect(readCycle(root, `${session}/2`)).toEqual(
      '{"type":"start"}\n{"type":"end"}\n',
    )
    expect(() => readCycle(root, session)).toThrow('explicit session/cycle')
    expect(() => readCycle(root, `${session}/../1`)).toThrow(
      'explicit session/cycle',
    )
    expect(() => writer.write(1, {type: 'start'})).toThrow()
    const path = join(root, session, '1.jsonl')
    expect(lstatSync(path).mode & 0o777).toEqual(0o600)
    expect(lstatSync(join(root, session)).mode & 0o777).toEqual(0o700)
    rmSync(path)
    expect(() => writer.write(1, {type: 'end'})).toThrow()
    symlinkSync(join(root, session, '2.jsonl'), path)
    expect(() => readCycle(root, `${session}/1`)).toThrow(
      'unsafe recording path',
    )
    expect(() => writer.write(1, {type: 'end'})).toThrow(
      'unsafe recording path',
    )
  },
)
