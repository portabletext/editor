import {defineConfig} from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [],
        test: {
          name: 'unit',
          environment: 'node',
          provide: {withIndexMap: true},
        },
      },
      {
        plugins: [],
        test: {
          name: 'unit (no index map)',
          environment: 'node',
          provide: {withIndexMap: false},
        },
      },
    ],
  },
})
