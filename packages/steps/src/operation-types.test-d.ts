import type {JSONValue} from '@portabletext/patches'
import {describe, expectTypeOf, test} from 'vitest'
import type {Operation} from './interpret-patches'
import type {Path, Step} from './step-mapper'

describe('Operation', () => {
  test('insert.text', () => {
    expectTypeOf<Extract<Operation, {type: 'insert.text'}>>().not.toBeNever()
    expectTypeOf<Extract<Operation, {type: 'insert.text'}>>().toEqualTypeOf<{
      type: 'insert.text'
      path: Path
      offset: number
      text: string
    }>()
  })

  test('remove.text', () => {
    expectTypeOf<Extract<Operation, {type: 'remove.text'}>>().not.toBeNever()
    expectTypeOf<Extract<Operation, {type: 'remove.text'}>>().toEqualTypeOf<{
      type: 'remove.text'
      path: Path
      offset: number
      text: string
    }>()
  })

  test('set value is a JSON value', () => {
    expectTypeOf<
      Extract<Operation, {type: 'set'}>['value']
    >().toEqualTypeOf<JSONValue>()
  })
})

describe('Step', () => {
  test('insert.text', () => {
    expectTypeOf<Extract<Step, {type: 'insert.text'}>>().not.toBeNever()
    expectTypeOf<Extract<Step, {type: 'insert.text'}>>().toEqualTypeOf<{
      type: 'insert.text'
      path: Path
      offset: number
      length: number
    }>()
  })

  test('remove.text', () => {
    expectTypeOf<Extract<Step, {type: 'remove.text'}>>().not.toBeNever()
    expectTypeOf<Extract<Step, {type: 'remove.text'}>>().toEqualTypeOf<{
      type: 'remove.text'
      path: Path
      offset: number
      length: number
    }>()
  })
})
