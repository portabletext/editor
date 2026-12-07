// Keep in sync with `packages/editor/src/traversal/get-first-child.test.ts`.
import {describe, expect, test} from 'vitest'
import {getFirstChild} from './get-first-child'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
  tableContainers,
} from './node-traversal-testbed'

describe(getFirstChild.name, () => {
  const testbed = createNodeTraversalTestbed()

  test('first descendant from root', () => {
    expect(getFirstChild(testbed.snapshot, [])).toEqual({
      node: testbed.textBlock1,
      path: [{_key: 'k3'}],
    })
  })

  test('first descendant of text block', () => {
    expect(getFirstChild(testbed.snapshot, [{_key: 'k3'}])).toEqual({
      node: testbed.span1,
      path: [{_key: 'k3'}, 'children', {_key: 'k0'}],
    })
  })

  test('first descendant of code block', () => {
    expect(getFirstChild(testbed.snapshot, [{_key: 'k11'}])).toEqual({
      node: testbed.codeLine1,
      path: [{_key: 'k11'}, 'code', {_key: 'k8'}],
    })
  })

  test('first descendant of table', () => {
    expect(getFirstChild(testbed.snapshot, [{_key: 'k26'}])).toEqual({
      node: testbed.row1,
      path: [{_key: 'k26'}, 'rows', {_key: 'k21'}],
    })
  })

  test('leaf node returns undefined', () => {
    expect(
      getFirstChild(testbed.snapshot, [{_key: 'k3'}, 'children', {_key: 'k0'}]),
    ).toBeUndefined()
  })

  test('void block object returns undefined', () => {
    expect(getFirstChild(testbed.snapshot, [{_key: 'k4'}])).toBeUndefined()
  })

  test('invalid path returns undefined', () => {
    expect(
      getFirstChild(testbed.snapshot, [{_key: 'nonexistent'}]),
    ).toBeUndefined()
  })

  test('first of non-editable container returns undefined', () => {
    const tableOnly = resolveTestbedContainers(
      testbed.context.schema,
      tableContainers,
    )
    expect(
      getFirstChild(
        {
          ...testbed.snapshot,
          context: {...testbed.snapshot.context, containers: tableOnly},
        },
        [{_key: 'k11'}],
      ),
    ).toBeUndefined()
  })
})

describe(`${getFirstChild.name} at a data path`, () => {
  const testbed = createNodeTraversalTestbed()
  const codeBlockNotRegistered = {
    ...testbed.snapshot,
    context: {
      ...testbed.snapshot.context,
      containers: resolveTestbedContainers(
        testbed.context.schema,
        tableContainers,
      ),
    },
  }
  const cellNotRegistered = {
    ...testbed.snapshot,
    context: {
      ...testbed.snapshot.context,
      containers: resolveTestbedContainers(
        testbed.context.schema,
        tableContainers.slice(0, 2),
      ),
    },
  }
  const cellPath = [
    {_key: 'k26'},
    'rows',
    {_key: 'k21'},
    'cells',
    {_key: 'k17'},
  ]

  test('an annotation path returns the first child of the text block', () => {
    expect(
      getFirstChild(testbed.snapshot, [
        {_key: 'k3'},
        'markDefs',
        {_key: 'mark1'},
      ]),
    ).toEqual({
      node: testbed.span1,
      path: [{_key: 'k3'}, 'children', {_key: 'k0'}],
    })
  })

  test('an annotation path in a cell returns the first child of the text block', () => {
    const blockPath = [...cellPath, 'content', {_key: 'k14'}]

    expect(
      getFirstChild(testbed.snapshot, [
        ...blockPath,
        'markDefs',
        {_key: 'mark1'},
      ]),
    ).toEqual({
      node: testbed.cellSpan1,
      path: [...blockPath, 'children', {_key: 'k12'}],
    })
  })

  test('a path into the own data of a registered container returns its first child', () => {
    const snapshot = {
      ...testbed.snapshot,
      context: {
        ...testbed.snapshot.context,
        value: [
          ...testbed.snapshot.context.value.slice(0, 4),
          {...testbed.table, notes: [{_type: 'note', _key: 'n0'}]},
        ],
      },
    }

    expect(
      getFirstChild(snapshot, [{_key: 'k26'}, 'notes', {_key: 'n0'}]),
    ).toEqual({
      node: testbed.row1,
      path: [{_key: 'k26'}, 'rows', {_key: 'k21'}],
    })
  })

  test('a path into a container that is not registered returns no child', () => {
    expect(
      getFirstChild(codeBlockNotRegistered, [
        {_key: 'k11'},
        'code',
        {_key: 'k8'},
      ]),
    ).toEqual(undefined)
  })

  test('a path into a cell that is not registered returns no child', () => {
    expect(
      getFirstChild(cellNotRegistered, [...cellPath, 'content', {_key: 'k14'}]),
    ).toEqual(undefined)
  })
})
