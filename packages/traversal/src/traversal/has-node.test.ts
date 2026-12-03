// Keep in sync with `packages/editor/src/traversal/has-node.test.ts`.
import {describe, expect, test} from 'vitest'
import {hasNode} from './has-node'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
  tableContainers,
} from './node-traversal-testbed'

describe(hasNode.name, () => {
  const testbed = createNodeTraversalTestbed()

  test('root level', () => {
    expect(hasNode(testbed.snapshot, [{_key: 'k3'}])).toBe(true)
  })

  test('deep path', () => {
    expect(
      hasNode(testbed.snapshot, [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
        'children',
        {_key: 'k12'},
      ]),
    ).toBe(true)
  })

  test('annotation path', () => {
    expect(
      hasNode(testbed.snapshot, [{_key: 'k3'}, 'markDefs', {_key: 'mark1'}]),
    ).toBe(true)
  })

  test('a span inside a container that is not registered', () => {
    const tableOnly = resolveTestbedContainers(
      testbed.context.schema,
      tableContainers,
    )
    expect(
      hasNode(
        {
          ...testbed.snapshot,
          context: {...testbed.snapshot.context, containers: tableOnly},
        },
        [{_key: 'k11'}, 'code', {_key: 'k10'}, 'children', {_key: 'k9'}],
      ),
    ).toBe(true)
  })

  test('an annotation on a text block inside registered containers', () => {
    expect(
      hasNode(testbed.snapshot, [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
        'markDefs',
        {_key: 'mark1'},
      ]),
    ).toBe(true)
  })

  test('a range after the structural child field', () => {
    expect(
      hasNode(testbed.snapshot, [{_key: 'k3'}, 'children', [0, 1], 0]),
    ).toBe(false)
  })

  test('out of bounds', () => {
    expect(hasNode(testbed.snapshot, [{_key: 'nonexistent'}])).toBe(false)
  })

  test('empty path', () => {
    expect(hasNode(testbed.snapshot, [])).toBe(false)
  })
})
