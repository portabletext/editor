import {vi} from 'vitest'

vi.mock(import('thumbjar/vitest'), async () => {
  const {fakeJar} = await import('../fake-jar.ts')
  return {jar: () => fakeJar({words: ['今日', '今日'], composes: false})}
})
