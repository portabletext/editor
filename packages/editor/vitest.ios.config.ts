import {fileURLToPath} from 'node:url'
import {jarProject} from 'thumbjar/vitest'
import {defineConfig, mergeConfig} from 'vitest/config'

export default defineConfig({
  root: fileURLToPath(new URL('android', import.meta.url)),
  test: {
    projects: [
      mergeConfig(
        jarProject({
          device: 'ios',
          keyboard: 'en-US',
          include: ['tests/en.test.ts'],
        }),
        {test: {provide: {editorDevice: 'ios'}}},
      ),
      mergeConfig(
        jarProject({
          device: 'ios',
          keyboard: 'ja-JP',
          include: ['tests/ja.test.ts'],
        }),
        {test: {provide: {editorDevice: 'ios'}}},
      ),
    ],
  },
})
