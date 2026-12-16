import {fileURLToPath} from 'node:url'
import {jarProject} from 'thumbjar/vitest'
import {defineConfig, mergeConfig} from 'vitest/config'

/**
 * The Android device tests, kept out of `vitest.config.ts` so `vitest --run`
 * never needs an emulator. `thumbjar run` prepares the device for one
 * keyboard, and the project of that keyboard runs its test files.
 */
export default defineConfig({
  root: fileURLToPath(new URL('android', import.meta.url)),
  test: {
    reporters:
      process.env.GITHUB_ACTIONS === 'true'
        ? ['default', 'github-actions']
        : ['default'],
    projects: [
      {
        test: {
          name: 'android-unit',
          environment: 'node',
          include: ['scripts/**/*.test.ts'],
        },
      },
      mergeConfig(
        jarProject({
          device: 'android',
          keyboard: 'en-US',
          include: ['tests/en*.test.ts'],
        }),
        {test: {provide: {editorDevice: 'android'}}},
      ),
      mergeConfig(
        jarProject({
          device: 'android',
          keyboard: 'ja-JP',
          include: ['tests/ja*.test.ts'],
        }),
        {test: {provide: {editorDevice: 'android'}}},
      ),
    ],
  },
})
