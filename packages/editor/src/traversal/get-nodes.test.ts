import {
  compileSchema,
  defineSchema,
  isSpan,
  isTextBlock,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {defineContainer} from '../renderers/renderer.types'
import {resolveContainers} from '../schema/resolve-containers'
import {getNodeDescendants, getNodes} from './get-nodes'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
  tableContainers,
} from './node-traversal-testbed'

const annotationSchema = compileSchema(
  defineSchema({
    annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
  }),
)

describe(getNodes.name, () => {
  const testbed = createNodeTraversalTestbed()

  test('all nodes from root', () => {
    const nodes = [...getNodes(testbed.snapshot)]
    const nodeValues = nodes.map((entry) => entry.node)

    expect(nodeValues).toEqual([
      testbed.textBlock1,
      testbed.span1,
      testbed.stockTicker1,
      testbed.span2,
      testbed.image,
      testbed.textBlock2,
      testbed.span3,
      testbed.codeBlock,
      testbed.codeLine1,
      testbed.codeSpan1,
      testbed.codeLine2,
      testbed.codeSpan2,
      testbed.table,
      testbed.row1,
      testbed.cell1,
      testbed.cellBlock1,
      testbed.cellSpan1,
      testbed.stockTicker2,
      testbed.cellBlock2,
      testbed.cellSpan2,
      testbed.cell2,
      testbed.cellBlock3,
      testbed.cellSpan3,
      testbed.row2,
      testbed.cell3,
      testbed.emptyBlock,
      testbed.emptySpan,
    ])
  })

  test('paths are correct', () => {
    const nodes = [...getNodes(testbed.snapshot)]
    const paths = nodes.map((entry) => entry.path)

    expect(paths).toEqual([
      [{_key: 'k3'}],
      [{_key: 'k3'}, 'children', {_key: 'k0'}],
      [{_key: 'k3'}, 'children', {_key: 'k1'}],
      [{_key: 'k3'}, 'children', {_key: 'k2'}],
      [{_key: 'k4'}],
      [{_key: 'k6'}],
      [{_key: 'k6'}, 'children', {_key: 'k5'}],
      [{_key: 'k11'}],
      [{_key: 'k11'}, 'code', {_key: 'k8'}],
      [{_key: 'k11'}, 'code', {_key: 'k8'}, 'children', {_key: 'k7'}],
      [{_key: 'k11'}, 'code', {_key: 'k10'}],
      [{_key: 'k11'}, 'code', {_key: 'k10'}, 'children', {_key: 'k9'}],
      [{_key: 'k26'}],
      [{_key: 'k26'}, 'rows', {_key: 'k21'}],
      [{_key: 'k26'}, 'rows', {_key: 'k21'}, 'cells', {_key: 'k17'}],
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
      ],
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
        'children',
        {_key: 'k12'},
      ],
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
        'children',
        {_key: 'k13'},
      ],
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k16'},
      ],
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k16'},
        'children',
        {_key: 'k15'},
      ],
      [{_key: 'k26'}, 'rows', {_key: 'k21'}, 'cells', {_key: 'k20'}],
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k20'},
        'content',
        {_key: 'k19'},
      ],
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k20'},
        'content',
        {_key: 'k19'},
        'children',
        {_key: 'k18'},
      ],
      [{_key: 'k26'}, 'rows', {_key: 'k25'}],
      [{_key: 'k26'}, 'rows', {_key: 'k25'}, 'cells', {_key: 'k24'}],
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k25'},
        'cells',
        {_key: 'k24'},
        'content',
        {_key: 'k23'},
      ],
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k25'},
        'cells',
        {_key: 'k24'},
        'content',
        {_key: 'k23'},
        'children',
        {_key: 'k22'},
      ],
    ])
  })

  test('from a subtree', () => {
    const nodes = [...getNodes(testbed.snapshot, {at: [{_key: 'k11'}]})]
    const nodeValues = nodes.map((entry) => entry.node)

    expect(nodeValues).toEqual([
      testbed.codeLine1,
      testbed.codeSpan1,
      testbed.codeLine2,
      testbed.codeSpan2,
    ])
  })

  test('from a leaf returns empty', () => {
    const nodes = [
      ...getNodes(testbed.snapshot, {
        at: [{_key: 'k3'}, 'children', {_key: 'k0'}],
      }),
    ]

    expect(nodes).toEqual([])
  })

  test('backward order', () => {
    const nodes = [
      ...getNodes(testbed.snapshot, {
        at: [{_key: 'k11'}],
        direction: 'backward',
      }),
    ]
    const nodeValues = nodes.map((entry) => entry.node)

    expect(nodeValues).toEqual([
      testbed.codeLine2,
      testbed.codeSpan2,
      testbed.codeLine1,
      testbed.codeSpan1,
    ])
  })

  test('skips non-editable container internals', () => {
    const tableOnly = resolveTestbedContainers(
      testbed.context.schema,
      tableContainers,
    )
    const nodes = [
      ...getNodes({
        ...testbed.snapshot,
        context: {...testbed.snapshot.context, containers: tableOnly},
      }),
    ]
    const nodeValues = nodes.map((entry) => entry.node)

    // code-block itself appears (it's a root child) but its children don't
    expect(nodeValues).toContain(testbed.codeBlock)
    expect(nodeValues).not.toContain(testbed.codeLine1)
    expect(nodeValues).not.toContain(testbed.codeSpan1)

    // table internals still traversed
    expect(nodeValues).toContain(testbed.table)
    expect(nodeValues).toContain(testbed.row1)
    expect(nodeValues).toContain(testbed.cell1)
    expect(nodeValues).toContain(testbed.cellBlock1)
  })

  describe('match predicate', () => {
    test('filters by isSpan', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          match: (node) => isSpan({schema: testbed.schema}, node),
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.span1,
        testbed.span2,
        testbed.span3,
        testbed.codeSpan1,
        testbed.codeSpan2,
        testbed.cellSpan1,
        testbed.cellSpan2,
        testbed.cellSpan3,
        testbed.emptySpan,
      ])
    })

    test('filters by isTextBlock', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          match: (node) => isTextBlock({schema: testbed.schema}, node),
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.textBlock1,
        testbed.textBlock2,
        testbed.codeLine1,
        testbed.codeLine2,
        testbed.cellBlock1,
        testbed.cellBlock2,
        testbed.cellBlock3,
        testbed.emptyBlock,
      ])
    })

    test('filters with custom predicate on subtree', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          at: [{_key: 'k26'}],
          match: (node) => isSpan({schema: testbed.schema}, node),
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.cellSpan1,
        testbed.cellSpan2,
        testbed.cellSpan3,
        testbed.emptySpan,
      ])
    })

    test('match with backward direction', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          at: [{_key: 'k3'}],
          match: (node) => isSpan({schema: testbed.schema}, node),
          direction: 'backward',
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([testbed.span2, testbed.span1])
    })
  })

  describe('from/to range', () => {
    test('range within flat blocks', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k3'}, 'children', {_key: 'k0'}],
          to: [{_key: 'k4'}],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.textBlock1,
        testbed.span1,
        testbed.stockTicker1,
        testbed.span2,
        testbed.image,
      ])
    })

    test('range within a single block', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k3'}, 'children', {_key: 'k1'}],
          to: [{_key: 'k3'}, 'children', {_key: 'k2'}],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.textBlock1,
        testbed.stockTicker1,
        testbed.span2,
      ])
    })

    test('range spanning into container', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k6'}],
          to: [{_key: 'k11'}, 'code', {_key: 'k8'}],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.textBlock2,
        testbed.span3,
        testbed.codeBlock,
        testbed.codeLine1,
      ])
    })

    test('range within container', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [
            {_key: 'k26'},
            'rows',
            {_key: 'k21'},
            'cells',
            {_key: 'k17'},
            'content',
            {_key: 'k14'},
          ],
          to: [
            {_key: 'k26'},
            'rows',
            {_key: 'k21'},
            'cells',
            {_key: 'k17'},
            'content',
            {_key: 'k16'},
          ],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.table,
        testbed.row1,
        testbed.cell1,
        testbed.cellBlock1,
        testbed.cellSpan1,
        testbed.stockTicker2,
        testbed.cellBlock2,
      ])
    })

    test('range spanning across cells', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [
            {_key: 'k26'},
            'rows',
            {_key: 'k21'},
            'cells',
            {_key: 'k17'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k15'},
          ],
          to: [
            {_key: 'k26'},
            'rows',
            {_key: 'k21'},
            'cells',
            {_key: 'k20'},
            'content',
            {_key: 'k19'},
            'children',
            {_key: 'k18'},
          ],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.table,
        testbed.row1,
        testbed.cell1,
        testbed.cellBlock2,
        testbed.cellSpan2,
        testbed.cell2,
        testbed.cellBlock3,
        testbed.cellSpan3,
      ])
    })

    test('range spanning across rows', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [
            {_key: 'k26'},
            'rows',
            {_key: 'k21'},
            'cells',
            {_key: 'k20'},
            'content',
            {_key: 'k19'},
          ],
          to: [
            {_key: 'k26'},
            'rows',
            {_key: 'k25'},
            'cells',
            {_key: 'k24'},
            'content',
            {_key: 'k23'},
            'children',
            {_key: 'k22'},
          ],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.table,
        testbed.row1,
        testbed.cell2,
        testbed.cellBlock3,
        testbed.cellSpan3,
        testbed.row2,
        testbed.cell3,
        testbed.emptyBlock,
        testbed.emptySpan,
      ])
    })

    test('from at document start', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k3'}],
          to: [{_key: 'k3'}, 'children', {_key: 'k1'}],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.textBlock1,
        testbed.span1,
        testbed.stockTicker1,
      ])
    })

    test('from the empty path starts at the beginning of the document', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [],
          to: [{_key: 'k3'}, 'children', {_key: 'k1'}],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.textBlock1,
        testbed.span1,
        testbed.stockTicker1,
      ])
    })

    test('to at document end', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k26'}, 'rows', {_key: 'k25'}],
          to: [
            {_key: 'k26'},
            'rows',
            {_key: 'k25'},
            'cells',
            {_key: 'k24'},
            'content',
            {_key: 'k23'},
            'children',
            {_key: 'k22'},
          ],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.table,
        testbed.row2,
        testbed.cell3,
        testbed.emptyBlock,
        testbed.emptySpan,
      ])
    })

    test('from equals to (single node)', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k4'}],
          to: [{_key: 'k4'}],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([testbed.image])
    })

    test('from equals to (single leaf node)', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k3'}, 'children', {_key: 'k0'}],
          to: [{_key: 'k3'}, 'children', {_key: 'k0'}],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([testbed.textBlock1, testbed.span1])
    })

    test('from only (no to)', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k26'}, 'rows', {_key: 'k25'}],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.table,
        testbed.row2,
        testbed.cell3,
        testbed.emptyBlock,
        testbed.emptySpan,
      ])
    })

    test('to only (no from)', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          to: [{_key: 'k4'}],
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.textBlock1,
        testbed.span1,
        testbed.stockTicker1,
        testbed.span2,
        testbed.image,
      ])
    })
  })

  describe('from/to by index', () => {
    test('a negative `from` counts once from the end', () => {
      expect([
        ...getNodes(testbed.snapshot, {
          from: [-3, 'children', -1],
          to: [-3, 'children', -1],
        }),
      ]).toEqual([
        {node: testbed.textBlock2, path: [{_key: 'k6'}]},
        {node: testbed.span3, path: [{_key: 'k6'}, 'children', {_key: 'k5'}]},
      ])
    })

    test('a negative `to` counts once from the end', () => {
      expect([
        ...getNodes(testbed.snapshot, {
          from: [-4],
          to: [-4],
        }),
      ]).toEqual([{node: testbed.image, path: [{_key: 'k4'}]}])
    })

    test('a negative index past the start names nothing, so the range yields nothing', () => {
      expect([...getNodes(testbed.snapshot, {from: [-6]})]).toEqual([])
      expect([...getNodes(testbed.snapshot, {to: [-6]})]).toEqual([])
    })

    test('an index past the end names nothing, so the range yields nothing', () => {
      expect([...getNodes(testbed.snapshot, {from: [5]})]).toEqual([])
      expect([...getNodes(testbed.snapshot, {to: [5]})]).toEqual([])
    })

    test('a missing keyed bound names nothing, so the range yields nothing', () => {
      expect([
        ...getNodes(testbed.snapshot, {from: [{_key: 'missing'}]}),
      ]).toEqual([])
      expect([
        ...getNodes(testbed.snapshot, {to: [{_key: 'missing'}]}),
      ]).toEqual([])
    })
  })

  describe('from/to at an annotation', () => {
    test('an annotation `from` starts the range at the block that owns it', () => {
      const keyGenerator = createTestKeyGenerator()
      const spanFoo = {_type: 'span', _key: keyGenerator(), text: 'foo'}
      const spanBar = {_type: 'span', _key: keyGenerator(), text: 'bar'}
      const block = {
        _type: 'block',
        _key: keyGenerator(),
        children: [spanFoo, spanBar],
        markDefs: [{_type: 'link', _key: spanBar._key, href: 'https://a'}],
      }
      const spanBaz = {_type: 'span', _key: keyGenerator(), text: 'baz'}
      const after = {_type: 'block', _key: keyGenerator(), children: [spanBaz]}
      const snapshot = createTestSnapshot({
        context: {schema: annotationSchema, value: [block, after]},
      })

      expect([
        ...getNodes(snapshot, {
          from: [{_key: 'k2'}, 'markDefs', {_key: 'k1'}],
          to: [{_key: 'k4'}],
        }),
      ]).toEqual([
        {node: block, path: [{_key: 'k2'}]},
        {node: spanFoo, path: [{_key: 'k2'}, 'children', {_key: 'k0'}]},
        {node: spanBar, path: [{_key: 'k2'}, 'children', {_key: 'k1'}]},
        {node: after, path: [{_key: 'k4'}]},
      ])
    })

    test('an annotation `to` ends the range at the block that owns it', () => {
      const keyGenerator = createTestKeyGenerator()
      const spanBaz = {_type: 'span', _key: keyGenerator(), text: 'baz'}
      const before = {
        _type: 'block',
        _key: keyGenerator(),
        children: [spanBaz],
      }
      const spanFoo = {_type: 'span', _key: keyGenerator(), text: 'foo'}
      const spanBar = {_type: 'span', _key: keyGenerator(), text: 'bar'}
      const block = {
        _type: 'block',
        _key: keyGenerator(),
        children: [spanFoo, spanBar],
        markDefs: [{_type: 'link', _key: spanBar._key, href: 'https://a'}],
      }
      const snapshot = createTestSnapshot({
        context: {schema: annotationSchema, value: [before, block]},
      })

      expect([
        ...getNodes(snapshot, {
          from: [{_key: 'k1'}],
          to: [{_key: 'k4'}, 'markDefs', {_key: 'k3'}],
        }),
      ]).toEqual([
        {node: before, path: [{_key: 'k1'}]},
        {node: spanBaz, path: [{_key: 'k1'}, 'children', {_key: 'k0'}]},
        {node: block, path: [{_key: 'k4'}]},
      ])
    })
  })

  describe('from/to with match', () => {
    test('range with span filter', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k3'}],
          to: [{_key: 'k11'}],
          match: (node) => isSpan({schema: testbed.schema}, node),
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([testbed.span1, testbed.span2, testbed.span3])
    })

    test('range with text block filter', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k11'}],
          match: (node) => isTextBlock({schema: testbed.schema}, node),
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.codeLine1,
        testbed.codeLine2,
        testbed.cellBlock1,
        testbed.cellBlock2,
        testbed.cellBlock3,
        testbed.emptyBlock,
      ])
    })

    test('range within container with match', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k26'}],
          to: [
            {_key: 'k26'},
            'rows',
            {_key: 'k25'},
            'cells',
            {_key: 'k24'},
            'content',
            {_key: 'k23'},
            'children',
            {_key: 'k22'},
          ],
          match: (node) => isSpan({schema: testbed.schema}, node),
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.cellSpan1,
        testbed.cellSpan2,
        testbed.cellSpan3,
        testbed.emptySpan,
      ])
    })
  })

  describe('backward with from/to', () => {
    test('backward range within flat blocks', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k3'}, 'children', {_key: 'k0'}],
          to: [{_key: 'k4'}],
          direction: 'backward',
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.image,
        testbed.textBlock1,
        testbed.span2,
        testbed.stockTicker1,
        testbed.span1,
      ])
    })

    test('backward range within a single block', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k3'}, 'children', {_key: 'k1'}],
          to: [{_key: 'k3'}, 'children', {_key: 'k2'}],
          direction: 'backward',
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.textBlock1,
        testbed.span2,
        testbed.stockTicker1,
      ])
    })

    test('backward range spanning container', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k6'}],
          to: [{_key: 'k11'}, 'code', {_key: 'k8'}],
          direction: 'backward',
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.codeBlock,
        testbed.codeLine1,
        testbed.textBlock2,
        testbed.span3,
      ])
    })

    test('backward from equals to (single node)', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k4'}],
          to: [{_key: 'k4'}],
          direction: 'backward',
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([testbed.image])
    })

    test('backward with match', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [{_key: 'k3'}, 'children', {_key: 'k0'}],
          to: [{_key: 'k11'}, 'code', {_key: 'k10'}, 'children', {_key: 'k9'}],
          direction: 'backward',
          match: (node) => isSpan({schema: testbed.schema}, node),
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.codeSpan2,
        testbed.codeSpan1,
        testbed.span3,
        testbed.span2,
        testbed.span1,
      ])
    })

    test('backward range within container', () => {
      const nodes = [
        ...getNodes(testbed.snapshot, {
          from: [
            {_key: 'k26'},
            'rows',
            {_key: 'k21'},
            'cells',
            {_key: 'k17'},
            'content',
            {_key: 'k14'},
          ],
          to: [
            {_key: 'k26'},
            'rows',
            {_key: 'k21'},
            'cells',
            {_key: 'k17'},
            'content',
            {_key: 'k16'},
          ],
          direction: 'backward',
        }),
      ]
      const nodeValues = nodes.map((entry) => entry.node)

      expect(nodeValues).toEqual([
        testbed.table,
        testbed.row1,
        testbed.cell1,
        testbed.cellBlock2,
        testbed.cellBlock1,
        testbed.stockTicker2,
        testbed.cellSpan1,
      ])
    })
  })

  describe('from/to range when `blockIndexMap` has no entries', () => {
    test('a root block after the range yields nothing', () => {
      const snapshot = {
        context: testbed.snapshot.context,
        blockIndexMap: new Map<string, number>(),
      }

      const nodes = [
        ...getNodes(snapshot, {
          at: [{_key: 'k6'}],
          from: [{_key: 'k3'}, 'children', {_key: 'k0'}],
          to: [{_key: 'k4'}],
        }),
      ]

      expect(nodes).toEqual([])
    })

    test('a table cell after the range yields nothing', () => {
      const snapshot = {
        context: testbed.snapshot.context,
        blockIndexMap: new Map<string, number>(),
      }

      const nodes = [
        ...getNodes(snapshot, {
          at: [{_key: 'k26'}, 'rows', {_key: 'k21'}, 'cells', {_key: 'k20'}],
          from: [
            {_key: 'k26'},
            'rows',
            {_key: 'k21'},
            'cells',
            {_key: 'k17'},
            'content',
            {_key: 'k14'},
          ],
          to: [
            {_key: 'k26'},
            'rows',
            {_key: 'k21'},
            'cells',
            {_key: 'k17'},
            'content',
            {_key: 'k16'},
          ],
        }),
      ]

      expect(nodes).toEqual([])
    })
  })

  describe('from/to range when `blockIndexMap` predates an insert', () => {
    test('blocks inserted before the `to` block are in range', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const barBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const bazBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'baz', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const snapshotBeforeInsert = createTestSnapshot({
        context: {value: [fooBlock]},
      })
      const snapshotAfterInsert = createTestSnapshot({
        context: {value: [barBlock, bazBlock, fooBlock]},
      })
      const snapshot = {
        context: snapshotAfterInsert.context,
        blockIndexMap: snapshotBeforeInsert.blockIndexMap,
      }

      const nodes = [
        ...getNodes(snapshot, {
          from: [{_key: 'k2'}],
          to: [{_key: 'k0'}],
        }),
      ]

      expect(nodes).toEqual([
        {node: barBlock, path: [{_key: 'k2'}]},
        {
          node: barBlock.children[0],
          path: [{_key: 'k2'}, 'children', {_key: 'k3'}],
        },
        {node: bazBlock, path: [{_key: 'k4'}]},
        {
          node: bazBlock.children[0],
          path: [{_key: 'k4'}, 'children', {_key: 'k5'}],
        },
        {node: fooBlock, path: [{_key: 'k0'}]},
      ])
    })

    test('blocks inserted before the `to` block in a callout are in range', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const barBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const bazBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'baz', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const calloutKey = keyGenerator()
      const snapshotBeforeInsert = createTestSnapshot({
        context: {
          schema: depthsSchema,
          containers: depthsContainers,
          value: [{_type: 'callout', _key: calloutKey, content: [fooBlock]}],
        },
      })
      const callout = {
        _type: 'callout',
        _key: calloutKey,
        content: [barBlock, bazBlock, fooBlock],
      }
      const snapshotAfterInsert = createTestSnapshot({
        context: {
          schema: depthsSchema,
          containers: depthsContainers,
          value: [callout],
        },
      })
      const snapshot = {
        context: snapshotAfterInsert.context,
        blockIndexMap: snapshotBeforeInsert.blockIndexMap,
      }

      const nodes = [
        ...getNodes(snapshot, {
          from: [{_key: 'k6'}, 'content', {_key: 'k2'}],
          to: [{_key: 'k6'}, 'content', {_key: 'k0'}],
        }),
      ]

      expect(nodes).toEqual([
        {node: callout, path: [{_key: 'k6'}]},
        {node: barBlock, path: [{_key: 'k6'}, 'content', {_key: 'k2'}]},
        {
          node: barBlock.children[0],
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k2'},
            'children',
            {_key: 'k3'},
          ],
        },
        {node: bazBlock, path: [{_key: 'k6'}, 'content', {_key: 'k4'}]},
        {
          node: bazBlock.children[0],
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k4'},
            'children',
            {_key: 'k5'},
          ],
        },
        {node: fooBlock, path: [{_key: 'k6'}, 'content', {_key: 'k0'}]},
      ])
    })
  })

  describe(getNodeDescendants.name, () => {
    test('container with value field includes field name in paths', () => {
      const accordionSpan = {_key: 's1', _type: 'span', text: 'details'}
      const accordionBlock = {
        _key: 'b1',
        _type: 'block',
        children: [accordionSpan],
      }
      const accordion = {
        _key: 'a1',
        _type: 'accordion',
        value: [accordionBlock],
      }

      const schema = compileSchema(
        defineSchema({
          blockObjects: [
            {
              name: 'accordion',
              fields: [
                {
                  name: 'value',
                  type: 'array',
                  of: [{type: 'block'}],
                },
              ],
            },
          ],
        }),
      )

      const descendants = [
        ...getNodeDescendants(
          {
            schema,
            containers: resolveContainers(schema, [
              defineContainer({
                type: 'accordion',
                arrayField: 'value',
              }),
            ]),
          },
          accordion,
        ),
      ]

      expect(descendants).toEqual([
        {
          node: accordionBlock,
          path: ['value', {_key: 'b1'}],
        },
        {
          node: accordionSpan,
          path: ['value', {_key: 'b1'}, 'children', {_key: 's1'}],
        },
      ])
    })
  })
})

