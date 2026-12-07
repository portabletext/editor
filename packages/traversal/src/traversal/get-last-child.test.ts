// Keep in sync with `packages/editor/src/traversal/get-last-child.test.ts`.
import {describe, expect, test} from 'vitest'
import {getLastChild} from './get-last-child'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
  tableContainers,
} from './node-traversal-testbed'

describe(getLastChild.name, () => {
  const testbed = createNodeTraversalTestbed()

  test('last descendant from root', () => {
    expect(getLastChild(testbed.snapshot, [])).toEqual({
      node: testbed.table,
      path: [{_key: 'k26'}],
    })
  })

  test('last descendant of text block', () => {
    expect(getLastChild(testbed.snapshot, [{_key: 'k3'}])).toEqual({
      node: testbed.span2,
      path: [{_key: 'k3'}, 'children', {_key: 'k2'}],
    })
  })

  test('last descendant of code block', () => {
    expect(getLastChild(testbed.snapshot, [{_key: 'k11'}])).toEqual({
      node: testbed.codeLine2,
      path: [{_key: 'k11'}, 'code', {_key: 'k10'}],
    })
  })

  test('last descendant of table', () => {
    expect(getLastChild(testbed.snapshot, [{_key: 'k26'}])).toEqual({
      node: testbed.row2,
      path: [{_key: 'k26'}, 'rows', {_key: 'k25'}],
    })
  })

  test('leaf node returns undefined', () => {
    expect(
      getLastChild(testbed.snapshot, [{_key: 'k3'}, 'children', {_key: 'k0'}]),
    ).toBeUndefined()
  })

  test('void block object returns undefined', () => {
    expect(getLastChild(testbed.snapshot, [{_key: 'k4'}])).toBeUndefined()
  })

  test('invalid path returns undefined', () => {
    expect(
      getLastChild(testbed.snapshot, [{_key: 'nonexistent'}]),
    ).toBeUndefined()
  })

  test('last of non-editable container returns undefined', () => {
    const tableOnly = resolveTestbedContainers(
      testbed.context.schema,
      tableContainers,
    )
    expect(
      getLastChild(
        {
          ...testbed.snapshot,
          context: {...testbed.snapshot.context, containers: tableOnly},
        },
        [{_key: 'k11'}],
      ),
    ).toBeUndefined()
  })
})

describe(`${getLastChild.name} at a data path`, () => {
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

  test('an annotation path returns the last child of the text block', () => {
    expect(
      getLastChild(testbed.snapshot, [
        {_key: 'k3'},
        'markDefs',
        {_key: 'mark1'},
      ]),
    ).toEqual({
      node: testbed.span2,
      path: [{_key: 'k3'}, 'children', {_key: 'k2'}],
    })
  })

  test('an annotation path in a cell returns the last child of the text block', () => {
    const blockPath = [...cellPath, 'content', {_key: 'k14'}]

    expect(
      getLastChild(testbed.snapshot, [
        ...blockPath,
        'markDefs',
        {_key: 'mark1'},
      ]),
    ).toEqual({
      node: testbed.stockTicker2,
      path: [...blockPath, 'children', {_key: 'k13'}],
    })
  })

  test('a path into the own data of a registered container returns its last child', () => {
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
      getLastChild(snapshot, [{_key: 'k26'}, 'notes', {_key: 'n0'}]),
    ).toEqual({
      node: testbed.row2,
      path: [{_key: 'k26'}, 'rows', {_key: 'k25'}],
    })
  })

  test('a path into a container that is not registered returns no child', () => {
    expect(
      getLastChild(codeBlockNotRegistered, [
        {_key: 'k11'},
        'code',
        {_key: 'k8'},
      ]),
    ).toEqual(undefined)
  })

  test('a path into a cell that is not registered returns no child', () => {
    expect(
      getLastChild(cellNotRegistered, [...cellPath, 'content', {_key: 'k14'}]),
    ).toEqual(undefined)
  })
})
