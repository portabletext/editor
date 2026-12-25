import {mkdtempSync, rmSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {afterEach, expect, test, vi} from 'vitest'
import type {TestCase, TestModule, TestSpecification, Vitest} from 'vitest/node'
import {read} from './read.ts'
import EsperReporter from './reporter.ts'
import {readCycle} from './store.ts'

const location = vi.hoisted(() => ({store: ''}))

vi.mock('./checkout.ts', () => ({
  checkout: () => ({head: 'a'.repeat(40), files: {}, problems: []}),
}))
vi.mock('./store.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./store.ts')>()),
  storeDirectory: () => location.store,
}))

const posixTest = test.runIf(typeof process.getuid === 'function')
const root = resolve(import.meta.dirname, '../../..')
const project = {name: 'unit'}

afterEach(() => {
  vi.restoreAllMocks()
})

posixTest(
  'saves windows, suite hook errors and an unusual error name where the reader accepts them',
  ({onTestFinished}) => {
    location.store = mkdtempSync('/tmp/esper-test-')
    onTestFinished(() => rmSync(location.store, {recursive: true}))
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    const provide = vi.fn()
    const reporter = new EsperReporter()
    reporter.onInit(stub<Vitest>({config: {root}, provide}))
    const session = provide.mock.calls[0]?.[1].session
    const editor = {
      helper: 'createTestEditor',
      name: 'editor',
      seed: {value: [], selection: null},
      final: {value: [], selection: null},
      changes: [
        {
          origin: 'remote',
          operations: [{type: 'insert.text', path: [], offset: 0, text: 'foo'}],
        },
      ],
      dropped: 0,
      problems: [],
    }
    const windows = [
      {
        retry: 0,
        repeat: 0,
        closed: true,
        unsupported: false,
        editors: [editor],
      },
      {
        retry: 1,
        repeat: 0,
        closed: true,
        unsupported: false,
        editors: [editor],
      },
    ]
    const suiteError = {name: 'Error', message: 'afterAll broke', stacks: []}
    const testModule = {
      project,
      moduleId: join(root, 'foo.test.ts'),
      relativeModuleId: 'foo.test.ts',
      state: () => 'failed',
      errors: () => [],
      children: {
        allSuites: () => [{errors: () => [suiteError]}],
        allTests: () => [bad, good],
      },
    }
    const bad = {
      id: '1',
      project,
      module: testModule,
      fullName: 'bad name',
      result: () => ({
        state: 'failed',
        errors: [{name: 42, message: 'bad name', stacks: []}],
      }),
      diagnostic: () => ({retryCount: 1, repeatCount: 0}),
      meta: () => ({esper: {session, windows}}),
    }
    const good = {
      id: '2',
      project,
      module: testModule,
      fullName: 'good sibling',
      result: () => ({state: 'passed'}),
      diagnostic: () => undefined,
      meta: () => ({}),
    }
    reporter.onTestRunStart([stub<TestSpecification>(testModule)])
    reporter.onTestCaseResult(stub<TestCase>(bad))
    reporter.onTestRunEnd([stub<TestModule>(testModule)], [], 'failed')

    const ref = `${session}/1`
    const cycle = read(ref, readCycle(location.store, ref))
    expect(cycle.gaps).toEqual([])
    expect(cycle.cases).toEqual([
      {
        type: 'case',
        id: '1',
        project: 'unit',
        module: 'foo.test.ts',
        name: 'bad name',
        state: 'failed',
        errors: [{name: null, message: 'bad name', diff: null, frames: []}],
        retry: 1,
        repeat: 0,
        windows,
        foreign: false,
      },
      {
        type: 'case',
        id: '2',
        project: 'unit',
        module: 'foo.test.ts',
        name: 'good sibling',
        state: 'passed',
        errors: [],
        retry: null,
        repeat: null,
        windows: null,
        foreign: false,
      },
    ])
    expect(cycle.errors).toEqual([
      {
        project: 'unit',
        module: 'foo.test.ts',
        state: 'failed',
        errors: [
          {name: 'Error', message: 'afterAll broke', diff: null, frames: []},
        ],
      },
    ])
  },
)

function stub<Value>(value: object) {
  return value as Value
}