const depthsSchema = compileSchema(textBlockDepthsSchemaDefinition)
const depthsContainers = resolveTestbedContainers(
  depthsSchema,
  textBlockDepthsContainers,
)

describe(`${getNodes.name} with a compact path to a text block at the root`, () => {
  test('a compact span path (indexed) as `from` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    })

    expect(
      Array.from(
        getNodes(snapshot, {
          from: [0, 0],
          to: [{_key: 'b0'}, 'children', {_key: 's0'}],
        }),
      ),
    ).toEqual([])
  })

  test('a compact span path (indexed) as `to` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    })

    expect(
      Array.from(
        getNodes(snapshot, {
          from: [{_key: 'b0'}, 'children', {_key: 's0'}],
          to: [0, 0],
        }),
      ),
    ).toEqual([])
  })
})

describe(`${getNodes.name} with a compact path to a text block inside a callout`, () => {
  test('a compact span path (indexed) as `from` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: 'c0',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    })

    expect(
      Array.from(
        getNodes(snapshot, {
          from: [0, 'content', 0, 0],
          to: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        }),
      ),
    ).toEqual([])
  })

  test('a compact span path (indexed) as `to` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: 'c0',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    })

    expect(
      Array.from(
        getNodes(snapshot, {
          from: [
            {_key: 'c0'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
          to: [0, 'content', 0, 0],
        }),
      ),
    ).toEqual([])
  })

  test('a compact block path (indexed) as `at` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: 'c0',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    })

    expect(Array.from(getNodes(snapshot, {at: [0, 0]}))).toEqual([])
  })
})

