import {fileURLToPath} from 'node:url'
import {describe, expect, test} from 'vitest'
import {startVitest} from 'vitest/node'

const root = fileURLToPath(new URL('..', import.meta.url))

describe('the Japanese device tests', () => {
  test('fails every case when the run returns kana for required candidates', async () => {
    expect(
      await runSuite({
        file: 'tests/ja.test.ts',
        setupFiles: ['scripts/fixtures/suites/typing-commits-kana.ts'],
      }),
    ).toEqual({
      file: 'failed',
      errors: [],
      tests: [
        {
          name: 'Scenario: Typing kyou twice into a plain contenteditable',
          state: 'failed',
        },
        {
          name: 'Scenario: Typing kyou twice into an empty block',
          state: 'failed',
        },
        {
          name: 'Scenario: Typing kyou twice after existing text',
          state: 'failed',
        },
      ],
    })
  }, 30_000)

  test('passes every case when the run returns the required kanji', async () => {
    expect(
      await runSuite({
        file: 'tests/ja.test.ts',
        setupFiles: [
          'scripts/fixtures/suites/typing-commits-kanji-with-space.ts',
        ],
      }),
    ).toEqual({
      file: 'passed',
      errors: [],
      tests: [
        {
          name: 'Scenario: Typing kyou twice into a plain contenteditable',
          state: 'passed',
        },
        {
          name: 'Scenario: Typing kyou twice into an empty block',
          state: 'passed',
        },
        {
          name: 'Scenario: Typing kyou twice after existing text',
          state: 'passed',
        },
      ],
    })
  }, 30_000)

  test('fails every case when a tapped kanji candidate remains kana', async () => {
    expect(
      await runSuite({
        file: 'tests/ja.test.ts',
        setupFiles: [
          'scripts/fixtures/suites/typing-keeps-kana-after-picking-kanji.ts',
        ],
      }),
    ).toEqual({
      file: 'failed',
      errors: [],
      tests: [
        {
          name: 'Scenario: Typing kyou twice into a plain contenteditable',
          state: 'failed',
        },
        {
          name: 'Scenario: Typing kyou twice into an empty block',
          state: 'failed',
        },
        {
          name: 'Scenario: Typing kyou twice after existing text',
          state: 'failed',
        },
      ],
    })
  }, 30_000)

  test('fails every case when the text is right but the page recorded no composition', async () => {
    expect(
      await runSuite({
        file: 'tests/ja.test.ts',
        setupFiles: [
          'scripts/fixtures/suites/typing-records-no-composition.ts',
        ],
      }),
    ).toEqual({
      file: 'failed',
      errors: [],
      tests: [
        {
          name: 'Scenario: Typing kyou twice into a plain contenteditable',
          state: 'failed',
        },
        {
          name: 'Scenario: Typing kyou twice into an empty block',
          state: 'failed',
        },
        {
          name: 'Scenario: Typing kyou twice after existing text',
          state: 'failed',
        },
      ],
    })
  }, 30_000)
})

/** Runs one test file in a Vitest of its own, without the device project, and reads back its state. */
async function runSuite({
  file,
  setupFiles,
}: {
  file: string
  setupFiles: string[]
}) {
  const exitCode = process.exitCode
  const vitest = await startVitest('test', [], {
    root,
    config: false,
    watch: false,
    include: [file],
    setupFiles,
    testTimeout: 5_000,
    reporters: [],
  })
  try {
    const [testModule] = vitest.state.getTestModules()
    return {
      file: testModule!.state(),
      errors: testModule!.errors().map((error) => error.message),
      tests: [...testModule!.children.allTests()].map((testCase) => ({
        name: testCase.name,
        state: testCase.result().state,
      })),
    }
  } finally {
    await vitest.close()
    // The inner run marks a failed file in the exit code of the process it shares with this test.
    process.exitCode = exitCode
  }
}
