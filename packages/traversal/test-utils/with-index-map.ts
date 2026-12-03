import {inject} from 'vitest'

declare module 'vitest' {
  export interface ProvidedContext {
    withIndexMap: boolean
  }
}

/**
 * Each suite runs twice, once per vitest project: with the snapshot's
 * `indexMap` built from the value, and without any `indexMap`, since every
 * lookup has to work from the value alone.
 */
export function buildTestIndexMap(
  build: () => Map<string, number>,
): Map<string, number> | undefined {
  return inject('withIndexMap') ? build() : undefined
}