describe(`${getNodes.name} with a compact path to a text block inside a callout inside a callout`, () => {
  test('a compact span path (indexed) as `from` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: 'c0',
            content: [
              {
                _type: 'callout',
                _key: 'c1',
                content: [
                  {
                    _type: 'block',
                    _key: 'b0',
                    children: [
                      {_type: 'span', _key: 's0', text: 'foo', marks: []},
                      {_type: 'span', _key: 's1', text: 'bar', marks: []},
                    ],
                    markDefs: [],
                    style: 'normal',
                  },
                ],
              },
            ],
          },
        ],
      },
    })

    expect(
      Array.from(
        getNodes(snapshot, {
          from: [0, 'content', 0, 'content', 0, 0],
          to: [
            {_key: 'c0'},
            'content',
            {_key: 'c1'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
        }),
      ),
    ).toEqual([])
  })

  test('a compact span path (indexed) as `to` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: 'c0',
            content: [
              {
                _type: 'callout',
                _key: 'c1',
                content: [
                  {
                    _type: 'block',
                    _key: 'b0',
                    children: [
                      {_type: 'span', _key: 's0', text: 'foo', marks: []},
                      {_type: 'span', _key: 's1', text: 'bar', marks: []},
                    ],
                    markDefs: [],
                    style: 'normal',
                  },
                ],
              },
            ],
          },
        ],
      },
    })

    expect(
      Array.from(
        getNodes(snapshot, {
          from: [
            {_key: 'c0'},
            'content',
            {_key: 'c1'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
          to: [0, 'content', 0, 'content', 0, 0],
        }),
      ),
    ).toEqual([])
  })

  test('a compact block path (indexed) as `at` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: 'c0',
            content: [
              {
                _type: 'callout',
                _key: 'c1',
                content: [
                  {
                    _type: 'block',
                    _key: 'b0',
                    children: [
                      {_type: 'span', _key: 's0', text: 'foo', marks: []},
                      {_type: 'span', _key: 's1', text: 'bar', marks: []},
                    ],
                    markDefs: [],
                    style: 'normal',
                  },
                ],
              },
            ],
          },
        ],
      },
    })

    expect(Array.from(getNodes(snapshot, {at: [0, 0, 0]}))).toEqual([])
  })
})

