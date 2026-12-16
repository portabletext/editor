import {readdirSync, readFileSync} from 'node:fs'
import {describe, expect, test} from 'vitest'

const deviceFiles = readdirSync(new URL('../tests/', import.meta.url))
  .filter((name) => name.endsWith('.test.ts'))
  .map((name) => `tests/${name}`)
  .sort()

describe('the Android workflow', () => {
  const workflow = readFileSync(
    new URL('../../../../.github/workflows/android-ime.yml', import.meta.url),
    'utf8',
  )
    .split('\n  emulator:\n')[1]!
    .split('\n  result:\n')[0]!
  const rows = [...workflow.matchAll(/^ {10}- \{([^}]*)\}$/gm)].map((match) => {
    const row = Object.fromEntries(
      match[1]!
        .split(',')
        .map((pair) => pair.split(':').map((part) => part.trim()))
        .filter((pair) => pair[0] !== ''),
    )
    return {keyboard: row.keyboard as string, file: row.file as string}
  })

  test('runs each editor device suite in a job prepared for its keyboard', () => {
    expect(rows).toEqual([
      {keyboard: 'ja-JP', file: 'tests/ja.test.ts'},
      {keyboard: 'en-US', file: 'tests/en.test.ts'},
      {keyboard: 'ja-JP', file: 'tests/ja.enter.test.ts'},
      {keyboard: 'en-US', file: 'tests/en.enter.test.ts'},
      {keyboard: 'en-US', file: 'tests/en.insert.break.test.ts'},
      {keyboard: 'en-US', file: 'tests/en.insert.text.test.ts'},
    ])
  })

  test('leaves out only the hand-run `textarea` control', () => {
    expect(
      deviceFiles.filter((file) => !rows.some((row) => row.file === file)),
    ).toEqual(['tests/en-textarea.test.ts'])
  })

  test('gives the job a cap equal to every step cap added up, so a hang in every step still leaves the steps that report', () => {
    const jobCap = Number(/^ {4}timeout-minutes: (\d+)$/m.exec(workflow)?.[1])
    const stepCaps = stepsOf(workflow).map((step) =>
      Number(/^ {8}timeout-minutes: (\d+)$/m.exec(step)?.[1]),
    )

    // A step without a cap would run up to the job's cap, and the sum below would not hold it.
    expect(stepCaps.filter((cap) => !Number.isInteger(cap))).toEqual([])
    expect(jobCap).toBeLessThanOrEqual(360)
    expect(jobCap).toEqual(stepCaps.reduce((sum, cap) => sum + cap, 0))
  })

  test('names each job and its artifact after its file, and runs the file it names on its keyboard', () => {
    const run = stepsOf(workflow).find((step) =>
      step.includes('name: Run on emulator'),
    )
    const upload = stepsOf(workflow).find((step) =>
      step.includes('actions/upload-artifact'),
    )

    expect({
      job: /^ {4}name: (.*)$/m.exec(workflow)?.[1],
      suiteName: /^ {8}run: (echo "name=.*)$/m.exec(workflow)?.[1],
      run: /^ {8}run: >-\n((?: {10}.*\n?)+)/m
        .exec(run ?? '')?.[1]
        ?.trim()
        .replace(/\s+/g, ' '),
      uploadAlways: /^ {8}if: always\(\)$/m.test(upload ?? ''),
      artifact: /^ {10}name: (.*)$/m.exec(upload ?? '')?.[1],
      artifactPath: /^ {10}path: (.*)$/m.exec(upload ?? '')?.[1],
    }).toEqual({
      job: 'Android IME (${{ matrix.suite.file }})',
      suiteName: `echo "name=$(basename '\${{ matrix.suite.file }}' .test.ts)" >> "$GITHUB_OUTPUT"`,
      run: 'pnpm exec thumbjar run --device android --keyboard ${{ matrix.suite.keyboard }} --page android/dist/index.html -- pnpm exec vitest run --config vitest.android.config.ts --project ${{ matrix.suite.keyboard }} ${{ matrix.suite.file }}',
      uploadAlways: true,
      artifact:
        'android-ime-${{ steps.suite.outputs.name }}-api${{ matrix.api }}-${{ github.run_attempt }}',
      artifactPath: 'packages/editor/out/',
    })
  })
})

describe('the iOS workflow', () => {
  const workflow = readFileSync(
    new URL('../../../../.github/workflows/thumbjar-ios.yml', import.meta.url),
    'utf8',
  )

  test('runs the English and Japanese files, each on its own keyboard', () => {
    expect(
      [
        ...workflow.matchAll(/^ {10}- \{lang: (\w+), keyboard: ([\w-]+)\}$/gm),
      ].map((match) => [match[1], match[2]]),
    ).toEqual([
      ['en', 'en-US'],
      ['ja', 'ja-JP'],
    ])
    expect(workflow).toContain('tests/${{ matrix.lang }}.test.ts')
  })

  test('gives the job a cap equal to every step cap added up', () => {
    const jobCap = Number(/^ {4}timeout-minutes: (\d+)$/m.exec(workflow)?.[1])
    const stepCaps = stepsOf(workflow).map((step) =>
      Number(/^ {8}timeout-minutes: (\d+)$/m.exec(step)?.[1]),
    )

    expect(stepCaps.filter((cap) => !Number.isInteger(cap))).toEqual([])
    expect(jobCap).toBeLessThanOrEqual(360)
    expect(jobCap).toEqual(stepCaps.reduce((sum, cap) => sum + cap, 0))
  })
})

function stepsOf(workflow: string): string[] {
  return workflow
    .split(/^ {4}steps:$/m)[1]!
    .split(/^ {6}- /m)
    .slice(1)
}
