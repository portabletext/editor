import {
  compileSchema,
  defineSchema,
  type PortableTextBlock,
} from '@portabletext/schema'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {defineContainer} from '../renderers/renderer.types'
import {resolveContainers} from '../schema/resolve-containers'
import type {EditorSelection} from '../types/editor'
import {getSelectedChildren} from './selector.get-selected-children'

const foo: PortableTextBlock = {
  _type: 'block',
  _key: 'b1',
  children: [{_type: 'span', _key: 's1', text: 'foo'}],
}
const ab: PortableTextBlock = {
  _type: 'block',
  _key: 'b2',
  children: [{_type: 'span', _key: 's1', text: 'ab'}],
}

describe(getSelectedChildren.name, () => {
  function snapshot(
    value: Array<PortableTextBlock>,
    selection: EditorSelection,
  ) {
    return createTestSnapshot({context: {value, selection}})
  }

  test('selection from the end of a span into a span with the same key in the next block', () => {
    expect(
      getSelectedChildren()(
        snapshot([foo, ab], {
          anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3},
          focus: {path: [{_key: 'b2'}, 'children', {_key: 's1'}], offset: 1},
        }),
      ),
    ).toEqual([
      {
        node: {_type: 'span', _key: 's1', text: 'ab'},
        path: [{_key: 'b2'}, 'children', {_key: 's1'}],
      },
    ])
  })

  test('selection from a span to the start of a span with the same key in the next block', () => {
    expect(
      getSelectedChildren()(
        snapshot([foo, ab], {
          anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
          focus: {path: [{_key: 'b2'}, 'children', {_key: 's1'}], offset: 0},
        }),
      ),
    ).toEqual([
      {
        node: {_type: 'span', _key: 's1', text: 'foo'},
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      },
    ])
  })

  test('selection with index block paths ending at the start of the next span', () => {
    expect(
      getSelectedChildren()(
        snapshot([foo, ab], {
          anchor: {path: [0, 'children', {_key: 's1'}], offset: 1},
          focus: {path: [1, 'children', {_key: 's1'}], offset: 0},
        }),
      ),
    ).toEqual([
      {
        node: {_type: 'span', _key: 's1', text: 'foo'},
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      },
    ])
  })

  test('selection between containers whose lines and spans share keys', () => {
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'lines', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
    )
    const containers = resolveContainers(schema, [
      defineContainer({
        type: 'callout',
        arrayField: 'lines',
        render: ({children}) => children,
      }),
    ])

    expect(
      getSelectedChildren()(
        createTestSnapshot({
          context: {
            schema,
            containers,
            value: [
              {
                _type: 'callout',
                _key: 'c1',
                lines: [
                  {
                    _type: 'block',
                    _key: 'l1',
                    children: [{_type: 'span', _key: 's1', text: 'foo'}],
                  },
                ],
              },
              {
                _type: 'callout',
                _key: 'c2',
                lines: [
                  {
                    _type: 'block',
                    _key: 'l1',
                    children: [{_type: 'span', _key: 's1', text: 'bar'}],
                  },
                ],
              },
            ],
            selection: {
              anchor: {
                path: [
                  {_key: 'c1'},
                  'lines',
                  {_key: 'l1'},
                  'children',
                  {_key: 's1'},
                ],
                offset: 3,
              },
              focus: {
                path: [
                  {_key: 'c2'},
                  'lines',
                  {_key: 'l1'},
                  'children',
                  {_key: 's1'},
                ],
                offset: 1,
              },
            },
          },
        }),
      ),
    ).toEqual([
      {
        node: {_type: 'span', _key: 's1', text: 'bar'},
        path: [{_key: 'c2'}, 'lines', {_key: 'l1'}, 'children', {_key: 's1'}],
      },
    ])
  })
})