describe(`${getNodes.name} with a compact path to a text block inside a field with its own sub-schema`, () => {
  test('a compact span path (indexed) as `from` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'note',
            _key: 'n0',
            body: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    })

    expect(
      Array.from(
        getNodes(snapshot, {
          from: [0, 'body', 0, 0],
          to: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        }),
      ),
    ).toEqual([])
  })

  test('a compact span path (indexed) as `to` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'note',
            _key: 'n0',
            body: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    })

    expect(
      Array.from(
        getNodes(snapshot, {
          from: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
          to: [0, 'body', 0, 0],
        }),
      ),
    ).toEqual([])
  })

  test('a compact block path (indexed) as `at` yields nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'note',
            _key: 'n0',
            body: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    })

    expect(Array.from(getNodes(snapshot, {at: [0, 0]}))).toEqual([])
  })
})

describe(`${getNodes.name} with a bound inside a callout with missing content`, () => {
  test('a `from` inside missing content yields what it yields inside empty content', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const missingSnapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [{_type: 'callout', _key: calloutKey}],
      },
    })
    const emptySnapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [{_type: 'callout', _key: calloutKey, content: []}],
      },
    })

    expect(
      Array.from(getNodes(missingSnapshot, {from: [0, 'content', 0]})),
    ).toEqual([])
    expect(
      Array.from(getNodes(emptySnapshot, {from: [0, 'content', 0]})),
    ).toEqual([])
  })

  test('a `to` inside missing content yields what it yields inside empty content', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const missingSnapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [{_type: 'callout', _key: calloutKey}],
      },
    })
    const emptySnapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [{_type: 'callout', _key: calloutKey, content: []}],
      },
    })

    expect(
      Array.from(getNodes(missingSnapshot, {to: [0, 'content', 0]})),
    ).toEqual([])
    expect(
      Array.from(getNodes(emptySnapshot, {to: [0, 'content', 0]})),
    ).toEqual([])
  })

  test('a `from` inside non-array content yields what it yields inside empty content', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const nonArraySnapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [{_type: 'callout', _key: calloutKey, content: 'foo'}],
      },
    })
    const emptySnapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [{_type: 'callout', _key: calloutKey, content: []}],
      },
    })

    expect(
      Array.from(
        getNodes(nonArraySnapshot, {
          from: [{_key: calloutKey}, 'content', {_key: blockKey}],
        }),
      ),
    ).toEqual([])
    expect(
      Array.from(
        getNodes(emptySnapshot, {
          from: [{_key: calloutKey}, 'content', {_key: blockKey}],
        }),
      ),
    ).toEqual([])
  })
})

