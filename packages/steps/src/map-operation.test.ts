import {describe, expect, test} from 'vitest'
import type {Operation} from './interpret-patches'
import {mapOperation} from './map-operation'
import type {Step} from './step-mapper'

const s1 = [{_key: 'b1'}, 'children', {_key: 's1'}]
const s2 = [{_key: 'b2'}, 'children', {_key: 's2'}]

describe(mapOperation.name, () => {
  test('a set on a removed node is dropped', () => {
    const steps: Array<Step> = [{type: 'unset', path: s1, nearest: null}]
    expect(
      mapOperation(steps, {type: 'set', path: [...s1, 'marks'], value: []}),
    ).toEqual([])
  })

  test('a set on a moved node follows it', () => {
    const steps: Array<Step> = [{type: 'move', from: s1, to: s2}]
    expect(
      mapOperation(steps, {type: 'set', path: [...s1, 'marks'], value: []}),
    ).toEqual([{type: 'set', path: [...s2, 'marks'], value: []}])
  })

  test('an unset of a node that is already gone is dropped', () => {
    const steps: Array<Step> = [
      {type: 'unset', path: [{_key: 'b1'}], nearest: null},
    ]
    expect(mapOperation(steps, {type: 'unset', path: s1})).toEqual([])
  })

  test('a set on a span merged into another is dropped', () => {
    const steps: Array<Step> = [
      {type: 'merge', from: s2, at: {path: s1, offset: 3}},
      {type: 'unset', path: [{_key: 'b2'}], nearest: {path: s1, offset: 3}},
    ]
    expect(
      mapOperation(steps, {type: 'set', path: [...s2, 'marks'], value: []}),
    ).toEqual([])
  })

  test('an unset of a span merged into another is dropped', () => {
    const steps: Array<Step> = [
      {type: 'merge', from: s2, at: {path: s1, offset: 3}},
      {type: 'unset', path: [{_key: 'b2'}], nearest: {path: s1, offset: 3}},
    ]
    expect(mapOperation(steps, {type: 'unset', path: s2})).toEqual([])
  })

  test('an insert next to a removed node is dropped', () => {
    const steps: Array<Step> = [{type: 'unset', path: s1, nearest: null}]
    const node = {_type: 'span', _key: 's3', text: 'x', marks: []}
    expect(
      mapOperation(steps, {type: 'insert', path: s1, position: 'after', node}),
    ).toEqual([])
  })

  test('an insert next to a moved node follows it', () => {
    const steps: Array<Step> = [{type: 'move', from: s1, to: s2}]
    const node = {_type: 'span', _key: 's3', text: 'x', marks: []}
    expect(
      mapOperation(steps, {type: 'insert', path: s1, position: 'after', node}),
    ).toEqual([{type: 'insert', path: s2, position: 'after', node}])
  })

  test('an insert into an empty array of a removed block is dropped', () => {
    const steps: Array<Step> = [
      {type: 'unset', path: [{_key: 'b1'}], nearest: null},
    ]
    const node = {_type: 'span', _key: 's3', text: 'x', marks: []}
    expect(
      mapOperation(steps, {
        type: 'insert',
        path: [{_key: 'b1'}, 'children', 0],
        position: 'before',
        node,
      }),
    ).toEqual([])
  })

  test('a move whose target is gone is dropped', () => {
    const steps: Array<Step> = [{type: 'unset', path: s2, nearest: null}]
    expect(
      mapOperation(steps, {
        type: 'move',
        from: s1,
        position: 'after',
        path: s2,
      }),
    ).toEqual([])
  })

  test('typed text shifts past text typed before it', () => {
    const steps: Array<Step> = [
      {type: 'insert.text', path: s1, offset: 0, length: 2},
    ]
    expect(
      mapOperation(steps, {
        type: 'insert.text',
        path: s1,
        offset: 3,
        text: 'x',
      }),
    ).toEqual([{type: 'insert.text', path: s1, offset: 5, text: 'x'}])
  })

  test('typed text in a removed span is dropped', () => {
    const steps: Array<Step> = [
      {type: 'unset', path: s1, nearest: {path: s2, offset: 0}},
    ]
    expect(
      mapOperation(steps, {
        type: 'insert.text',
        path: s1,
        offset: 1,
        text: 'x',
      }),
    ).toEqual([])
  })

  test('typed text follows a merge', () => {
    const steps: Array<Step> = [
      {type: 'merge', from: s2, at: {path: s1, offset: 3}},
    ]
    expect(
      mapOperation(steps, {
        type: 'insert.text',
        path: s2,
        offset: 1,
        text: 'x',
      }),
    ).toEqual([{type: 'insert.text', path: s1, offset: 4, text: 'x'}])
  })

  test('text inserted where a later insert happened goes after it by default', () => {
    const steps: Array<Step> = [
      {type: 'insert.text', path: s1, offset: 5, length: 1},
    ]
    expect(
      mapOperation(steps, {
        type: 'insert.text',
        path: s1,
        offset: 5,
        text: 'X',
      }),
    ).toEqual([{type: 'insert.text', path: s1, offset: 6, text: 'X'}])
  })

  test('text inserted where a later insert happened stays before it with backward affinity', () => {
    const steps: Array<Step> = [
      {type: 'insert.text', path: s1, offset: 5, length: 1},
    ]
    expect(
      mapOperation(
        steps,
        {type: 'insert.text', path: s1, offset: 5, text: 'X'},
        {affinity: 'backward'},
      ),
    ).toEqual([{type: 'insert.text', path: s1, offset: 5, text: 'X'}])
  })

  test('a removal shrinks to the text that is still there', () => {
    // "foobar": remove "oba" (1..4) after someone removed "ob" (2..4)
    const steps: Array<Step> = [
      {type: 'remove.text', path: s1, offset: 2, length: 2},
    ]
    expect(
      mapOperation(steps, {
        type: 'remove.text',
        path: s1,
        offset: 1,
        text: 'oob',
      }),
    ).toEqual([{type: 'remove.text', path: s1, offset: 1, text: 'o'}])
  })

  test('a removal of text that is all gone is dropped', () => {
    const steps: Array<Step> = [
      {type: 'remove.text', path: s1, offset: 0, length: 6},
    ]
    expect(
      mapOperation(steps, {
        type: 'remove.text',
        path: s1,
        offset: 1,
        text: 'oo',
      }),
    ).toEqual([])
  })

  test('a removal keeps text typed inside it, in two pieces', () => {
    // "foobar": remove "ooba" (1..5) after "X" was typed at 3
    const steps: Array<Step> = [
      {type: 'insert.text', path: s1, offset: 3, length: 1},
    ]
    expect(
      mapOperation(steps, {
        type: 'remove.text',
        path: s1,
        offset: 1,
        text: 'ooba',
      }),
    ).toEqual([
      {type: 'remove.text', path: s1, offset: 4, text: 'ba'},
      {type: 'remove.text', path: s1, offset: 1, text: 'oo'},
    ])
  })

  test('a removal across a split removes from both halves', () => {
    // "foobar" split at 3 into s1 "foo" and s2 "bar"; remove "ooba" (1..5)
    const steps: Array<Step> = [
      {type: 'split', at: {path: s1, offset: 3}, to: s2},
    ]
    expect(
      mapOperation(steps, {
        type: 'remove.text',
        path: s1,
        offset: 1,
        text: 'ooba',
      }),
    ).toEqual([
      {type: 'remove.text', path: s2, offset: 0, text: 'ba'},
      {type: 'remove.text', path: s1, offset: 1, text: 'oo'},
    ])
  })

  test('no steps leave the operation as it is', () => {
    const operation: Operation = {
      type: 'insert.text',
      path: s1,
      offset: 1,
      text: 'x',
    }
    expect(mapOperation([], operation)).toEqual([operation])
  })
  test('removal pieces that end up in one span are removed last first', () => {
    // "foobar" split at 3 into s2, then s1 merged onto the end of s2:
    // "barfoo". The removed "ooba" is now "ba" at 0 and "oo" at 4.
    const steps: Array<Step> = [
      {type: 'split', at: {path: s1, offset: 3}, to: s2},
      {type: 'merge', from: s1, at: {path: s2, offset: 3}},
    ]
    expect(
      mapOperation(steps, {
        type: 'remove.text',
        path: s1,
        offset: 1,
        text: 'ooba',
      }),
    ).toEqual([
      {type: 'remove.text', path: s2, offset: 4, text: 'oo'},
      {type: 'remove.text', path: s2, offset: 0, text: 'ba'},
    ])
  })
})
