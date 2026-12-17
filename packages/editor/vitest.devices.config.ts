import {fileURLToPath} from 'node:url'
import {jarProject} from 'thumbjar/vitest'
import {defineConfig, type TestProjectInlineConfiguration} from 'vitest/config'

/**
 * The device tests, kept out of `vitest.config.ts` so `vitest --run` never needs a device.
 * `thumbjar run` prepares the device for one keyboard, and the project of that device and
 * keyboard runs its test file.
 */
export default defineConfig({
  root: fileURLToPath(new URL('devices', import.meta.url)),
  test: {
    reporters:
      process.env.GITHUB_ACTIONS === 'true'
        ? ['default', 'github-actions']
        : ['default'],
    projects: [
      withDevice(
        'android',
        jarProject({
          name: 'android-en-US',
          device: 'android',
          keyboard: 'en-US',
          include: ['en-US.test.ts'],
        }),
      ),
      withDevice(
        'android',
        jarProject({
          name: 'android-ja-JP',
          device: 'android',
          keyboard: 'ja-JP',
          include: ['ja-JP.test.ts'],
        }),
      ),
      withDevice(
        'ios',
        jarProject({
          device: 'ios',
          keyboard: 'en-US',
          include: ['en-US.test.ts'],
        }),
      ),
      withDevice(
        'ios',
        jarProject({
          device: 'ios',
          keyboard: 'ja-JP',
          include: ['ja-JP.test.ts'],
        }),
      ),
    ],
  },
})

/**
 * Tells a test file which device it runs on, read with `inject('editorDevice')`.
 */
function withDevice(
  device: 'android' | 'ios',
  project: TestProjectInlineConfiguration,
): TestProjectInlineConfiguration {
  return {
    ...project,
    test: {
      ...project.test,
      provide: {...project.test?.provide, editorDevice: device},
    },
  }
}
