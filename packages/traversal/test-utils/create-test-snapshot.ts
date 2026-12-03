// Keep in sync with `packages/editor/test-utils/create-test-snapshot.ts`.
import {compileSchema, defineSchema} from '@portabletext/schema'
import type {TraversalSnapshot} from '../src/traversal/traversal-snapshot'
import {buildBlockIndexMap} from './build-block-index-map'

export function createTestSnapshot(snapshot: {
  context?: Partial<TraversalSnapshot['context']> & Record<string, unknown>
}): TraversalSnapshot {
  const context = {
    containers: snapshot.context?.containers ?? new Map(),
    schema: snapshot.context?.schema ?? compileSchema(defineSchema({})),
    value: snapshot.context?.value ?? [],
  }
  const indexMap = buildBlockIndexMap(
    context.schema,
    context.containers,
    context.value,
  )

  return indexMap ? {indexMap, context} : {context}
}
