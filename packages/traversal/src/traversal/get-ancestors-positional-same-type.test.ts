// Keep in sync with `packages/editor/src/traversal/get-ancestors-positional-same-type.test.ts`.
import {compileSchema, defineSchema} from '@portabletext/schema'
import {describe, expect, test} from 'vitest'
import {buildBlockIndexMap} from '../../test-utils/build-block-index-map'
import {defineContainer} from '../../test-utils/define-container'
import type {Node} from '../engine/interfaces/node'
import {compileContainers} from '../schema/compile-containers'
import {getAncestors} from './get-ancestors'
import type {TraversalSnapshot} from './traversal-snapshot'

describe('getAncestors with same _type under different parents', () => {
  const schema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'table',
          fields: [
            {
              name: 'rows',
              type: 'array',
              of: [
                {
                  type: 'object',
                  name: 'cell',
                  fields: [
                    {name: 'content', type: 'array', of: [{type: 'block'}]},
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'diagram',
          fields: [
            {
              name: 'shapes',
              type: 'array',
              of: [
                {
                  type: 'object',
                  name: 'cell',
                  fields: [
                    {name: 'markers', type: 'array', of: [{type: 'block'}]},
                  ],
                },
              ],
            },
          ],
        },
      ],
    }),
  )

  const containers = compileContainers(schema, [
    defineContainer({
      type: 'table',
      arrayField: 'rows',
      of: [
        defineContainer({
          type: 'cell',
          arrayField: 'content',
        }),
      ],
    }),
    defineContainer({
      type: 'diagram',
      arrayField: 'shapes',
      of: [
        defineContainer({
          type: 'cell',
          arrayField: 'markers',
        }),
      ],
    }),
  ])

  const tableSpan = {_key: 'ts', _type: 'span', text: 'in table'}
  const tableTextBlock = {
    _key: 'tc-tb',
    _type: 'block',
    children: [tableSpan],
  }
  const tableCell = {_key: 'tc', _type: 'cell', content: [tableTextBlock]}
  const tableNode = {_key: 't1', _type: 'table', rows: [tableCell]}

  const diagramSpan = {_key: 'ds', _type: 'span', text: 'in diagram'}
  const diagramTextBlock = {
    _key: 'dc-tb',
    _type: 'block',
    children: [diagramSpan],
  }
  const diagramCell = {
    _key: 'dc',
    _type: 'cell',
    markers: [diagramTextBlock],
  }
  const diagramNode = {_key: 'd1', _type: 'diagram', shapes: [diagramCell]}

  const value: Array<Node> = [tableNode as Node, diagramNode as Node]
  const blockIndexMap = buildBlockIndexMap(schema, containers, value)

  const snapshot: TraversalSnapshot = {
    context: {schema, containers, value},
    indexMap: blockIndexMap,
  }

  test('span path inside table.cell.content resolves all three ancestors', () => {
    const ancestors = getAncestors(snapshot, [
      {_key: 't1'},
      'rows',
      {_key: 'tc'},
      'content',
      {_key: 'tc-tb'},
      'children',
      {_key: 'ts'},
    ])
    expect(ancestors.map((a) => a.node)).toEqual([
      tableTextBlock,
      tableCell,
      tableNode,
    ])
  })

  test('span path inside diagram.cell.markers resolves all three ancestors', () => {
    const ancestors = getAncestors(snapshot, [
      {_key: 'd1'},
      'shapes',
      {_key: 'dc'},
      'markers',
      {_key: 'dc-tb'},
      'children',
      {_key: 'ds'},
    ])
    expect(ancestors.map((a) => a.node)).toEqual([
      diagramTextBlock,
      diagramCell,
      diagramNode,
    ])
  })
})
