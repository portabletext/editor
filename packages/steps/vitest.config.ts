import {defineConfig} from 'vitest/config'

export default defineConfig({
  test: {
    typecheck: {
      enabled: true,
      include: ['src/**/*.test-d.ts'],
    },
    projects: [
      {
        plugins: [],
        test: {
          name: 'unit',
          environment: 'node',
        },
      },
    ],
  },
})
