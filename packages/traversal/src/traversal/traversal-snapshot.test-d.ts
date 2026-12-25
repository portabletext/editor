import {describe, expectTypeOf, test} from 'vitest'
import type {Node} from '../engine/interfaces/node'
import type {TraversalSnapshot} from './traversal-snapshot'

describe('TraversalSnapshot', () => {
  test('accepts an unset value', () => {
    expectTypeOf<undefined>().toExtend<TraversalSnapshot['context']['value']>()
  })

  test('accepts an array value', () => {
    expectTypeOf<Array<Node>>().toExtend<
      TraversalSnapshot['context']['value']
    >()
  })

  test('requires the value property', () => {
    expectTypeOf<{
      schema: TraversalSnapshot['context']['schema']
      containers: TraversalSnapshot['context']['containers']
    }>().not.toExtend<TraversalSnapshot['context']>()
  })

  test('has a value that is not always an array', () => {
    expectTypeOf<TraversalSnapshot['context']['value']>().not.toExtend<
      Array<Node>
    >()
  })
})
