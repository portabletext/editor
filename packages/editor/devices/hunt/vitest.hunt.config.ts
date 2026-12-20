import {fileURLToPath} from 'node:url'
import {jarProject} from 'thumbjar/vitest'
import {defineConfig} from 'vitest/config'

/**
 * The phone-bug hunt, kept apart from `vitest.devices.config.ts` so the regular device tests never
 * run it. The canaries and the bug 4 probes are small projects of their own. Each iOS sweep project
 * has at most 12 cases, which keeps one `thumbjar run` well inside thumbjar's time for one attempt.
 */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  test: {
    reporters:
      process.env.GITHUB_ACTIONS === 'true'
        ? ['default', 'github-actions']
        : ['default'],
    projects: [
      jarProject({
        name: 'hunt-android-ja-JP',
        device: 'android',
        keyboard: 'ja-JP',
        include: ['ja-JP.canaries.test.ts', 'ja-JP.bug4-probe.test.ts'],
      }),
      jarProject({
        name: 'hunt-android-ja-JP-sweep',
        device: 'android',
        keyboard: 'ja-JP',
        include: ['ja-JP.sweep-android.test.ts', 'ja-JP.expand-*.test.ts'],
      }),
      jarProject({
        name: 'hunt-android-en-US-sweep',
        device: 'android',
        keyboard: 'en-US',
        include: ['en-US.sweep-*.test.ts', 'en-US.expand-backspace-*.test.ts'],
      }),
      jarProject({
        name: 'hunt-ios-en-US',
        device: 'ios',
        keyboard: 'en-US',
        include: ['en-US.canaries.test.ts'],
      }),
      jarProject({
        name: 'hunt-ios-en-US-sweep-enter',
        device: 'ios',
        keyboard: 'en-US',
        include: ['en-US.sweep-enter.test.ts'],
      }),
      jarProject({
        name: 'hunt-ios-en-US-sweep-backspace',
        device: 'ios',
        keyboard: 'en-US',
        include: ['en-US.sweep-backspace.test.ts'],
      }),
      jarProject({
        name: 'hunt-ios-en-US-expand-backspace-once',
        device: 'ios',
        keyboard: 'en-US',
        include: ['en-US.expand-backspace-once.test.ts'],
      }),
      jarProject({
        name: 'hunt-ios-en-US-expand-backspace-twice',
        device: 'ios',
        keyboard: 'en-US',
        include: [
          'en-US.expand-backspace-twice.test.ts',
          'en-US.expand-autocorrect.test.ts',
        ],
      }),
      jarProject({
        name: 'hunt-ios-ja-JP-sweep',
        device: 'ios',
        keyboard: 'ja-JP',
        include: ['ja-JP.sweep-ios.test.ts', 'ja-JP.expand-undo.test.ts'],
      }),
    ],
  },
})
