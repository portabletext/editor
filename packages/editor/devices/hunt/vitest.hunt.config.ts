import {fileURLToPath} from 'node:url'
import {jarProject} from 'thumbjar/vitest'
import {defineConfig} from 'vitest/config'

/**
 * The phone-bug hunt, kept apart from `vitest.devices.config.ts` so the regular device tests never
 * run it. Android runs the Japanese canaries and the bug 4 probe, iOS the English canary.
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
        include: ['ja-JP.*.test.ts'],
      }),
      jarProject({
        name: 'hunt-ios-en-US',
        device: 'ios',
        keyboard: 'en-US',
        include: ['en-US.*.test.ts'],
      }),
    ],
  },
})