describe(`${getNodes.name} with siblings that share a key`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('a later sibling with the same key and a keyless node get their indexes', () => {
    const keyGenerator = createTestKeyGenerator()
    const duplicateKey = keyGenerator()
    const fooSpan = {_type: 'span', _key: keyGenerator(), text: 'foo'}
    const barSpan = {_type: 'span', _key: keyGenerator(), text: 'bar'}
    const bazSpan = {_type: 'span', _key: keyGenerator(), text: 'baz'}
    const fooBlock = {_type: 'block', _key: duplicateKey, children: [fooSpan]}
    const barBlock = {_type: 'block', _key: duplicateKey, children: [barSpan]}
    const keylessBlock = {_type: 'block', children: [bazSpan]}
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value: [fooBlock, barBlock, keylessBlock] as never,
      },
    })

    expect(Array.from(getNodes(snapshot))).toEqual([
      {node: fooBlock, path: [{_key: 'k0'}]},
      {node: fooSpan, path: [{_key: 'k0'}, 'children', {_key: 'k1'}]},
      {node: barBlock, path: [1]},
      {node: barSpan, path: [1, 'children', {_key: 'k2'}]},
      {node: keylessBlock, path: [2]},
      {node: bazSpan, path: [2, 'children', {_key: 'k3'}]},
    ])
  })
})

