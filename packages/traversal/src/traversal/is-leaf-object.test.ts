// Keep in sync with `packages/editor/src/traversal/is-leaf-object.test.ts`.
import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {buildBlockIndexMap} from '../../test-utils/build-block-index-map'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {defineContainer} from '../../test-utils/define-container'
import type {
  ChildArrayField,
  RegisteredContainer,
} from '../schema/resolve-containers'
import {isLeafObject} from './is-leaf-object'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
  tableContainers,
} from './node-traversal-testbed'

function registeredContainerFor(
  type: string,
  field: ChildArrayField,
): RegisteredContainer {
  return {kind: 'container', type, field}
}

describe(isLeafObject.name, () => {
  const testbed = createNodeTraversalTestbed()

  test('an annotation is judged as the text block that owns it, and a plain array object as the object that owns it', () => {
    const keyGenerator = createTestKeyGenerator()
    const annotation = {_type: 'link', _key: keyGenerator()}
    const item = {_type: 'item', _key: keyGenerator()}
    const block = {
      _type: 'block',
      _key: keyGenerator(),
      children: [],
      markDefs: [annotation],
    }
    const object = {_type: 'image', _key: keyGenerator(), items: [item]}
    const snapshot = createTestSnapshot({context: {value: [block, object]}})

    expect(
      isLeafObject(snapshot, [
        {_key: block._key},
        'markDefs',
        {_key: annotation._key},
      ]),
    ).toEqual(false)
    expect(
      isLeafObject(snapshot, [{_key: object._key}, 'items', {_key: item._key}]),
    ).toEqual(true)
  })

  test('an annotation in a callout is judged as the text block that owns it, and a plain array object as the object that owns it', () => {
    const keyGenerator = createTestKeyGenerator()
    const annotation = {_type: 'link', _key: keyGenerator()}
    const item = {_type: 'item', _key: keyGenerator()}
    const block = {
      _type: 'block',
      _key: keyGenerator(),
      children: [],
      markDefs: [annotation],
    }
    const object = {_type: 'image', _key: keyGenerator(), items: [item]}
    const callout = {
      _type: 'callout',
      _key: keyGenerator(),
      content: [block, object],
    }
    const snapshot = createTestSnapshot({
      context: {
        schema: compileSchema(
          defineSchema({
            blockObjects: [
              {name: 'image'},
              {
                name: 'callout',
                fields: [
                  {
                    name: 'content',
                    type: 'array',
                    of: [{type: 'block'}, {type: 'image'}],
                  },
                ],
              },
            ],
          }),
        ),
        containers: new Map([
          [
            'callout',
            registeredContainerFor('callout', {
              name: 'content',
              type: 'array',
              of: [{type: 'block'}, {type: 'image'}],
            }),
          ],
        ]),
        value: [callout],
      },
    })
    expect(
      isLeafObject(snapshot, [
        {_key: callout._key},
        'content',
        {_key: block._key},
        'markDefs',
        {_key: annotation._key},
      ]),
    ).toEqual(false)
    expect(
      isLeafObject(snapshot, [
        {_key: callout._key},
        'content',
        {_key: object._key},
        'items',
        {_key: item._key},
      ]),
    ).toEqual(true)
  })

  test('a path that names no node is not a leaf object', () => {
    expect(isLeafObject(testbed.snapshot, [{_key: 'missing'}])).toEqual(false)
    expect(isLeafObject(testbed.snapshot, [5])).toEqual(false)
    expect(isLeafObject(testbed.snapshot, [-6])).toEqual(false)
    expect(
      isLeafObject(testbed.snapshot, [
        {_key: 'k3'},
        'children',
        {_key: 'missing'},
      ]),
    ).toEqual(false)
    expect(isLeafObject(testbed.snapshot, [])).toEqual(false)
  })

  test('a negative index counts from the end', () => {
    expect(isLeafObject(testbed.snapshot, [-4])).toEqual(true)
    expect(isLeafObject(testbed.snapshot, [-1])).toEqual(false)
    expect(
      isLeafObject(testbed.snapshot, [{_key: 'k3'}, 'children', -2]),
    ).toEqual(true)
  })

  describe('root-level nodes', () => {
    test('text block is not void', () => {
      expect(isLeafObject(testbed.snapshot, [{_key: 'k3'}])).toBe(false)
    })

    test('block object without container registration is void', () => {
      expect(isLeafObject(testbed.snapshot, [{_key: 'k4'}])).toBe(true)
      expect(isLeafObject(testbed.snapshot, [{_key: 'k4'}, 'url'])).toEqual(
        true,
      )
    })

    test('block object with container registration is not void', () => {
      expect(isLeafObject(testbed.snapshot, [{_key: 'k26'}])).toBe(false)
    })

    test('code block with container registration is not void', () => {
      expect(isLeafObject(testbed.snapshot, [{_key: 'k11'}])).toBe(false)
    })
  })

  describe('inline objects', () => {
    test('inline object at root level is void', () => {
      expect(
        isLeafObject(testbed.snapshot, [
          {_key: 'k3'},
          'children',
          {_key: 'k1'},
        ]),
      ).toBe(true)
    })

    test('inline object inside container is void', () => {
      expect(
        isLeafObject(testbed.snapshot, [
          {_key: 'k26'},
          'rows',
          {_key: 'k21'},
          'cells',
          {_key: 'k17'},
          'content',
          {_key: 'k14'},
          'children',
          {_key: 'k13'},
        ]),
      ).toBe(true)
    })
  })

  describe('nested container nodes', () => {
    test('row inside table is not void', () => {
      expect(
        isLeafObject(testbed.snapshot, [{_key: 'k26'}, 'rows', {_key: 'k21'}]),
      ).toBe(false)
    })

    test('cell inside table row is not void', () => {
      expect(
        isLeafObject(testbed.snapshot, [
          {_key: 'k26'},
          'rows',
          {_key: 'k21'},
          'cells',
          {_key: 'k17'},
        ]),
      ).toBe(false)
    })
  })

  describe('text nodes inside containers', () => {
    test('text block inside container is not void', () => {
      expect(
        isLeafObject(testbed.snapshot, [
          {_key: 'k26'},
          'rows',
          {_key: 'k21'},
          'cells',
          {_key: 'k17'},
          'content',
          {_key: 'k14'},
        ]),
      ).toBe(false)
    })

    test('span inside container is not void', () => {
      expect(
        isLeafObject(testbed.snapshot, [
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
      ).toBe(false)
    })

    test('text block inside code block is not void', () => {
      expect(
        isLeafObject(testbed.snapshot, [{_key: 'k11'}, 'code', {_key: 'k8'}]),
      ).toBe(false)
    })
  })

  describe('block objects inside containers', () => {
    const image = {_key: 'img1', _type: 'image'}
    const span = {_key: 's1', _type: 'span', text: ''}
    const textBlock = {_key: 'b1', _type: 'block', children: [span]}
    const cell = {
      _key: 'c1',
      _type: 'cell',
      content: [textBlock, image],
    }
    const row = {_key: 'r1', _type: 'row', cells: [cell]}
    const table = {_key: 't1', _type: 'table', rows: [row]}

    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {name: 'image'},
          {
            name: 'table',
            fields: [
              {
                name: 'rows',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'row',
                    fields: [
                      {
                        name: 'cells',
                        type: 'array',
                        of: [
                          {
                            type: 'object',
                            name: 'cell',
                            fields: [
                              {
                                name: 'content',
                                type: 'array',
                                of: [{type: 'block'}, {type: 'image'}],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )

    const containers = new Map<string, RegisteredContainer>([
      [
        'table',
        registeredContainerFor('table', {
          name: 'rows',
          type: 'array',
          of: [{type: 'row'}],
        }),
      ],
      [
        'row',
        registeredContainerFor('row', {
          name: 'cells',
          type: 'array',
          of: [{type: 'cell'}],
        }),
      ],
      [
        'cell',
        registeredContainerFor('cell', {
          name: 'content',
          type: 'array',
          of: [{type: 'block'}, {type: 'image'}],
        }),
      ],
    ])

    const context = {
      context: {schema, containers, value: [table]},
      indexMap: buildBlockIndexMap(schema, containers, [table]),
    }

    test('image inside cell is void', () => {
      expect(
        isLeafObject(context, [
          {_key: 't1'},
          'rows',
          {_key: 'r1'},
          'cells',
          {_key: 'c1'},
          'content',
          {_key: 'img1'},
        ]),
      ).toBe(true)
    })

    test('text block inside cell is not void', () => {
      expect(
        isLeafObject(context, [
          {_key: 't1'},
          'rows',
          {_key: 'r1'},
          'cells',
          {_key: 'c1'},
          'content',
          {_key: 'b1'},
        ]),
      ).toBe(false)
    })
  })

  describe('gallery with void-only children', () => {
    const image1 = {_key: 'img1', _type: 'image'}
    const image2 = {_key: 'img2', _type: 'image'}
    const gallery = {
      _key: 'g1',
      _type: 'gallery',
      images: [image1, image2],
    }

    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {name: 'image'},
          {
            name: 'gallery',
            fields: [
              {
                name: 'images',
                type: 'array',
                of: [{type: 'image'}],
              },
            ],
          },
        ],
      }),
    )

    const containers = new Map<string, RegisteredContainer>([
      [
        'gallery',
        registeredContainerFor('gallery', {
          name: 'images',
          type: 'array',
          of: [{type: 'image'}],
        }),
      ],
    ])

    const context = {
      context: {schema, containers, value: [gallery]},
      indexMap: buildBlockIndexMap(schema, containers, [gallery]),
    }

    test('gallery is not void', () => {
      expect(isLeafObject(context, [{_key: 'g1'}])).toBe(false)
    })

    test('image inside gallery is void', () => {
      expect(
        isLeafObject(context, [{_key: 'g1'}, 'images', {_key: 'img1'}]),
      ).toBe(true)
    })

    test('root image and gallery image are both void', () => {
      const rootImage = {_key: 'ri1', _type: 'image'}
      const contextWithRootImage = {
        ...context,
        context: {...context.context, value: [rootImage, gallery]},
      }

      expect(isLeafObject(contextWithRootImage, [{_key: 'ri1'}])).toBe(true)

      expect(
        isLeafObject(contextWithRootImage, [
          {_key: 'g1'},
          'images',
          {_key: 'img1'},
        ]),
      ).toBe(true)
    })
  })

  describe('empty containers', () => {
    test('all object nodes are void when no containers are registered', () => {
      const emptyContext = {
        ...testbed.snapshot,
        context: {...testbed.snapshot.context, containers: new Map()},
      }

      expect(isLeafObject(emptyContext, [{_key: 'k4'}])).toBe(true)

      expect(isLeafObject(emptyContext, [{_key: 'k26'}])).toBe(true)

      expect(isLeafObject(emptyContext, [{_key: 'k11'}])).toBe(true)
    })

    test('text blocks are never void regardless of container registration', () => {
      const emptyContext = {
        ...testbed.snapshot,
        context: {...testbed.snapshot.context, containers: new Map()},
      }

      expect(isLeafObject(emptyContext, [{_key: 'k3'}])).toBe(false)
    })
  })
})

describe(`${isLeafObject.name} for the node that owns a data path`, () => {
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

  test('the text block that owns an annotation is not a leaf object', () => {
    expect(
      isLeafObject(testbed.snapshot, [
        {_key: 'k3'},
        'markDefs',
        {_key: 'mark1'},
      ]),
    ).toEqual(false)
  })

  test('a registered container that owns a data path is not a leaf object', () => {
    const table = {...testbed.table, notes: [{_type: 'note', _key: 'n0'}]}
    const snapshot = {
      ...testbed.snapshot,
      context: {
        ...testbed.snapshot.context,
        value: [...testbed.snapshot.context.value.slice(0, 4), table],
      },
    }

    expect(
      isLeafObject(snapshot, [{_key: 'k26'}, 'notes', {_key: 'n0'}]),
    ).toEqual(false)
  })

  test('a container that is not registered and owns a data path is a leaf object', () => {
    expect(
      isLeafObject(codeBlockNotRegistered, [
        {_key: 'k11'},
        'code',
        {_key: 'k8'},
      ]),
    ).toEqual(true)
  })

  test('a cell that is not registered and owns a data path is a leaf object', () => {
    expect(
      isLeafObject(cellNotRegistered, [...cellPath, 'content', {_key: 'k14'}]),
    ).toEqual(true)
  })

  test('a text block in a cell that owns an annotation is not a leaf object', () => {
    expect(
      isLeafObject(testbed.snapshot, [
        ...cellPath,
        'content',
        {_key: 'k14'},
        'markDefs',
        {_key: 'mark1'},
      ]),
    ).toEqual(false)
  })

  test('a span inside a container that is not registered is judged as the container that owns it', () => {
    expect(
      isLeafObject(codeBlockNotRegistered, [
        {_key: 'k11'},
        'code',
        {_key: 'k8'},
        'children',
        {_key: 'k7'},
      ]),
    ).toEqual(true)
  })
})

describe(`${isLeafObject.name} with a text block renamed by its container`, () => {
  test('a text block whose type a container renames is not a leaf object', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block', name: 'paragraph'}],
              },
            ],
          },
        ],
      }),
    )
    const containers = resolveTestbedContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_type: 'span', _key: spanKey, text: 'foo', marks: []}
    const paragraph = {
      _type: 'paragraph',
      _key: paragraphKey,
      children: [span],
      markDefs: [],
      style: 'normal',
    }
    const callout = {_type: 'callout', _key: calloutKey, content: [paragraph]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout]},
    })

    expect(
      isLeafObject(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: paragraphKey},
      ]),
    ).toEqual(false)
  })
})