describe(`${getNodes.name} with index bounds over keyless siblings`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('a range between keyless siblings yields the entries between them', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooSpan = {_type: 'span', _key: keyGenerator(), text: 'foo'}
    const barSpan = {_type: 'span', _key: keyGenerator(), text: 'bar'}
    const bazSpan = {_type: 'span', _key: keyGenerator(), text: 'baz'}
    const fooBlock = {_type: 'block', children: [fooSpan]}
    const barBlock = {_type: 'block', children: [barSpan]}
    const bazBlock = {_type: 'block', children: [bazSpan]}
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value: [fooBlock, barBlock, bazBlock] as never,
      },
    })

    expect(
      Array.from(
        getNodes(snapshot, {from: [1, 'children', {_key: 'k1'}], to: [2]}),
      ),
    ).toEqual([
      {node: barBlock, path: [1]},
      {node: barSpan, path: [1, 'children', {_key: 'k1'}]},
      {node: bazBlock, path: [2]},
    ])
  })
})

describe(`${getNodes.name} with keyed bounds around a keyless sibling`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('a range between keyed siblings yields the keyless block between them', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooSpan = {_type: 'span', _key: keyGenerator(), text: 'foo'}
    const fooBlock = {_type: 'block', _key: keyGenerator(), children: [fooSpan]}
    const barSpan = {_type: 'span', _key: keyGenerator(), text: 'bar'}
    const barBlock = {_type: 'block', children: [barSpan]}
    const bazSpan = {_type: 'span', _key: keyGenerator(), text: 'baz'}
    const bazBlock = {_type: 'block', _key: keyGenerator(), children: [bazSpan]}
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value: [fooBlock, barBlock, bazBlock] as never,
      },
    })

    expect(
      Array.from(
        getNodes(snapshot, {from: [{_key: 'k1'}], to: [{_key: 'k4'}]}),
      ),
    ).toEqual([
      {node: fooBlock, path: [{_key: 'k1'}]},
      {node: fooSpan, path: [{_key: 'k1'}, 'children', {_key: 'k0'}]},
      {node: barBlock, path: [1]},
      {node: barSpan, path: [1, 'children', {_key: 'k2'}]},
      {node: bazBlock, path: [{_key: 'k4'}]},
    ])
  })

  test('a range between keyed siblings in a callout yields the keyless block between them', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooSpan = {_type: 'span', _key: keyGenerator(), text: 'foo'}
    const fooBlock = {_type: 'block', _key: keyGenerator(), children: [fooSpan]}
    const barSpan = {_type: 'span', _key: keyGenerator(), text: 'bar'}
    const barBlock = {_type: 'block', children: [barSpan]}
    const bazSpan = {_type: 'span', _key: keyGenerator(), text: 'baz'}
    const bazBlock = {_type: 'block', _key: keyGenerator(), children: [bazSpan]}
    const callout = {
      _type: 'callout',
      _key: keyGenerator(),
      content: [fooBlock, barBlock, bazBlock],
    }
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout] as never},
    })

    expect(
      Array.from(
        getNodes(snapshot, {
          from: [{_key: 'k5'}, 'content', {_key: 'k1'}],
          to: [{_key: 'k5'}, 'content', {_key: 'k4'}],
        }),
      ),
    ).toEqual([
      {node: callout, path: [{_key: 'k5'}]},
      {node: fooBlock, path: [{_key: 'k5'}, 'content', {_key: 'k1'}]},
      {
        node: fooSpan,
        path: [{_key: 'k5'}, 'content', {_key: 'k1'}, 'children', {_key: 'k0'}],
      },
      {node: barBlock, path: [{_key: 'k5'}, 'content', 1]},
      {
        node: barSpan,
        path: [{_key: 'k5'}, 'content', 1, 'children', {_key: 'k2'}],
      },
      {node: bazBlock, path: [{_key: 'k5'}, 'content', {_key: 'k4'}]},
    ])
  })
})
