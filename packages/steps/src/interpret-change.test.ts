import {readdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import type {Patch} from '@portabletext/patches'
import {
  compileSchema,
  isSpan,
  isTextBlock,
  type PortableTextBlock,
  type PortableTextTextBlock,
  type Schema,
  type SchemaDefinition,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {
  compileContainers,
  pathEquals,
  type ContainerDeclaration,
} from '@portabletext/traversal'
import {makePatches, stringifyPatches} from '@sanity/diff-match-patch'
import {describe, expect, test} from 'vitest'
import {interpretChange, mapPoint, mapRange, type Point} from './index'
import {isRecord} from './lib/is-record'
import type {StepPath} from './step-mapper'

type Capture = {
  scenario: string
  seed: string
  result: string
  schema: SchemaDefinition
  seedValue: Array<PortableTextBlock>
  resultValue: Array<PortableTextBlock>
  patches: Array<Patch>
  editorPoints: Array<{point: Point}>
}

type PointTable = {
  scenario: string
  seed: string
  result: string
  rows: Array<{point: string; expected: string; backward?: string}>
}
const fixtures = join(import.meta.dirname, '../fixtures')
const captures = readdirSync(join(fixtures, 'wire-catalogue'))
  .filter((file) => file.includes('@'))
  .sort()

describe(interpretChange.name, () => {
  const calloutContainer: Array<ContainerDeclaration> = [
    {kind: 'container', type: 'callout', arrayField: 'content'},
  ]
  const tableContainers: Array<ContainerDeclaration> = [
    {kind: 'container', type: 'table', arrayField: 'rows'},
    {kind: 'container', type: 'row', arrayField: 'cells'},
    {kind: 'container', type: 'cell', arrayField: 'content'},
  ]

  test('returns undefined for missing input', () => {
    const patches: Array<Patch> = []
    // @ts-expect-error Invalid input from a JavaScript caller.
    expect(interpretChange(undefined, patches)).toEqual(undefined)
  })

  test('returns undefined for null input', () => {
    const patches: Array<Patch> = []
    // @ts-expect-error Invalid input from a JavaScript caller.
    expect(interpretChange(null, patches)).toEqual(undefined)
  })

  test('returns undefined for null value', () => {
    const patches: Array<Patch> = []
    // @ts-expect-error Invalid input from a JavaScript caller.
    expect(interpretChange({value: null}, patches)).toEqual(undefined)
  })

  test('returns undefined for string value', () => {
    const patches: Array<Patch> = []
    // @ts-expect-error Invalid input from a JavaScript caller.
    expect(interpretChange({value: 'x'}, patches)).toEqual(undefined)
  })

  test("maps every captured caret through root four-block all to its reference or where the deleting editor's caret goes", () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
      caret: {anchor: Point}
      editorPoints: Array<{point: Point; editor: Point | null}>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/root-all.json'),
        'utf8',
      ),
    )
    const steps = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point} of capture.editorPoints) {
      expect(mapPoint(steps, point)).toEqual(capture.caret.anchor)
    }
  })

  test("maps every captured caret through root four-block delete to its reference or where the deleting editor's caret goes", () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
      caret: {anchor: Point}
      editorPoints: Array<{point: Point; editor: Point | null}>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/root-delete.json'),
        'utf8',
      ),
    )
    const steps = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point)).toEqual(editor ?? capture.caret.anchor)
    }
  })

  test("maps every captured caret through root four-block type to its reference or where the deleting editor's caret goes", () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
      caret: {anchor: Point}
      editorPoints: Array<{point: Point; editor: Point | null}>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/root-type.json'),
        'utf8',
      ),
    )
    const steps = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point)).toEqual(editor ?? capture.caret.anchor)
    }
  })

  test("maps every captured caret through callout four-block all to its reference or where the deleting editor's caret goes", () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
      caret: {anchor: Point}
      editorPoints: Array<{point: Point; editor: Point | null}>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/callout-all.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const steps = interpretChange(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point)).toEqual(editor ?? capture.caret.anchor)
    }
  })

  test("maps every captured caret through callout four-block delete to its reference or where the deleting editor's caret goes", () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
      caret: {anchor: Point}
      editorPoints: Array<{point: Point; editor: Point | null}>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/callout-delete.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const steps = interpretChange(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point)).toEqual(editor ?? capture.caret.anchor)
    }
  })

  test("maps every captured caret through callout four-block type to its reference or where the deleting editor's caret goes", () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
      caret: {anchor: Point}
      editorPoints: Array<{point: Point; editor: Point | null}>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/callout-type.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const steps = interpretChange(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point)).toEqual(editor ?? capture.caret.anchor)
    }
  })

  test("maps every captured caret through table four-block all to its reference or where the deleting editor's caret goes", () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
      caret: {anchor: Point}
      editorPoints: Array<{point: Point; editor: Point | null}>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/table-all.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, tableContainers)
    const steps = interpretChange(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point)).toEqual(editor ?? capture.caret.anchor)
    }
  })

  test("maps every captured caret through table four-block delete to its reference or where the deleting editor's caret goes", () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
      caret: {anchor: Point}
      editorPoints: Array<{point: Point; editor: Point | null}>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/table-delete.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, tableContainers)
    const steps = interpretChange(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point)).toEqual(editor ?? capture.caret.anchor)
    }
  })

  test("maps every captured caret through table four-block type to its reference or where the deleting editor's caret goes", () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
      caret: {anchor: Point}
      editorPoints: Array<{point: Point; editor: Point | null}>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/table-type.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, tableContainers)
    const steps = interpretChange(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point)).toEqual(editor ?? capture.caret.anchor)
    }
  })

  test('declines a root join with a gap in its removals', () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/root-delete.json'),
        'utf8',
      ),
    )
    expect(
      interpretChange(
        {
          schema: compileSchema(capture.schemaDefinition),
          value: capture.seedValue,
        },
        capture.patches.filter((_, index) => index !== 2),
      ),
    ).toEqual(undefined)
  })

  test('declines a root join with a duplicate in its removals', () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/root-delete.json'),
        'utf8',
      ),
    )
    expect(
      interpretChange(
        {
          schema: compileSchema(capture.schemaDefinition),
          value: capture.seedValue,
        },
        [
          ...capture.patches.slice(0, 2),
          capture.patches[1]!,
          ...capture.patches.slice(2),
        ],
      ),
    ).toEqual(undefined)
  })

  test('declines a root join with a removal before its receiver', () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/root-delete.json'),
        'utf8',
      ),
    )
    expect(
      interpretChange(
        {
          schema: compileSchema(capture.schemaDefinition),
          value: capture.seedValue,
        },
        [
          capture.patches[0]!,
          {
            type: 'unset',
            path: [{_key: 'k0'}],
            origin: 'local',
          },
          ...capture.patches.slice(1),
        ],
      ),
    ).toEqual(undefined)
  })

  test('declines a callout join with a gap in its removals', () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/callout-delete.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    expect(
      interpretChange(
        {
          schema,
          containers,
          value: capture.seedValue,
        },
        capture.patches.filter((_, index) => index !== 2),
      ),
    ).toEqual(undefined)
  })

  test('declines a callout join with a duplicate in its removals', () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/callout-delete.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    expect(
      interpretChange(
        {
          schema,
          containers,
          value: capture.seedValue,
        },
        [
          ...capture.patches.slice(0, 2),
          capture.patches[1]!,
          ...capture.patches.slice(2),
        ],
      ),
    ).toEqual(undefined)
  })

  test('declines a callout join with a removal before its receiver', () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/callout-delete.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    expect(
      interpretChange(
        {
          schema,
          containers,
          value: capture.seedValue,
        },
        [
          capture.patches[0]!,
          {
            type: 'unset',
            path: [{_key: 'k12'}, 'content', {_key: 'k0'}],
            origin: 'local',
          },
          ...capture.patches.slice(1),
        ],
      ),
    ).toEqual(undefined)
  })

  test('declines a table join with a gap in its removals', () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/table-delete.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, tableContainers)
    expect(
      interpretChange(
        {
          schema,
          containers,
          value: capture.seedValue,
        },
        capture.patches.filter((_, index) => index !== 2),
      ),
    ).toEqual(undefined)
  })

  test('declines a table join with a duplicate in its removals', () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/table-delete.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, tableContainers)
    expect(
      interpretChange(
        {
          schema,
          containers,
          value: capture.seedValue,
        },
        [
          ...capture.patches.slice(0, 2),
          capture.patches[1]!,
          ...capture.patches.slice(2),
        ],
      ),
    ).toEqual(undefined)
  })

  test('declines a table join with a removal before its receiver', () => {
    const capture: {
      schemaDefinition: SchemaDefinition
      seedValue: Array<PortableTextBlock>
      patches: Array<Patch>
    } = JSON.parse(
      readFileSync(
        join(fixtures, 'range-delete-many-blocks/table-delete.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, tableContainers)
    expect(
      interpretChange(
        {
          schema,
          containers,
          value: capture.seedValue,
        },
        [
          capture.patches[0]!,
          {
            type: 'unset',
            path: [
              {_key: 'k14'},
              'rows',
              {_key: 'k13'},
              'cells',
              {_key: 'k12'},
              'content',
              {_key: 'k0'},
            ],
            origin: 'local',
          },
          ...capture.patches.slice(1),
        ],
      ),
    ).toEqual(undefined)
  })

  test("reads each span's text a bounded number of times for select-all delete and root unset", () => {
    const keyGenerator = createTestKeyGenerator()
    let reads = 0
    const value: Array<PortableTextTextBlock> = Array.from(
      {length: 500},
      () => ({
        _key: keyGenerator(),
        _type: 'block',
        style: 'normal',
        markDefs: [],
        children: [
          new Proxy(
            {
              _key: keyGenerator(),
              _type: 'span',
              marks: [],
              text: 'foo',
            },
            {
              get(target, property, receiver) {
                if (property === 'text') {
                  reads++
                }
                return Reflect.get(target, property, receiver)
              },
            },
          ),
        ],
      }),
    )
    const patches: Array<Patch> = [
      {
        type: 'diffMatchPatch',
        path: [
          {_key: value[0]!._key},
          'children',
          {_key: value[0]!.children[0]!._key},
          'text',
        ],
        value: '@@ -1,3 +0,0 @@\n-foo\n',
      },
      ...value
        .slice(1)
        .map((block): Patch => ({type: 'unset', path: [{_key: block._key}]})),
      {type: 'unset', path: []},
    ]

    expect(interpretChange({value}, patches) === undefined).toEqual(false)
    expect(reads).toBeLessThan(value.length * 50)
  })

  for (const file of captures) {
    for (const containerField of ['content', 'children']) {
      const capture: Capture = JSON.parse(
        readFileSync(join(fixtures, 'wire-catalogue', file), 'utf8').replaceAll(
          '"content"',
          `"${containerField}"`,
        ),
      )
      const table: PointTable = JSON.parse(
        readFileSync(
          join(fixtures, 'wire-catalogue-points', `${capture.scenario}.json`),
          'utf8',
        ),
      )
      for (const affinity of ['backward', 'forward'] as const) {
        test(`keeps every ${affinity} caret valid in ${file} with ${containerField} fields`, () => {
          const schema = compileSchema(capture.schema)
          const containers = compileContainers(schema, [
            {kind: 'container', type: 'callout', arrayField: containerField},
            {kind: 'container', type: 'aside', arrayField: containerField},
          ])
          const change = interpretChange(
            {
              schema,
              containers,
              value: capture.seedValue,
            },
            capture.patches,
          )
          expect(change === undefined).toEqual(false)
          const dangling: Array<Point> = []
          for (const block of textBlocks(schema, capture.seedValue)) {
            for (const child of block.node.children) {
              if (!isSpan({schema}, child)) {
                continue
              }
              for (let offset = 0; offset <= child.text.length; offset++) {
                const point = {
                  path: [...block.path, 'children', {_key: child._key}],
                  offset,
                }
                const mapped = mapPoint(change, point, {affinity})
                if (
                  location(schema, capture.resultValue, mapped) === 'dangling'
                ) {
                  dangling.push(point)
                }
              }
            }
          }
          expect(dangling).toEqual([])
        })
      }
      test(`keeps every range valid in ${file} with ${containerField} fields`, () => {
        const schema = compileSchema(capture.schema)
        const containers = compileContainers(schema, [
          {kind: 'container', type: 'callout', arrayField: containerField},
          {kind: 'container', type: 'aside', arrayField: containerField},
        ])
        const change = interpretChange(
          {
            schema,
            containers,
            value: capture.seedValue,
          },
          capture.patches,
        )
        expect(change === undefined).toEqual(false)
        const points: Array<Point> = []
        for (const block of textBlocks(schema, capture.seedValue)) {
          for (const child of block.node.children) {
            if (!isSpan({schema}, child)) {
              continue
            }
            for (let offset = 0; offset <= child.text.length; offset++) {
              points.push({
                path: [...block.path, 'children', {_key: child._key}],
                offset,
              })
            }
          }
        }
        const dangling = []
        for (const anchor of points) {
          for (const focus of points) {
            if (anchor === focus) {
              continue
            }
            const mapped = mapRange(change, {
              backward: points.indexOf(anchor) > points.indexOf(focus),
              anchor,
              focus,
            })
            if (
              mapped !== null &&
              (location(schema, capture.resultValue, mapped.anchor) ===
                'dangling' ||
                location(schema, capture.resultValue, mapped.focus) ===
                  'dangling')
            ) {
              dangling.push({anchor, focus})
            }
          }
        }
        expect(dangling).toEqual([])
      })
      if (capture.scenario === 'annotation-remove') {
        test(`preserves a comment ending at the joined span's start in ${file} with ${containerField} fields`, () => {
          const schema = compileSchema(capture.schema)
          const containers = compileContainers(schema, [
            {kind: 'container', type: 'callout', arrayField: containerField},
            {kind: 'container', type: 'aside', arrayField: containerField},
          ])
          const change = interpretChange(
            {
              schema,
              containers,
              value: capture.seedValue,
            },
            capture.patches,
          )
          const block = textBlocks(schema, capture.seedValue)[0]!
          const anchor = {
            path: [...block.path, 'children', {_key: 'k1'}],
            offset: 0,
          }
          const focus = {
            path: [...block.path, 'children', {_key: 'k3'}],
            offset: 0,
          }
          expect(mapRange(change, {anchor, focus})).toEqual({
            anchor,
            focus: {path: anchor.path, offset: 4},
          })
        })
      }
      if (
        /^(span-merge-cosmetic|block-merge-|annotation-remove|decorator-remove-whole-span|range-delete-|range-type-across-blocks)/.test(
          capture.scenario,
        )
      ) {
        for (const affinity of ['forward', 'backward'] as const) {
          test(`preserves surviving text positions with ${affinity} affinity in ${file} with ${containerField} fields`, () => {
            const schema = compileSchema(capture.schema)
            const containers = compileContainers(schema, [
              {kind: 'container', type: 'callout', arrayField: containerField},
              {kind: 'container', type: 'aside', arrayField: containerField},
            ])
            const change = interpretChange(
              {
                schema,
                containers,
                value: capture.seedValue,
              },
              capture.patches,
            )
            for (const [blockIndex, block] of textBlocks(
              schema,
              capture.seedValue,
            ).entries()) {
              for (const [childIndex, child] of block.node.children.entries()) {
                if (!isSpan({schema}, child)) {
                  continue
                }
                for (let offset = 0; offset <= child.text.length; offset++) {
                  const expected = table.rows.find(
                    (row) =>
                      row.point === `b${blockIndex}.c${childIndex}@${offset}`,
                  )
                  if (!expected) {
                    throw new Error('Missing point table row')
                  }
                  if (expected.expected === 'null') {
                    continue
                  }
                  const point = {
                    path: [...block.path, 'children', {_key: child._key}],
                    offset,
                  }
                  const expectedLocation =
                    affinity === 'backward'
                      ? (expected.backward ?? expected.expected)
                      : expected.expected
                  expect(
                    location(
                      schema,
                      capture.resultValue,
                      mapPoint(change, point, {affinity}),
                    ),
                    expected.point,
                  ).toEqual(expectedLocation)
                }
              }
            }
          })
        }
      }
      test(`maps every caret in ${file} with ${containerField} fields`, () => {
        expect(table.scenario).toEqual(capture.scenario)
        if (file.endsWith('@root.json')) {
          expect(table.seed).toEqual(capture.seed)
          expect(table.result).toEqual(capture.result)
        }
        const schema = compileSchema(capture.schema)
        const containers = compileContainers(schema, [
          {kind: 'container', type: 'callout', arrayField: containerField},
          {kind: 'container', type: 'aside', arrayField: containerField},
        ])
        const change = interpretChange(
          {
            schema,
            containers,
            value: capture.seedValue,
          },
          capture.patches,
        )
        expect(change === undefined).toEqual(false)
        const blocks = textBlocks(schema, capture.seedValue)
        for (const [blockIndex, block] of blocks.entries()) {
          for (const [childIndex, child] of block.node.children.entries()) {
            if (!isSpan({schema}, child)) {
              continue
            }
            for (let offset = 0; offset <= child.text.length; offset++) {
              const point = {
                path: [...block.path, 'children', {_key: child._key}],
                offset,
              }
              const expected = table.rows.find(
                (row) =>
                  row.point === `b${blockIndex}.c${childIndex}@${offset}`,
              )
              if (!expected) {
                throw new Error('Missing point table row')
              }
              expect(
                location(schema, capture.resultValue, mapPoint(change, point)),
              ).toEqual(expected.expected)
            }
          }
        }
      })
    }
  }

  for (const file of readdirSync(
    join(fixtures, 'wire-catalogue-received'),
  ).sort()) {
    test(`maps every received caret in ${file}`, () => {
      const capture: Capture = JSON.parse(
        readFileSync(join(fixtures, 'wire-catalogue', file), 'utf8'),
      )
      const received: {patches: Array<Patch>} = JSON.parse(
        readFileSync(join(fixtures, 'wire-catalogue-received', file), 'utf8'),
      )
      const table: PointTable = JSON.parse(
        readFileSync(
          join(fixtures, 'wire-catalogue-points', `${capture.scenario}.json`),
          'utf8',
        ),
      )
      const schema = compileSchema(capture.schema)
      const containers = compileContainers(schema, [
        {kind: 'container', type: 'callout', arrayField: 'content'},
        {kind: 'container', type: 'aside', arrayField: 'content'},
      ])
      const change = interpretChange(
        {
          schema,
          containers,
          value: capture.seedValue,
        },
        received.patches,
      )
      expect(change === undefined).toEqual(false)
      const blocks = textBlocks(schema, capture.seedValue)
      for (const [blockIndex, block] of blocks.entries()) {
        for (const [childIndex, child] of block.node.children.entries()) {
          if (!isSpan({schema}, child)) {
            continue
          }
          for (let offset = 0; offset <= child.text.length; offset++) {
            const point = {
              path: [...block.path, 'children', {_key: child._key}],
              offset,
            }
            const expected = table.rows.find(
              (row) => row.point === `b${blockIndex}.c${childIndex}@${offset}`,
            )
            if (!expected) {
              throw new Error('Missing point table row')
            }
            expect(
              location(schema, capture.resultValue, mapPoint(change, point)),
            ).toEqual(expected.expected)
          }
        }
      }
    })
  }

  test('an unrecognized change maps every catalogue point and range to null', () => {
    for (const file of captures) {
      const capture: Capture = JSON.parse(
        readFileSync(join(fixtures, 'wire-catalogue', file), 'utf8'),
      )
      const change = interpretChange({value: capture.seedValue}, [
        {type: 'set', path: [], value: 'not a document'},
      ])
      expect(change).toEqual(undefined)
      for (const {point} of capture.editorPoints) {
        expect(mapPoint(change, point)).toEqual(null)
        expect(mapRange(change, {anchor: point, focus: point})).toEqual(null)
      }
    }
  })

  test('a root set that empties the document maps every catalogue point and range to null', () => {
    for (const file of captures) {
      const capture: Capture = JSON.parse(
        readFileSync(join(fixtures, 'wire-catalogue', file), 'utf8'),
      )
      const change = interpretChange({value: capture.seedValue}, [
        {type: 'set', path: [], value: []},
      ])
      expect(change).toEqual(
        capture.seedValue.map((block) => ({
          type: 'remove.node',
          path: [{_key: block._key}],
          nearest: null,
        })),
      )
      for (const {point} of capture.editorPoints) {
        expect(mapPoint(change, point)).toEqual(null)
        expect(mapRange(change, {anchor: point, focus: point})).toEqual(null)
      }
    }
  })

  test('a root set that empties the document removes each block and maps its points to null', () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: firstBlockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: firstSpanKey, text: 'foo', marks: []}],
      },
      {
        _type: 'block',
        _key: secondBlockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {type: 'set', path: [], value: []},
    ])

    expect(change).toEqual([
      {type: 'remove.node', path: [{_key: firstBlockKey}], nearest: null},
      {type: 'remove.node', path: [{_key: secondBlockKey}], nearest: null},
    ])
    expect(
      mapPoint(change, {
        path: [{_key: firstBlockKey}, 'children', {_key: firstSpanKey}],
        offset: 1,
      }),
    ).toEqual(null)
    expect(
      mapRange(change, {
        anchor: {
          path: [{_key: firstBlockKey}, 'children', {_key: firstSpanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: secondBlockKey}, 'children', {_key: secondSpanKey}],
          offset: 2,
        },
      }),
    ).toEqual(null)
  })
})

function location(
  schema: Schema,
  value: Array<PortableTextBlock>,
  point: Point | null,
): string {
  if (point === null) {
    return 'null'
  }
  for (const [blockIndex, block] of textBlocks(schema, value).entries()) {
    if (!pathEquals(point.path.slice(0, -2), block.path)) {
      continue
    }
    let textOffset = 0
    for (const child of block.node.children) {
      if (
        pathEquals(point.path, [...block.path, 'children', {_key: child._key}])
      ) {
        return isSpan({schema}, child) &&
          point.offset >= 0 &&
          point.offset <= child.text.length
          ? `b${blockIndex}@${textOffset + point.offset}`
          : 'dangling'
      }
      textOffset += isSpan({schema}, child) ? child.text.length : 1
    }
  }
  return 'dangling'
}

function textBlocks(
  schema: Schema,
  value: unknown,
  path: StepPath = [],
): Array<{path: StepPath; node: PortableTextTextBlock}> {
  if (isTextBlock({schema}, value)) {
    return [{path, node: value}]
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) =>
      isRecord(item) && typeof item['_key'] === 'string'
        ? textBlocks(schema, item, [...path, {_key: item['_key']}])
        : [],
    )
  }
  if (!isRecord(value)) {
    return []
  }
  return Object.entries(value).flatMap(([field, fieldValue]) =>
    Array.isArray(fieldValue) && field !== 'markDefs'
      ? textBlocks(schema, fieldValue, [...path, field])
      : [],
  )
}

describe('change validation', () => {
  test('keeps untouched split spans in place', () => {
    const base = [regressionBlock('foo'), regressionBlock('foo', 'k4', 'k1')]
    const change = interpretChange({value: base}, [
      {type: 'unset', path: [{_key: 'k0'}]},
      {
        type: 'insert',
        path: [{_key: 'k4'}],
        position: 'after',
        items: [regressionBlock('foo')],
      },
    ])
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k4'}, 'children', {_key: 'k1'}],
        offset: 2,
      }),
    ).toEqual({path: [{_key: 'k4'}, 'children', {_key: 'k1'}], offset: 2})
  })
  test('keeps untouched split spans in place inside children', () => {
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [
            {
              name: 'children',
              type: 'array',
              of: [{type: 'block'}],
            },
          ],
        },
      ],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'children'},
    ])
    const base = [
      {
        _key: 'c0',
        _type: 'callout',
        children: [regressionBlock('foo'), regressionBlock('foo', 'k4', 'k1')],
      },
    ]
    const change = interpretChange({schema, containers, value: base}, [
      {type: 'unset', path: [{_key: 'c0'}, 'children', {_key: 'k0'}]},
      {
        type: 'insert',
        path: [{_key: 'c0'}, 'children', {_key: 'k4'}],
        position: 'after',
        items: [regressionBlock('foo')],
      },
    ])
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'c0'},
          'children',
          {_key: 'k4'},
          'children',
          {_key: 'k1'},
        ],
        offset: 2,
      }),
    ).toEqual({
      path: [{_key: 'c0'}, 'children', {_key: 'k4'}, 'children', {_key: 'k1'}],
      offset: 2,
    })
  })
  test('rejects shifted text diff on xxfoo bar baz', () => {
    expect(
      interpretChange({value: [regressionBlock('xxfoo bar baz')]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
          value: regressionDiff('foo bar baz', 'foo bar baz foo'),
        },
      ]),
    ).toEqual(undefined)
  })
  test('rejects shifted text diff on xxfoo bar', () => {
    expect(
      interpretChange({value: [regressionBlock('xxfoo bar')]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
          value: regressionDiff('foo bar', 'foo baz bar'),
        },
      ]),
    ).toEqual(undefined)
  })
  test('rejects a copied span after typing', () => {
    expect(
      interpretChange(
        {value: [regressionBlock('foo'), regressionBlock('bar', 'k2', 's9')]},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foo', 'fxoo'),
          },
          {
            type: 'insert',
            path: [{_key: 'k0'}],
            position: 'after',
            items: [regressionBlock('bar', 'kN', 's9')],
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects a changed block reinsert', () => {
    expect(
      interpretChange(
        {
          value: [
            regressionBlock('foobar'),
            regressionBlock('baz', 'k2', 's2'),
          ],
        },
        [
          {type: 'unset', path: [{_key: 'k0'}]},
          {
            type: 'insert',
            path: [{_key: 'k2'}],
            position: 'after',
            items: [regressionBlock('x')],
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects a nonadjacent join', () => {
    expect(
      interpretChange(
        {
          value: [
            regressionBlock('x'),
            regressionBlock('y', 'k2', 's2'),
            regressionBlock('foo', 'k4', 's4'),
          ],
        },
        [
          {type: 'unset', path: [{_key: 'k4'}]},
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('x', 'xfoo'),
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects a different split anchor', () => {
    expect(
      interpretChange(
        {value: [regressionBlock('foobar'), regressionBlock('q', 'k2', 's2')]},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foobar', 'foo'),
          },
          {
            type: 'insert',
            path: [{_key: 'k2'}],
            position: 'after',
            items: [regressionBlock('bar', 'k9', 's9')],
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects a split before its anchor', () => {
    expect(
      interpretChange(
        {value: [regressionBlock('foobar'), regressionBlock('q', 'k2', 's2')]},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foobar', 'foo'),
          },
          {
            type: 'insert',
            path: [{_key: 'k0'}],
            position: 'before',
            items: [regressionBlock('bar', 'k9', 's9')],
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects a different split suffix', () => {
    expect(
      interpretChange(
        {value: [regressionBlock('foobar'), regressionBlock('q', 'k2', 's2')]},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foobar', 'foo'),
          },
          {
            type: 'insert',
            path: [{_key: 'k0'}],
            position: 'after',
            items: [regressionBlock('qux', 'k9', 's9')],
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects numeric path 0', () => {
    expect(
      interpretChange({value: [regressionBlock('foo')]}, [
        {
          type: 'diffMatchPatch',
          path: [0, 'children', 0, 'text'],
          value: regressionDiff('foo', 'Xfoo'),
        },
      ]),
    ).toEqual(undefined)
  })
  test('rejects numeric path -1', () => {
    expect(
      interpretChange({value: [regressionBlock('foo')]}, [
        {
          type: 'diffMatchPatch',
          path: [-1, 'children', -1, 'text'],
          value: regressionDiff('foo', 'Xfoo'),
        },
      ]),
    ).toEqual(undefined)
  })
  test('rejects empty span key', () => {
    expect(
      interpretChange(
        {value: [regressionBlock('foo', 'k0', '')] as Array<PortableTextBlock>},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: ''}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects empty block key', () => {
    expect(
      interpretChange(
        {value: [regressionBlock('foo', '', 'k1')] as Array<PortableTextBlock>},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: ''}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects null sibling', () => {
    expect(
      interpretChange(
        {value: [null, regressionBlock('foo')] as Array<PortableTextBlock>},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects string child', () => {
    expect(
      interpretChange(
        {
          value: [
            {
              ...regressionBlock('foo'),
              children: ['zz', regressionBlock('foo').children[0]],
            },
          ] as Array<PortableTextBlock>,
        },
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects missing key', () => {
    expect(
      interpretChange(
        {
          value: [
            {...regressionBlock('foo'), other: [{_type: 'object'}]},
          ] as Array<PortableTextBlock>,
        },
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects stale received style h2', () => {
    expect(
      interpretChange({value: [{...regressionBlock('foo'), style: 'h2'}]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'style'],
          value: regressionDiff('normal', 'h1'),
        },
      ]),
    ).toEqual(undefined)
  })
  test('rejects stale received style blockquote', () => {
    expect(
      interpretChange(
        {value: [{...regressionBlock('foo'), style: 'blockquote'}]},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'style'],
            value: regressionDiff('normal', 'h1'),
          },
        ],
      ),
    ).toEqual(undefined)
  })
  test('rejects stale received key s9', () => {
    expect(
      interpretChange({value: [regressionBlock('foo', 'k0', 's9')]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'children', {_key: 's9'}, '_key'],
          value: '@@ -1,2 +1,2 @@\n-s1\n+k2\n',
        },
      ]),
    ).toEqual(undefined)
  })
  test('rejects stale received key zz', () => {
    expect(
      interpretChange({value: [regressionBlock('foo', 'k0', 'zz')]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'children', {_key: 'zz'}, '_key'],
          value: '@@ -1,2 +1,2 @@\n-s1\n+k2\n',
        },
      ]),
    ).toEqual(undefined)
  })
  test('rejects a received join whose carried text is stale', () => {
    const capture: Capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'wire-catalogue',
          'block-merge-duplicate-keys@root.json',
        ),
        'utf8',
      ),
    )
    const received: {patches: Array<Patch>} = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'wire-catalogue-received',
          'block-merge-duplicate-keys@root.json',
        ),
        'utf8',
      ),
    )
    const stale: Array<PortableTextBlock> = JSON.parse(
      JSON.stringify(capture.seedValue),
    )
    const block = stale.find((node) => node._key === 'kB')
    if (!isTextBlock({schema: compileSchema(capture.schema)}, block)) {
      throw new Error('Missing text block')
    }
    const span = block.children[0]
    if (!isSpan({schema: compileSchema(capture.schema)}, span)) {
      throw new Error('Missing span')
    }
    span.text = `X${span.text}`
    expect(
      interpretChange(
        {
          schema: compileSchema(capture.schema),
          value: stale,
        },
        received.patches,
      ),
    ).toEqual(undefined)
  })
  test('rejects a stale received rename in a join', () => {
    const capture: Capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'wire-catalogue',
          'block-merge-duplicate-keys@root.json',
        ),
        'utf8',
      ),
    )
    const received: {patches: Array<Patch>} = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'wire-catalogue-received',
          'block-merge-duplicate-keys@root.json',
        ),
        'utf8',
      ),
    )
    const stale = JSON.parse(
      JSON.stringify(capture.seedValue).replaceAll('"s1"', '"s9"'),
    )
    const patches = JSON.parse(
      JSON.stringify(received.patches).replaceAll('"s1"', '"s9"'),
    )
    expect(
      interpretChange(
        {
          schema: compileSchema(capture.schema),
          value: stale,
        },
        patches,
      ),
    ).toEqual(undefined)
  })
  test('merges spans in a text block declared only by a container field', () => {
    const capture: Capture = JSON.parse(
      readFileSync(
        join(fixtures, 'wire-catalogue', 'span-merge-cosmetic@root.json'),
        'utf8',
      ),
    )
    const schema = compileSchema({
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
    })
    const base = [
      {
        _type: 'callout',
        _key: 'c0',
        content: capture.seedValue.map((block) => ({
          ...block,
          _type: 'paragraph',
        })),
      },
    ]
    const patches = capture.patches.map((patch) => ({
      ...patch,
      path: [{_key: 'c0'}, 'content', ...patch.path],
    }))
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
    ])
    const change = interpretChange({schema, containers, value: base}, patches)
    expect(
      mapPoint(change, {
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's1'}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
      offset: 5,
    })
  })
  test('maps text blocks declared only by a container field', () => {
    const schema = compileSchema({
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
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
    ])
    const base = [
      {
        _type: 'callout',
        _key: 'c0',
        content: [{...regressionBlock('foo'), _type: 'paragraph'}],
      },
    ]
    const path = [
      {_key: 'c0'},
      'content',
      {_key: 'k0'},
      'children',
      {_key: 'k1'},
    ]
    const change = interpretChange({schema, containers, value: base}, [
      {
        type: 'diffMatchPatch',
        path: [...path, 'text'],
        value: regressionDiff('foo', 'Xfoo'),
      },
    ])
    expect(mapPoint(change, {path, offset: 1})).toEqual({path, offset: 2})
  })
  test('addresses the first duplicate-key sibling by key and later duplicates by index', () => {
    const keyGenerator = createTestKeyGenerator()
    const duplicateKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()

    const removeBeforeDuplicates = interpretChange(
      {
        value: [
          {
            _key: firstBlockKey,
            _type: 'block',
            children: [
              {_key: firstSpanKey, _type: 'span', marks: [], text: 'foo'},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _key: secondBlockKey,
            _type: 'block',
            children: [
              {_key: duplicateKey, _type: 'span', marks: [], text: 'bar'},
              {_key: duplicateKey, _type: 'span', marks: [], text: 'baz'},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
      [{type: 'unset', path: [{_key: firstBlockKey}]}],
    )

    expect(removeBeforeDuplicates).toEqual([
      {
        type: 'remove.node',
        path: [{_key: firstBlockKey}],
        nearest: {
          path: [{_key: secondBlockKey}, 'children', {_key: duplicateKey}],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(removeBeforeDuplicates, {
        path: [{_key: firstBlockKey}, 'children', {_key: firstSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: secondBlockKey}, 'children', {_key: duplicateKey}],
      offset: 0,
    })
    expect(
      mapPoint(removeBeforeDuplicates, {
        path: [{_key: secondBlockKey}, 'children', {_key: duplicateKey}],
        offset: 2,
      }),
    ).toEqual({
      path: [{_key: secondBlockKey}, 'children', {_key: duplicateKey}],
      offset: 2,
    })

    const removeAfterDuplicates = interpretChange(
      {
        value: [
          {
            _key: firstBlockKey,
            _type: 'block',
            children: [
              {_key: duplicateKey, _type: 'span', marks: [], text: 'foo'},
              {_key: duplicateKey, _type: 'span', marks: [], text: 'bar'},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _key: secondBlockKey,
            _type: 'block',
            children: [
              {_key: secondSpanKey, _type: 'span', marks: [], text: 'baz'},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
      [{type: 'unset', path: [{_key: secondBlockKey}]}],
    )

    expect(removeAfterDuplicates).toEqual([
      {
        type: 'remove.node',
        path: [{_key: secondBlockKey}],
        nearest: {
          path: [{_key: firstBlockKey}, 'children', 1],
          offset: 3,
        },
      },
    ])

    const calloutSchema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [
            {
              name: 'content',
              type: 'array',
              of: [{type: 'block'}],
            },
          ],
        },
      ],
    })
    const calloutContainers = compileContainers(calloutSchema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
    ])
    const calloutKey = keyGenerator()
    const targetBlockKey = keyGenerator()
    const targetSpanKey = keyGenerator()

    const removeBeforeDuplicateContainer = interpretChange(
      {
        schema: calloutSchema,
        containers: calloutContainers,
        value: [
          {
            _key: targetBlockKey,
            _type: 'block',
            children: [
              {_key: targetSpanKey, _type: 'span', marks: [], text: 'foo'},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _key: calloutKey,
            _type: 'callout',
            content: [
              {
                _key: duplicateKey,
                _type: 'block',
                children: [
                  {_key: firstSpanKey, _type: 'span', marks: [], text: 'bar'},
                ],
                markDefs: [],
                style: 'normal',
              },
              {
                _key: duplicateKey,
                _type: 'block',
                children: [
                  {_key: secondSpanKey, _type: 'span', marks: [], text: 'baz'},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
      [{type: 'unset', path: [{_key: targetBlockKey}]}],
    )
    expect(removeBeforeDuplicateContainer).toEqual([
      {
        type: 'remove.node',
        path: [{_key: targetBlockKey}],
        nearest: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: duplicateKey},
            'children',
            {_key: firstSpanKey},
          ],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(removeBeforeDuplicateContainer, {
        path: [
          {_key: calloutKey},
          'content',
          {_key: duplicateKey},
          'children',
          {_key: firstSpanKey},
        ],
        offset: 1,
      }),
    ).toEqual({
      path: [
        {_key: calloutKey},
        'content',
        {_key: duplicateKey},
        'children',
        {_key: firstSpanKey},
      ],
      offset: 1,
    })

    const removeAfterDuplicateContainer = interpretChange(
      {
        schema: calloutSchema,
        containers: calloutContainers,
        value: [
          {
            _key: calloutKey,
            _type: 'callout',
            content: [
              {
                _key: duplicateKey,
                _type: 'block',
                children: [
                  {_key: firstSpanKey, _type: 'span', marks: [], text: 'foo'},
                ],
                markDefs: [],
                style: 'normal',
              },
              {
                _key: duplicateKey,
                _type: 'block',
                children: [
                  {_key: secondSpanKey, _type: 'span', marks: [], text: 'bar'},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
          {
            _key: targetBlockKey,
            _type: 'block',
            children: [
              {_key: targetSpanKey, _type: 'span', marks: [], text: 'baz'},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
      [{type: 'unset', path: [{_key: targetBlockKey}]}],
    )
    expect(removeAfterDuplicateContainer).toEqual([
      {
        type: 'remove.node',
        path: [{_key: targetBlockKey}],
        nearest: {
          path: [
            {_key: calloutKey},
            'content',
            1,
            'children',
            {_key: secondSpanKey},
          ],
          offset: 3,
        },
      },
    ])
  })

  test('rejects duplicate sibling keys in a touched block', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const duplicateKey = keyGenerator()

    expect(
      interpretChange(
        {
          value: [
            {
              _key: blockKey,
              _type: 'block',
              children: [
                {_key: duplicateKey, _type: 'span', marks: [], text: 'foo'},
                {_key: duplicateKey, _type: 'span', marks: [], text: 'bar'},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: blockKey}, 'children', {_key: duplicateKey}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual(undefined)
  })

  test('does not treat a span as moved when only its key and text joined together match', () => {
    const schema = compileSchema({})
    const value: Array<PortableTextBlock> = [
      {
        _key: 'receiver',
        _type: 'block',
        children: [{_key: 'anchor', _type: 'span', marks: [], text: 'bar'}],
        markDefs: [],
        style: 'normal',
      },
      {
        _key: 'source',
        _type: 'block',
        children: [{_key: 's\u0000t', _type: 'span', marks: [], text: 'foo'}],
        markDefs: [],
        style: 'normal',
      },
    ]

    expect(
      interpretChange({value, schema}, [
        {
          type: 'insert',
          path: [{_key: 'receiver'}, 'children', {_key: 'anchor'}],
          position: 'after',
          items: [{_key: 's', _type: 'span', marks: [], text: 't\u0000foo'}],
        },
        {type: 'unset', path: [{_key: 'source'}]},
      ]),
    ).toEqual(undefined)
  })
})

describe('Unicode text diffs', () => {
  for (const text of [
    'åæø foo bar baz',
    'foo a\u0301 bar baz',
    'foo 😀 bar baz',
  ]) {
    for (const position of ['start', 'middle', 'end']) {
      test(`inserts at the ${position} of ${text}`, () => {
        const offset =
          position === 'start'
            ? 0
            : position === 'end'
              ? text.length
              : text.indexOf('bar')
        const path = [{_key: 'k0'}, 'children', {_key: 'k1'}]
        const change = interpretChange({value: [regressionBlock(text)]}, [
          {
            type: 'diffMatchPatch',
            path: [...path, 'text'],
            value: regressionDiff(
              text,
              `${text.slice(0, offset)}ø😀${text.slice(offset)}`,
            ),
          },
        ])
        expect(change).toEqual([{type: 'insert.text', path, offset, length: 3}])
        expect(mapPoint(change, {path, offset: text.length})).toEqual({
          path,
          offset: text.length + 3,
        })
      })
      test(`deletes at the ${position} of ${text}`, () => {
        const offset =
          position === 'start'
            ? 0
            : position === 'end'
              ? text.length
              : text.indexOf('bar')
        const before = `${text.slice(0, offset)}ø😀${text.slice(offset)}`
        const path = [{_key: 'k0'}, 'children', {_key: 'k1'}]
        const change = interpretChange({value: [regressionBlock(before)]}, [
          {
            type: 'diffMatchPatch',
            path: [...path, 'text'],
            value: regressionDiff(before, text),
          },
        ])
        expect(change).toEqual([{type: 'remove.text', path, offset, length: 3}])
        expect(mapPoint(change, {path, offset: before.length})).toEqual({
          path,
          offset: text.length,
        })
      })
    }
  }
  test('maps multiple hunks after Unicode insertions and deletions', () => {
    const before = 'åæø foo bar baz foo bar baz foo bar baz 😀'
    const after = 'åæø 😀foo bar baz foo bar baz foo bar baz'
    const path = [{_key: 'k0'}, 'children', {_key: 'k1'}]
    const diff = regressionDiff(before, after)
    expect(diff.split('@@').length).toEqual(5)
    const change = interpretChange({value: [regressionBlock(before)]}, [
      {type: 'diffMatchPatch', path: [...path, 'text'], value: diff},
    ])
    expect(change).toEqual([
      {type: 'insert.text', path, offset: 4, length: 2},
      {type: 'remove.text', path, offset: 41, length: 3},
    ])
    expect(mapPoint(change, {path, offset: before.length})).toEqual({
      path,
      offset: after.length,
    })
  })
  test('decodes a received string diff with Unicode on either side', () => {
    expect(
      interpretChange(
        {value: [{...regressionBlock('foo'), style: 'åæø foo bar 😀'}]},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'style'],
            value: regressionDiff('åæø foo bar 😀', 'åæø foo baz 😀'),
          },
        ],
      ),
    ).toEqual([])
  })
})

describe('primitive array data', () => {
  test('edits with a string array on another block', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      regressionBlock('foo', blockKey, spanKey),
      {_key: keyGenerator(), _type: 'image', tags: ['a', 'b']},
    ]
    expect(
      interpretChange({value: base}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
          value: regressionDiff('foo', 'foXo'),
        },
      ]),
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
    ])
  })
  test('edits with a string array on the edited block', () => {
    expect(
      interpretChange(
        {value: [{...regressionBlock('foo'), tags: ['a', 'b']}]},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
    ])
  })
  test('edits with a number array', () => {
    expect(
      interpretChange(
        {value: [{...regressionBlock('foo'), coordinates: [55.6, 12.5]}]},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
    ])
  })
  test('edits with a primitive array inside an inline object', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const inlineKey = keyGenerator()
    const block = regressionBlock('foo', blockKey, spanKey)
    expect(
      interpretChange(
        {
          value: [
            {
              ...block,
              children: [
                ...block.children,
                {_key: inlineKey, _type: 'link', tags: ['a', 'b']},
              ],
            },
          ],
        },
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
    ])
  })
  test('edits with a primitive array inside an annotation', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const annotationKey = keyGenerator()
    expect(
      interpretChange(
        {
          value: [
            {
              ...regressionBlock('foo', blockKey, spanKey),
              markDefs: [{_key: annotationKey, _type: 'link', rel: ['a', 'b']}],
            },
          ],
        },
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
    ])
  })
})

function regressionBlock(text: string, blockKey?: string, spanKey?: string) {
  const keyGenerator = createTestKeyGenerator()
  return {
    _type: 'block',
    _key: blockKey ?? keyGenerator(),
    children: [
      {_type: 'span', _key: spanKey ?? keyGenerator(), text, marks: []},
    ],
    markDefs: [],
    style: 'normal',
  }
}

function regressionDiff(before: string, after: string) {
  return stringifyPatches(makePatches(before, after))
}

describe('editor-emitted compositional changes', () => {
  const calloutContainer: Array<ContainerDeclaration> = [
    {kind: 'container', type: 'callout', arrayField: 'content'},
  ]

  test('recognizes root control-replace type-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-control-replace-type-after.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 3,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k7'}], offset: 1},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 3,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k7'}], offset: 4},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k7'}], offset: 1},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k7'}], offset: 4},
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k7'}], offset: 1})
  })

  test('recognizes container control-replace type-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'container-control-replace-type-after.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 3,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k8'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k8'},
          ],
          offset: 4,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k8'},
          ],
          offset: 1,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k8'},
          ],
          offset: 4,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k8'}],
      offset: 1,
    })
  })

  test('recognizes nested control-replace type-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'nested-control-replace-type-after.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 3,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 4,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 1,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        nearest: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 4,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k9'},
      ],
      offset: 1,
    })
  })

  test('recognizes root control-new-span type-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'root-control-new-span-type-after.json',
        ),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 0})
  })

  test('recognizes container control-new-span type-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'container-control-new-span-type-after.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
      offset: 0,
    })
  })

  test('recognizes nested control-new-span type-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'nested-control-new-span-type-after.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k3'},
      ],
      offset: 0,
    })
  })

  test('recognizes root control select-left-type', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-control-select-left-type.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container control select-left-type', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'container-control-select-left-type.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
      {
        type: 'insert.text',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested control select-left-type', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-control-select-left-type.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 2,
        length: 1,
      },
      {
        type: 'insert.text',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 2,
        length: 1,
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('recognizes root control select-right-type', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-control-select-right-type.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
        length: 1,
      },
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
        length: 1,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 1,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 0})
  })

  test('recognizes container control select-right-type', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'container-control-select-right-type.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
        length: 1,
      },
      {
        type: 'insert.text',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
        length: 1,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
      offset: 0,
    })
  })

  test('recognizes nested control select-right-type', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'nested-control-select-right-type.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        offset: 0,
        length: 1,
      },
      {
        type: 'insert.text',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 3,
        length: 1,
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        offset: 1,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k3'},
      ],
      offset: 0,
    })
  })

  test('recognizes root middle select-left-backspace', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'root-middle-select-left-backspace.json',
        ),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k2'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 3,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 3,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 6},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 6},
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3})
  })

  test('recognizes container middle select-left-backspace', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'container-middle-select-left-backspace.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k2'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 3,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 3,
    })
  })

  test('recognizes nested middle select-left-backspace', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'nested-middle-select-left-backspace.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k2'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 3,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        nearest: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 3,
    })
  })

  test('recognizes root control decorator-add', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-control-decorator-add.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 2,
          length: 1,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k7'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 3,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k7'}], offset: 1},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 1,
          length: 2,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 3,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 2},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 2,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 2},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 2,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 4},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 2},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 4},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k7'}],
          offset: 0,
          length: 1,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 4},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k7'}],
          offset: 1,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 5},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k7'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 4},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k0'}, 'children', {_key: 'k7'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 5},
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 0})
  })

  test('recognizes container control decorator-add', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'container-control-decorator-add.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 2,
          length: 1,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k8'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k8'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 2,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 2,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 2,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 4,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 2,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 4,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k8'},
          ],
          offset: 0,
          length: 1,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 4,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k8'},
          ],
          offset: 1,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 5,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k8'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 4,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k8'}],
        nearest: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 5,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k9'}],
      offset: 0,
    })
  })

  test('recognizes nested control decorator-add', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-control-decorator-add.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 2,
          length: 1,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 2,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 2,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 2,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 4,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 2,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        nearest: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 4,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
          length: 1,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 4,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 1,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 5,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 4,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k9'},
        ],
        nearest: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 5,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 1,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k10'},
      ],
      offset: 0,
    })
  })

  test('recognizes root control annotation-add', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-control-annotation-add.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 2,
          length: 1,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 3,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 1},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 1,
          length: 2,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k9'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 3,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k9'}], offset: 2},
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k9'}], offset: 0})
  })

  test('recognizes container control annotation-add', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'container-control-annotation-add.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 2,
          length: 1,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k9'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 2,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k10'}],
      offset: 0,
    })
  })

  test('recognizes nested control annotation-add', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-control-annotation-add.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 2,
          length: 1,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k10'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k11'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k11'},
          ],
          offset: 2,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 1,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k11'},
      ],
      offset: 0,
    })
  })

  test('recognizes root control insert-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-control-insert-after.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container control insert-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'container-control-insert-after.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested control insert-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-control-insert-after.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('recognizes root merge-control delete-child', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-merge-control-delete-child.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k2'}],
        offset: 0,
        length: 3,
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k2'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 3,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 3,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 6},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 6},
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 2,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 5})
  })

  test('recognizes container merge-control delete-child', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'container-merge-control-delete-child.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k2'}],
        offset: 0,
        length: 3,
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k2'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 3,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 2,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 5,
    })
  })

  test('recognizes nested merge-control delete-child', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'nested-merge-control-delete-child.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k2'},
        ],
        offset: 0,
        length: 3,
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k2'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 3,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        nearest: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        offset: 2,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 5,
    })
  })

  test('recognizes root control enter-before', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-control-enter-before.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 3,
        },
        to: {path: [{_key: 'k7'}, 'children', {_key: 'k3'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 3,
          length: 0,
        },
        to: {path: [{_key: 'k7'}, 'children', {_key: 'k3'}], offset: 3},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k7'}, 'children', {_key: 'k1'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k7'}, 'children', {_key: 'k3'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k7'}, 'children', {_key: 'k3'}], offset: 0})
  })

  test('recognizes container control enter-before', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'container-control-enter-before.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 3,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k1'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k8'}, 'children', {_key: 'k3'}],
      offset: 0,
    })
  })

  test('recognizes nested control enter-before', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-control-enter-before.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 3,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k9'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k9'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k9'},
            'children',
            {_key: 'k1'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k9'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k9'},
        'children',
        {_key: 'k3'},
      ],
      offset: 0,
    })
  })

  test('recognizes root end enter-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-end-enter-after.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container end enter-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'container-end-enter-after.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested end enter-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-end-enter-after.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('recognizes root control paste-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-control-paste-after.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
        length: 3,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container control paste-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'container-control-paste-after.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
        length: 3,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested control paste-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-control-paste-after.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'insert.text',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 3,
        length: 3,
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('recognizes root paste-multiblock undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-root-paste-multiblock-undo.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
        length: 3,
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k15'}, 'children', {_key: 'k13'}],
          offset: 3,
          length: 2,
        },
        to: {path: [{_key: 'k15'}, 'children', {_key: 'k14'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k15'}, 'children', {_key: 'k13'}],
          offset: 5,
          length: 0,
        },
        to: {path: [{_key: 'k15'}, 'children', {_key: 'k14'}], offset: 2},
      },
      {
        type: 'remove.text',
        path: [{_key: 'k15'}, 'children', {_key: 'k13'}],
        offset: 0,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [{_key: 'k15'}, 'children', {_key: 'k16'}],
        nearest: {path: [{_key: 'k15'}, 'children', {_key: 'k13'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k15'}, 'children', {_key: 'k14'}],
          offset: 0,
          length: 2,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k14'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k15'}, 'children', {_key: 'k14'}],
          offset: 2,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k14'}], offset: 2},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k15'}, 'children', {_key: 'k14'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k14'}], offset: 0},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k15'}, 'children', {_key: 'k14'}],
        nearest: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 0},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k15'}],
        nearest: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 0},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k0'}, 'children', {_key: 'k13'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k14'}],
          offset: 0,
          length: 2,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k14'}],
          offset: 2,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k14'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k0'}, 'children', {_key: 'k14'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k15'}, 'children', {_key: 'k13'}],
        offset: 3,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1})
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 4,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1})
  })

  test('recognizes container paste-multiblock undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-container-paste-multiblock-undo.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
        length: 3,
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k14'},
          ],
          offset: 3,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k15'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k14'},
          ],
          offset: 5,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k15'},
          ],
          offset: 2,
        },
      },
      {
        type: 'remove.text',
        path: [
          {_key: 'k7'},
          'content',
          {_key: 'k16'},
          'children',
          {_key: 'k14'},
        ],
        offset: 0,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k7'},
          'content',
          {_key: 'k16'},
          'children',
          {_key: 'k17'},
        ],
        nearest: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k14'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k15'},
          ],
          offset: 0,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k15'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k15'},
          ],
          offset: 2,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k15'},
          ],
          offset: 2,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k15'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k15'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k7'},
          'content',
          {_key: 'k16'},
          'children',
          {_key: 'k15'},
        ],
        nearest: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: 'k7'}, 'content', {_key: 'k16'}],
        nearest: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k14'},
        ],
        nearest: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k15'},
          ],
          offset: 0,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k15'},
          ],
          offset: 2,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k15'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k15'},
        ],
        nearest: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k7'},
          'content',
          {_key: 'k16'},
          'children',
          {_key: 'k14'},
        ],
        offset: 3,
      }),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 1,
    })
    expect(
      mapPoint(change, {
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 4,
      }),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 1,
    })
  })

  test('recognizes nested paste-multiblock undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-nested-paste-multiblock-undo.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 1,
        length: 3,
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k17'},
            'children',
            {_key: 'k15'},
          ],
          offset: 3,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k17'},
            'children',
            {_key: 'k16'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k17'},
            'children',
            {_key: 'k15'},
          ],
          offset: 5,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k17'},
            'children',
            {_key: 'k16'},
          ],
          offset: 2,
        },
      },
      {
        type: 'remove.text',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k17'},
          'children',
          {_key: 'k15'},
        ],
        offset: 0,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k17'},
          'children',
          {_key: 'k18'},
        ],
        nearest: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k17'},
            'children',
            {_key: 'k15'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k17'},
            'children',
            {_key: 'k16'},
          ],
          offset: 0,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k16'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k17'},
            'children',
            {_key: 'k16'},
          ],
          offset: 2,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k16'},
          ],
          offset: 2,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k17'},
            'children',
            {_key: 'k16'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k16'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k17'},
          'children',
          {_key: 'k16'},
        ],
        nearest: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: 'k8'}, 'content', {_key: 'k7'}, 'content', {_key: 'k17'}],
        nearest: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k15'},
        ],
        nearest: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k16'},
          ],
          offset: 0,
          length: 2,
        },
        to: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k16'},
          ],
          offset: 2,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k16'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k16'},
        ],
        nearest: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k17'},
          'children',
          {_key: 'k15'},
        ],
        offset: 3,
      }),
    ).toEqual({
      path: [
        {_key: 'k8'},
        'content',
        {_key: 'k7'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 1,
    })
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 4,
      }),
    ).toEqual({
      path: [
        {_key: 'k8'},
        'content',
        {_key: 'k7'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 1,
    })
  })

  test('recognizes root cut undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-root-cut-undo.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 1,
          length: 1,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k6'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 2,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k6'}], offset: 1},
      },
      {
        type: 'move.node',
        from: [{_key: 'k0'}, 'children', {_key: 'k6'}],
        to: [{_key: 'k5'}, 'children', {_key: 'k6'}],
      },
      {
        type: 'remove.node',
        path: [{_key: 'k0'}, 'children', {_key: 'k6'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
      },
      {
        type: 'insert.text',
        path: [{_key: 'k5'}, 'children', {_key: 'k6'}],
        offset: 0,
        length: 2,
      },
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
        length: 2,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
      }),
    ).toEqual({path: [{_key: 'k5'}, 'children', {_key: 'k6'}], offset: 2})
  })

  test('recognizes container cut undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-container-cut-undo.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
          length: 1,
        },
        to: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k6'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k6'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.node',
        from: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k6'}],
        to: [{_key: 'k7'}, 'content', {_key: 'k5'}, 'children', {_key: 'k6'}],
      },
      {
        type: 'remove.node',
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k6'}],
        nearest: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
      },
      {
        type: 'insert.text',
        path: [{_key: 'k7'}, 'content', {_key: 'k5'}, 'children', {_key: 'k6'}],
        offset: 0,
        length: 2,
      },
      {
        type: 'insert.text',
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
        length: 2,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k5'}, 'children', {_key: 'k6'}],
      offset: 2,
    })
  })

  test('recognizes nested cut undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-nested-cut-undo.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
          length: 1,
        },
        to: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k6'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k6'},
          ],
          offset: 1,
        },
      },
      {
        type: 'move.node',
        from: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k6'},
        ],
        to: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k5'},
          'children',
          {_key: 'k6'},
        ],
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k6'},
        ],
        nearest: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
      },
      {
        type: 'insert.text',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k5'},
          'children',
          {_key: 'k6'},
        ],
        offset: 0,
        length: 2,
      },
      {
        type: 'insert.text',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 1,
        length: 2,
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 1,
      }),
    ).toEqual({
      path: [
        {_key: 'k8'},
        'content',
        {_key: 'k7'},
        'content',
        {_key: 'k5'},
        'children',
        {_key: 'k6'},
      ],
      offset: 2,
    })
  })

  test('recognizes root image-insert edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-root-image-insert-edit.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container image-insert edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-container-image-insert-edit.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested image-insert edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-nested-image-insert-edit.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k8'},
        'content',
        {_key: 'k7'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('recognizes root image-api-delete edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-image-api-delete-edit.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: 'k2'}],
        nearest: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 0},
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container image-api-delete edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'container-image-api-delete-edit.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: 'k7'}, 'content', {_key: 'k2'}],
        nearest: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested image-api-delete edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-image-api-delete-edit.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: 'k8'}, 'content', {_key: 'k7'}, 'content', {_key: 'k2'}],
        nearest: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k8'},
        'content',
        {_key: 'k7'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('recognizes root list edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-root-list-edit.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container list edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-container-list-edit.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested list edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-nested-list-edit.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k8'},
        'content',
        {_key: 'k7'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('recognizes root text-block-insert edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-root-text-block-insert-edit.json',
        ),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container text-block-insert edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-container-text-block-insert-edit.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested text-block-insert edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-nested-text-block-insert-edit.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k8'},
        'content',
        {_key: 'k7'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('recognizes root list undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-list-undo.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container list undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'container-list-undo.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested list undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-list-undo.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k8'},
        'content',
        {_key: 'k7'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('recognizes root text-block-insert undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-text-block-insert-undo.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: 'k9'}],
        nearest: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 0},
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container text-block-insert undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'container-text-block-insert-undo.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: 'k7'}, 'content', {_key: 'k10'}],
        nearest: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested text-block-insert undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-text-block-insert-undo.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: 'k8'}, 'content', {_key: 'k7'}, 'content', {_key: 'k11'}],
        nearest: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k8'},
        'content',
        {_key: 'k7'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('collapses root cleared ranges and maps removed carets to the retained span', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-root-select-all-delete-edit.json',
        ),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(change, {
        anchor: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 0},
        focus: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 3},
      }),
    ).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
    })
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'children', {_key: 'k6'}],
        offset: 1,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [{_key: 'k3'}],
        nearest: {path: [{_key: 'k5'}, 'children', {_key: 'k6'}], offset: 0},
      },
      {
        type: 'remove.text',
        path: [{_key: 'k5'}, 'children', {_key: 'k6'}],
        offset: 0,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [{_key: 'k5'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      },
    ])
  })

  test('collapses container cleared ranges and maps removed carets to the retained span', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-container-select-all-delete-edit.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(change, {
        anchor: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 3,
        },
      }),
    ).toEqual({
      anchor: {
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      },
    })
    expect(
      mapPoint(change, {
        path: [{_key: 'k7'}, 'content', {_key: 'k5'}, 'children', {_key: 'k6'}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [{_key: 'k7'}, 'content', {_key: 'k3'}],
        nearest: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k5'},
            'children',
            {_key: 'k6'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.text',
        path: [{_key: 'k7'}, 'content', {_key: 'k5'}, 'children', {_key: 'k6'}],
        offset: 0,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [{_key: 'k7'}, 'content', {_key: 'k5'}],
        nearest: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 0,
        },
      },
    ])
  })

  test('collapses nested cleared ranges and maps removed carets to the retained span', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-nested-select-all-delete-edit.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(change, {
        anchor: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 3,
        },
      }),
    ).toEqual({
      anchor: {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      },
      focus: {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      },
    })
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k5'},
          'children',
          {_key: 'k6'},
        ],
        offset: 1,
      }),
    ).toEqual({
      path: [
        {_key: 'k8'},
        'content',
        {_key: 'k7'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [{_key: 'k8'}, 'content', {_key: 'k7'}, 'content', {_key: 'k3'}],
        nearest: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k5'},
            'children',
            {_key: 'k6'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.text',
        path: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k5'},
          'children',
          {_key: 'k6'},
        ],
        offset: 0,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [{_key: 'k8'}, 'content', {_key: 'k7'}, 'content', {_key: 'k5'}],
        nearest: {
          path: [
            {_key: 'k8'},
            'content',
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 0,
        },
      },
    ])
  })

  test('recognizes root end delete-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-end-delete-after.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('recognizes container end delete-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'container-end-delete-after.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
    })
  })

  test('recognizes nested end delete-after', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-end-delete-after.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 0,
      }),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 0,
    })
  })

  test('keeps the inline object selected through root Enter undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'root-inline-enter-undo.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(change, {
        anchor: {path: [{_key: 'k7'}, 'children', {_key: 'k2'}], offset: 0},
        focus: {path: [{_key: 'k7'}, 'children', {_key: 'k3'}], offset: 0},
      }),
    ).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k2'}], offset: 0},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 0},
    })
    expect(change).toEqual([
      {
        type: 'move.node',
        from: [{_key: 'k7'}, 'children', {_key: 'k2'}],
        to: [{_key: 'k0'}, 'children', {_key: 'k2'}],
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k7'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 3,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 0},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k7'}, 'children', {_key: 'k3'}],
          offset: 3,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 3},
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: 'k7'}, 'children', {_key: 'k3'}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 0},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k7'}, 'children', {_key: 'k3'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 0},
      },
      {
        type: 'remove.node',
        path: [{_key: 'k7'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 0},
      },
    ])
  })

  test('keeps the inline object selected through container Enter undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'container-inline-enter-undo.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(change, {
        anchor: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k2'},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      }),
    ).toEqual({
      anchor: {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k2'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      },
    })
    expect(change).toEqual([
      {
        type: 'move.node',
        from: [{_key: 'k5'}, 'content', {_key: 'k8'}, 'children', {_key: 'k2'}],
        to: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k2'}],
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 3,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: 'k5'}, 'content', {_key: 'k8'}, 'children', {_key: 'k3'}],
        nearest: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: 'k5'}, 'content', {_key: 'k8'}],
        nearest: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
    ])
  })

  test('keeps the inline object selected through nested Enter undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'nested-inline-enter-undo.json'),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(change, {
        anchor: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k9'},
            'children',
            {_key: 'k2'},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k9'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      }),
    ).toEqual({
      anchor: {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k2'},
        ],
        offset: 0,
      },
      focus: {
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        offset: 0,
      },
    })
    expect(change).toEqual([
      {
        type: 'move.node',
        from: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k9'},
          'children',
          {_key: 'k2'},
        ],
        to: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k2'},
        ],
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k9'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 3,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k9'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k9'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
          length: 0,
        },
        to: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k9'},
          'children',
          {_key: 'k3'},
        ],
        nearest: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: 'k6'}, 'content', {_key: 'k5'}, 'content', {_key: 'k9'}],
        nearest: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
    ])
  })

  test('recognizes the edit after a root clear', () => {
    const change = interpretChange(
      {
        value: [
          {
            _key: 'k0',
            _type: 'block',
            style: 'normal',
            markDefs: [],
            children: [{_key: 'k1', _type: 'span', marks: [], text: ''}],
          },
        ],
      },
      [
        {type: 'setIfMissing', path: [], value: [], origin: 'local'},
        {
          type: 'insert',
          path: [0],
          position: 'before',
          items: [
            {
              _key: 'k0',
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [{_key: 'k1', _type: 'span', marks: [], text: ''}],
            },
          ],
          origin: 'local',
        },
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
          value: '@@ -0,0 +1 @@\n+x\n',
          origin: 'local',
        },
      ],
    )
    expect(change).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
        length: 1,
      },
    ])
    expect(
      mapRange(change, {
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      }),
    ).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
    })
  })

  test('collapses deleted paste text in the surviving span at root', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-root-control-paste-after-undo.json',
        ),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [{_key: 'k0'}, 'children', {_key: 'k9'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
    ])
    expect(
      mapPoint(
        change,
        {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
        {affinity: 'forward'},
      ),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3})
    expect(
      mapPoint(
        change,
        {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
        {affinity: 'backward'},
      ),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3})
    expect(
      mapPoint(
        change,
        {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 6},
        {affinity: 'forward'},
      ),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3})
    expect(
      mapPoint(
        change,
        {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 6},
        {affinity: 'backward'},
      ),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3})
  })
  test('collapses deleted paste text in the surviving span at container', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-container-control-paste-after-undo.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k10'},
        ],
        nearest: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
    ])
    expect(
      mapPoint(
        change,
        {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
        {affinity: 'forward'},
      ),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 3,
    })
    expect(
      mapPoint(
        change,
        {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
        {affinity: 'backward'},
      ),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 3,
    })
    expect(
      mapPoint(
        change,
        {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
        {affinity: 'forward'},
      ),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 3,
    })
    expect(
      mapPoint(
        change,
        {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
        {affinity: 'backward'},
      ),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 3,
    })
  })
  test('collapses deleted paste text in the surviving span at nested', () => {
    const capture = JSON.parse(
      readFileSync(
        join(
          fixtures,
          'compositional',
          'fold-nested-control-paste-after-undo.json',
        ),
        'utf8',
      ),
    )
    const schema = compileSchema(capture.schemaDefinition)
    const containers = compileContainers(schema, calloutContainer)
    const change = interpretChange(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
        ],
        offset: 3,
        length: 3,
      },
      {
        type: 'remove.node',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k11'},
        ],
        nearest: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
      },
    ])
    expect(
      mapPoint(
        change,
        {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
        {affinity: 'forward'},
      ),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 3,
    })
    expect(
      mapPoint(
        change,
        {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
        {affinity: 'backward'},
      ),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 3,
    })
    expect(
      mapPoint(
        change,
        {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
        {affinity: 'forward'},
      ),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 3,
    })
    expect(
      mapPoint(
        change,
        {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 6,
        },
        {affinity: 'backward'},
      ),
    ).toEqual({
      path: [
        {_key: 'k6'},
        'content',
        {_key: 'k5'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 3,
    })
  })

  test('follows cut-undo text into the surviving destination at root', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-root-cut-undo.json'),
        'utf8',
      ),
    )
    const change = interpretChange(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapPoint(
        change,
        {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        {affinity: 'forward'},
      ),
    ).toEqual({path: [{_key: 'k5'}, 'children', {_key: 'k6'}], offset: 3})
    expect(
      mapPoint(
        change,
        {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        {affinity: 'backward'},
      ),
    ).toEqual({path: [{_key: 'k5'}, 'children', {_key: 'k6'}], offset: 3})
  })
})

describe('containers', () => {
  test('maps a point inside a declared container when containers are passed', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [
            {
              name: 'content',
              type: 'array',
              of: [{type: 'block'}],
            },
          ],
        },
      ],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
    ])
    const value: Array<PortableTextBlock> = [
      {
        _key: calloutKey,
        _type: 'callout',
        content: [
          {
            _key: blockKey,
            _type: 'block',
            children: [{_key: spanKey, _type: 'span', marks: [], text: 'foo'}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const spanPath = [
      {_key: calloutKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    const patches: Array<Patch> = [
      {
        type: 'diffMatchPatch',
        path: [...spanPath, 'text'],
        value: '@@ -1,3 +1,7 @@\n+bar \n foo\n',
      },
    ]
    const steps = interpretChange({value, schema, containers}, patches)

    expect(steps).toEqual([
      {
        type: 'insert.text',
        path: spanPath,
        offset: 0,
        length: 4,
      },
    ])
    expect(mapPoint(steps, {path: spanPath, offset: 3})).toEqual({
      path: spanPath,
      offset: 7,
    })
  })

  test('treats a change inside a container as outside readable content without containers', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [
            {
              name: 'content',
              type: 'array',
              of: [{type: 'block'}],
            },
          ],
        },
      ],
    })
    const value: Array<PortableTextBlock> = [
      {
        _key: calloutKey,
        _type: 'callout',
        content: [
          {
            _key: blockKey,
            _type: 'block',
            children: [{_key: spanKey, _type: 'span', marks: [], text: 'foo'}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const spanPath = [
      {_key: calloutKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    const patches: Array<Patch> = [
      {
        type: 'diffMatchPatch',
        path: [...spanPath, 'text'],
        value: '@@ -1,3 +1,7 @@\n+bar \n foo\n',
      },
    ]
    const steps = interpretChange({value, schema}, patches)

    expect(steps).toEqual(undefined)
    expect(mapPoint(steps, {path: spanPath, offset: 3})).toEqual(null)
  })

  test('does not read nested content behind an object field on the way to content', () => {
    const keyGenerator = createTestKeyGenerator()
    const faqKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'faq',
          fields: [{name: 'details', type: 'object'}],
        },
      ],
    })
    const containers = compileContainers(schema, [])
    const value: Array<PortableTextBlock> = [
      {
        _key: faqKey,
        _type: 'faq',
        details: {
          body: [
            {
              _key: blockKey,
              _type: 'block',
              children: [
                {_key: spanKey, _type: 'span', marks: [], text: 'foo'},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      },
    ]
    const spanPath = [
      {_key: faqKey},
      'details',
      'body',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    const patches: Array<Patch> = [
      {
        type: 'diffMatchPatch',
        path: [...spanPath, 'text'],
        value: '@@ -1,3 +1,7 @@\n+bar \n foo\n',
      },
    ]
    const steps = interpretChange({value, schema, containers}, patches)

    expect(steps).toEqual(undefined)
    expect(mapPoint(steps, {path: spanPath, offset: 3})).toEqual(null)
  })

  test('does not read a second array field on a declared container type', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [
            {name: 'content', type: 'array', of: [{type: 'block'}]},
            {name: 'notes', type: 'array', of: [{type: 'block'}]},
          ],
        },
      ],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
    ])
    const value: Array<PortableTextBlock> = [
      {
        _key: calloutKey,
        _type: 'callout',
        content: [],
        notes: [
          {
            _key: blockKey,
            _type: 'block',
            children: [{_key: spanKey, _type: 'span', marks: [], text: 'foo'}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const spanPath = [
      {_key: calloutKey},
      'notes',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    const patches: Array<Patch> = [
      {
        type: 'diffMatchPatch',
        path: [...spanPath, 'text'],
        value: '@@ -1,3 +1,7 @@\n+bar \n foo\n',
      },
    ]
    const steps = interpretChange({value, schema, containers}, patches)

    expect(steps).toEqual(undefined)
    expect(mapPoint(steps, {path: spanPath, offset: 3})).toEqual(null)
  })

  test('does not pick a nearest span inside an undeclared container', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const nestedBlockKey = keyGenerator()
    const nestedSpanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    })
    const value: Array<PortableTextBlock> = [
      {
        _key: blockKey,
        _type: 'block',
        children: [{_key: spanKey, _type: 'span', marks: [], text: 'foo'}],
        markDefs: [],
        style: 'normal',
      },
      {
        _key: calloutKey,
        _type: 'callout',
        content: [
          {
            _key: nestedBlockKey,
            _type: 'block',
            children: [
              {_key: nestedSpanKey, _type: 'span', marks: [], text: 'bar'},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const steps = interpretChange({value, schema}, [
      {type: 'unset', path: [{_key: blockKey}]},
    ])

    expect(steps).toEqual([
      {
        type: 'remove.node',
        path: [{_key: blockKey}],
        nearest: null,
      },
    ])
  })

  test('does not carry a removed inline object into an inserted block object', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const inlineKey = keyGenerator()
    const objectKey = keyGenerator()
    const schema = compileSchema({
      inlineObjects: [{name: 'stock'}],
      blockObjects: [{name: 'image'}],
    })
    const inlineObject = {_key: inlineKey, _type: 'stock'}
    const value: Array<PortableTextBlock> = [
      {
        _key: blockKey,
        _type: 'block',
        children: [
          {_key: spanKey, _type: 'span', marks: [], text: 'foo'},
          inlineObject,
        ],
        markDefs: [],
        style: 'normal',
      },
    ]
    const steps = interpretChange({value, schema}, [
      {
        type: 'insert',
        path: [{_key: blockKey}],
        position: 'after',
        items: [{_key: objectKey, _type: 'image', children: [inlineObject]}],
      },
      {type: 'unset', path: [{_key: blockKey}, 'children', {_key: inlineKey}]},
    ])

    expect(steps).toEqual([
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: inlineKey}],
          offset: 0,
          length: 0,
        },
        to: {path: [{_key: blockKey}, 'children', {_key: spanKey}], offset: 3},
      },
    ])
    expect(
      mapPoint(steps, {
        path: [{_key: objectKey}, 'children', {_key: inlineKey}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: objectKey}, 'children', {_key: inlineKey}],
      offset: 0,
    })
  })

  test('moves an inline object into a split-off block that is rekeyed later in the change', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const inlineKey = keyGenerator()
    const tailKey = keyGenerator()
    const splitKey = keyGenerator()
    const rekeyedKey = keyGenerator()
    const schema = compileSchema({inlineObjects: [{name: 'stock'}]})
    const inlineObject = {_key: inlineKey, _type: 'stock'}
    const tail = {_key: tailKey, _type: 'span', marks: [], text: 'bar'}
    const value: Array<PortableTextBlock> = [
      {
        _key: blockKey,
        _type: 'block',
        children: [
          {_key: spanKey, _type: 'span', marks: [], text: 'foo'},
          inlineObject,
          tail,
        ],
        markDefs: [],
        style: 'normal',
      },
    ]
    const steps = interpretChange({value, schema}, [
      {type: 'unset', path: [{_key: blockKey}, 'children', {_key: inlineKey}]},
      {type: 'unset', path: [{_key: blockKey}, 'children', {_key: tailKey}]},
      {
        type: 'insert',
        path: [{_key: blockKey}],
        position: 'after',
        items: [
          {
            _key: splitKey,
            _type: 'block',
            children: [inlineObject, tail],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
      {type: 'set', path: [{_key: splitKey}, '_key'], value: rekeyedKey},
    ])

    expect(
      mapPoint(steps, {
        path: [{_key: blockKey}, 'children', {_key: inlineKey}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: rekeyedKey}, 'children', {_key: inlineKey}],
      offset: 0,
    })
  })
})

describe('a set or unset of a span text', () => {
  test('clamps an offset past the end of a shorter text', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        value: 'ab',
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        length: 9,
      },
      {
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        length: 2,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 5,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 2,
    })
  })

  test('removes only the changed part when the new text keeps a common prefix', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        value: 'foo',
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 3,
        length: 6,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 6,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 3,
    })
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 2,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 2,
    })
  })

  test('removes only the changed part when the new text keeps a common suffix', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        value: 'baz',
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        length: 6,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 7,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 1,
    })
  })

  test('inserts the added part when the new text is longer', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        value: 'foobar',
      },
    ])

    expect(change).toEqual([
      {
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 3,
        length: 3,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 2,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 2,
    })
  })

  test('returns no steps for a set to the same text', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        value: 'foo',
      },
    ])

    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 2,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 2,
    })
  })

  test('leaves a point in another span where it is', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const otherSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
          {_type: 'span', _key: otherSpanKey, text: 'qux', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: otherSpanKey}, 'text'],
        value: 'ab',
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: otherSpanKey}],
        offset: 0,
        length: 3,
      },
      {
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: otherSpanKey}],
        offset: 0,
        length: 2,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 5,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 5,
    })
  })

  test('collapses the offset to zero when the text is set to null', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        // @ts-expect-error `JSONValue` leaves out `null`, which a `set` on the wire can carry.
        value: null,
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        length: 5,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 4,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 0,
    })
  })

  test('collapses the offset to zero when the text is unset', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'unset',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        length: 5,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 4,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 0,
    })
  })

  test('returns no steps for an unset of an already empty text', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'unset',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
      },
    ])

    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 0,
    })
  })

  test('clamps a span text set inside a container', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
    ])
    const base = [
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
            ],
          },
        ],
      },
    ]
    const change = interpretChange({schema, containers, value: base}, [
      {
        type: 'set',
        path: [
          {_key: calloutKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
          'text',
        ],
        value: 'foo',
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: calloutKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
        ],
        offset: 3,
        length: 6,
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: calloutKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
        ],
        offset: 6,
      }),
    ).toEqual({
      path: [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ],
      offset: 3,
    })
  })

  test('replaces a whole emoji when only its trailing half is shared', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'x😀', marks: []}],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        value: 'y𐈀',
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        length: 3,
      },
      {
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        length: 3,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 3,
    })
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 3,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 3,
    })
  })

  test('replaces a whole emoji when the longer text shares only its trailing half', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: '😀', marks: []}],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        value: 'a𐈀',
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        length: 2,
      },
      {
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        length: 3,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 3,
    })
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 2,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 3,
    })
  })
})

describe('a set of a block children', () => {
  test('remaps a point through a text-preserving replacement', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const firstNewSpanKey = keyGenerator()
    const secondNewSpanKey = keyGenerator()
    const thirdNewSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: firstNewSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondNewSpanKey, text: 'bar', marks: []},
          {_type: 'span', _key: thirdNewSpanKey, text: 'baz', marks: []},
        ],
      },
    ])

    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          length: 0,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: firstNewSpanKey}],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          length: 3,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: firstNewSpanKey}],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
          length: 0,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: firstNewSpanKey}],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
          length: 3,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: secondNewSpanKey}],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
          length: 0,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: secondNewSpanKey}],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
          length: 3,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: thirdNewSpanKey}],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 9,
          length: 0,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: thirdNewSpanKey}],
          offset: 3,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        nearest: null,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 5,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: secondNewSpanKey}],
      offset: 2,
    })
  })

  test('lands a boundary offset at the end of the earlier span', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const firstNewSpanKey = keyGenerator()
    const secondNewSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: firstNewSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondNewSpanKey, text: 'barbaz', marks: []},
        ],
      },
    ])

    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 3,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: firstNewSpanKey}],
      offset: 3,
    })
  })

  test('gives inline objects no width on either side', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const inlineKey = keyGenerator()
    const otherSpanKey = keyGenerator()
    const firstNewSpanKey = keyGenerator()
    const secondNewSpanKey = keyGenerator()
    const thirdNewSpanKey = keyGenerator()
    const schema = compileSchema({inlineObjects: [{name: 'stock-ticker'}]})
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foo', marks: []},
          {_type: 'stock-ticker', _key: inlineKey},
          {_type: 'span', _key: otherSpanKey, text: 'bar', marks: []},
        ],
      },
    ]
    const change = interpretChange({schema, value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: firstNewSpanKey, text: 'foo', marks: []},
          {_type: 'stock-ticker', _key: secondNewSpanKey},
          {_type: 'span', _key: thirdNewSpanKey, text: 'bar', marks: []},
        ],
      },
    ])

    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: otherSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: thirdNewSpanKey}],
      offset: 1,
    })
  })

  test('clamps a surviving span that shrank', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 3,
        length: 6,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 6,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 3,
    })
  })

  test('keeps a surviving span that only moved', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const inlineKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foo', marks: []},
          {_type: 'span', _key: inlineKey, text: 'bar', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: newSpanKey, text: 'bar', marks: []},
          {_type: 'span', _key: spanKey, text: 'foo', marks: []},
        ],
      },
    ])

    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 2,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 2,
    })
  })

  test('never clamps a text block that carries its own text field', () => {
    const keyGenerator = createTestKeyGenerator()
    const sectionKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema({
      block: {fields: [{name: 'text', type: 'string'}]},
      blockObjects: [
        {
          name: 'section',
          fields: [{name: 'children', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'section', arrayField: 'children'},
    ])
    const base = [
      {
        _type: 'section',
        _key: sectionKey,
        children: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            text: 'foobarbaz',
            children: [
              {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
            ],
          },
        ],
      },
    ]
    const change = interpretChange({schema, containers, value: base}, [
      {
        type: 'set',
        path: [{_key: sectionKey}, 'children'],
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            text: '',
            children: [
              {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
            ],
          },
        ],
      },
    ])

    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: sectionKey}, 'children', {_key: blockKey}],
        offset: 3,
      }),
    ).toEqual({
      path: [{_key: sectionKey}, 'children', {_key: blockKey}],
      offset: 3,
    })
  })

  test('leaves a point in another block where it is', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const otherBlockKey = keyGenerator()
    const otherSpanKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
        ],
      },
      {
        _type: 'block',
        _key: otherBlockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: otherSpanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: newSpanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ])

    expect(
      mapPoint(change, {
        path: [{_key: otherBlockKey}, 'children', {_key: otherSpanKey}],
        offset: 5,
      }),
    ).toEqual({
      path: [{_key: otherBlockKey}, 'children', {_key: otherSpanKey}],
      offset: 5,
    })
  })

  test('removes a dropped span with no continuation to the end of the previous span', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const thirdSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
          {_type: 'span', _key: thirdSpanKey, text: 'baz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: thirdSpanKey, text: 'baz', marks: []},
        ],
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        nearest: {
          path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
          offset: 3,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
      offset: 3,
    })
  })

  test('maps a dropped last span to the end of the previous one', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [{_type: 'span', _key: firstSpanKey, text: 'foo', marks: []}],
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        nearest: {
          path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
          offset: 3,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
      offset: 3,
    })
  })

  test('maps a dropped span whose text continues in a merged span', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const thirdSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'bar', marks: ['strong']},
          {_type: 'span', _key: thirdSpanKey, text: 'baz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: firstSpanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ])

    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
      offset: 4,
    })
  })

  test('remaps span points of a text block nested in a container', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const firstNewSpanKey = keyGenerator()
    const secondNewSpanKey = keyGenerator()
    const thirdNewSpanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
    ])
    const base = [
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
            ],
          },
        ],
      },
    ]
    const change = interpretChange({schema, containers, value: base}, [
      {
        type: 'set',
        path: [{_key: calloutKey}, 'content', {_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: firstNewSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondNewSpanKey, text: 'bar', marks: []},
          {_type: 'span', _key: thirdNewSpanKey, text: 'baz', marks: []},
        ],
      },
    ])

    expect(
      mapPoint(change, {
        path: [
          {_key: calloutKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
        ],
        offset: 5,
      }),
    ).toEqual({
      path: [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: secondNewSpanKey},
      ],
      offset: 2,
    })
  })

  test('never offset-maps a point that addresses the block itself', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: newSpanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ])

    expect(mapPoint(change, {path: [{_key: blockKey}], offset: 5})).toEqual({
      path: [{_key: blockKey}],
      offset: 5,
    })
  })

  test('maps container blocks in a field named children like dropped nodes, not offsets', () => {
    const keyGenerator = createTestKeyGenerator()
    const sectionKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const otherBlockKey = keyGenerator()
    const otherSpanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'section',
          fields: [{name: 'children', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'section', arrayField: 'children'},
    ])
    const base = [
      {
        _type: 'section',
        _key: sectionKey,
        children: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          },
          {
            _type: 'block',
            _key: otherBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: otherSpanKey, text: 'bar', marks: []},
            ],
          },
        ],
      },
    ]
    const change = interpretChange({schema, containers, value: base}, [
      {
        type: 'set',
        path: [{_key: sectionKey}, 'children'],
        value: [
          {
            _type: 'block',
            _key: otherBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: otherSpanKey, text: 'bar', marks: []},
            ],
          },
        ],
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: sectionKey}, 'children', {_key: blockKey}],
        nearest: {
          path: [
            {_key: sectionKey},
            'children',
            {_key: otherBlockKey},
            'children',
            {_key: otherSpanKey},
          ],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: sectionKey},
          'children',
          {_key: blockKey},
          'children',
          {_key: spanKey},
        ],
        offset: 2,
      }),
    ).toEqual({
      path: [
        {_key: sectionKey},
        'children',
        {_key: otherBlockKey},
        'children',
        {_key: otherSpanKey},
      ],
      offset: 0,
    })
  })

  test('hands the only offset of an empty span to the empty span replacing it', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [{_type: 'span', _key: newSpanKey, text: '', marks: []}],
      },
    ])

    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          length: 0,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: newSpanKey}],
          offset: 0,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        nearest: null,
      },
    ])
    expect(
      mapPoint(
        change,
        {path: [{_key: blockKey}, 'children', {_key: spanKey}], offset: 0},
        {affinity: 'forward'},
      ),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: newSpanKey}],
      offset: 0,
    })
    expect(
      mapPoint(
        change,
        {path: [{_key: blockKey}, 'children', {_key: spanKey}], offset: 0},
        {affinity: 'backward'},
      ),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: newSpanKey}],
      offset: 0,
    })
  })

  test('reads a children replacement in a container whose array field is named text', () => {
    const keyGenerator = createTestKeyGenerator()
    const noteKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const newBlockKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'note',
          fields: [{name: 'text', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'note', arrayField: 'text'},
    ])
    const change = interpretChange(
      {
        schema,
        containers,
        value: [
          {
            _type: 'note',
            _key: noteKey,
            text: [
              {
                _type: 'block',
                _key: blockKey,
                style: 'normal',
                markDefs: [],
                children: [
                  {_type: 'span', _key: spanKey, text: 'foo', marks: []},
                ],
              },
            ],
          },
        ],
      },
      [
        {
          type: 'set',
          path: [{_key: noteKey}, 'text'],
          value: [
            {
              _type: 'block',
              _key: newBlockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: newSpanKey, text: 'foo', marks: []},
              ],
            },
          ],
        },
      ],
    )

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: noteKey}, 'text', {_key: blockKey}],
        nearest: null,
      },
    ])
  })

  test('hands the only offset of an empty span to the span whose text now covers it', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooKey = keyGenerator()
    const emptyKey = keyGenerator()
    const barKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: fooKey, text: 'foo', marks: []},
          {_type: 'span', _key: emptyKey, text: '', marks: []},
          {_type: 'span', _key: barKey, text: 'bar', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [{_type: 'span', _key: newSpanKey, text: 'foobar', marks: []}],
      },
    ])

    expect(
      mapPoint(
        change,
        {path: [{_key: blockKey}, 'children', {_key: emptyKey}], offset: 0},
        {affinity: 'forward'},
      ),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: newSpanKey}],
      offset: 3,
    })
    expect(
      mapPoint(
        change,
        {path: [{_key: blockKey}, 'children', {_key: emptyKey}], offset: 0},
        {affinity: 'backward'},
      ),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: newSpanKey}],
      offset: 3,
    })
  })

  test('remaps past an empty span the replacement puts in front', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const emptySpanKey = keyGenerator()
    const firstNewSpanKey = keyGenerator()
    const secondNewSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foobar', marks: []}],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: emptySpanKey, text: '', marks: []},
          {_type: 'span', _key: firstNewSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondNewSpanKey, text: 'bar', marks: []},
        ],
      },
    ])

    expect(change).toEqual([
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          length: 0,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: firstNewSpanKey}],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          length: 3,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: firstNewSpanKey}],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
          length: 0,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: firstNewSpanKey}],
          offset: 3,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
          length: 3,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: secondNewSpanKey}],
          offset: 0,
        },
      },
      {
        type: 'move.text',
        from: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
          length: 0,
        },
        to: {
          path: [{_key: blockKey}, 'children', {_key: secondNewSpanKey}],
          offset: 3,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        nearest: null,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: firstNewSpanKey}],
      offset: 1,
    })
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 6,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: secondNewSpanKey}],
      offset: 3,
    })
  })

  test('reads each key a bounded number of times however many spans a replacement drops', () => {
    const counts = [200, 400, 800].map((spanCount) => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      let reads = 0
      const children = Array.from(
        {length: spanCount},
        () =>
          new Proxy(
            {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
            {
              get(target, property, receiver) {
                if (property === '_key') {
                  reads++
                }
                return Reflect.get(target, property, receiver)
              },
            },
          ),
      )
      const change = interpretChange(
        {
          value: [
            {
              _type: 'block',
              _key: blockKey,
              style: 'normal',
              markDefs: [],
              children,
            },
          ],
        },
        [
          {
            type: 'set',
            path: [{_key: blockKey}, 'children'],
            value: children.filter((_, index) => index % 2 === 0),
          },
        ],
      )

      expect(change?.length).toEqual(spanCount / 2)
      return reads / spanCount
    })

    expect(counts.map((perSpan) => perSpan < 20)).toEqual([true, true, true])
  })
})

describe('a set that drops a node', () => {
  test('moves a point in a dropped first root block to the start of the next block', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const foo = {
      _type: 'block',
      _key: fooBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
    }
    const bar = {
      _type: 'block',
      _key: barBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
    }
    const baz = {
      _type: 'block',
      _key: bazBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: bazSpanKey, text: 'baz', marks: []}],
    }
    const base = [foo, bar, baz]
    const change = interpretChange({value: base}, [
      {type: 'set', path: [], value: [bar, baz]},
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: fooBlockKey}],
        nearest: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      }),
    ).toEqual({
      path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
      offset: 0,
    })
  })

  test('moves a point in a dropped last root block to the end of the previous block', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const foo = {
      _type: 'block',
      _key: fooBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
    }
    const bar = {
      _type: 'block',
      _key: barBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
    }
    const baz = {
      _type: 'block',
      _key: bazBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: bazSpanKey, text: 'baz', marks: []}],
    }
    const base = [foo, bar, baz]
    const change = interpretChange({value: base}, [
      {type: 'set', path: [], value: [foo, bar]},
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: bazBlockKey}],
        nearest: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 3,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: bazBlockKey}, 'children', {_key: bazSpanKey}],
        offset: 2,
      }),
    ).toEqual({
      path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
      offset: 3,
    })
  })

  test('skips siblings the same set drops when picking the nearest span', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const foo = {
      _type: 'block',
      _key: fooBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
    }
    const bar = {
      _type: 'block',
      _key: barBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
    }
    const baz = {
      _type: 'block',
      _key: bazBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: bazSpanKey, text: 'baz', marks: []}],
    }
    const base = [foo, bar, baz]
    const change = interpretChange({value: base}, [
      {type: 'set', path: [], value: [foo]},
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: barBlockKey}],
        nearest: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
      },
      {
        type: 'remove.node',
        path: [{_key: bazBlockKey}],
        nearest: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
      offset: 3,
    })
  })

  test('moves a point out of the first two dropped blocks to the start of the block after them', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const foo = {
      _type: 'block',
      _key: fooBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
    }
    const bar = {
      _type: 'block',
      _key: barBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
    }
    const baz = {
      _type: 'block',
      _key: bazBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: bazSpanKey, text: 'baz', marks: []}],
    }
    const base = [foo, bar, baz]
    const change = interpretChange({value: base}, [
      {type: 'set', path: [], value: [baz]},
    ])

    expect(
      mapPoint(change, {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: bazBlockKey}, 'children', {_key: bazSpanKey}],
      offset: 0,
    })
  })

  test('maps every point to null when a root set replaces every block key', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const firstNewBlockKey = keyGenerator()
    const firstNewSpanKey = keyGenerator()
    const secondNewBlockKey = keyGenerator()
    const secondNewSpanKey = keyGenerator()
    const foo = {
      _type: 'block',
      _key: fooBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
    }
    const bar = {
      _type: 'block',
      _key: barBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
    }
    const base = [foo, bar]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [],
        value: [
          {
            _type: 'block',
            _key: firstNewBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: firstNewSpanKey, text: 'new1', marks: []},
            ],
          },
          {
            _type: 'block',
            _key: secondNewBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: secondNewSpanKey, text: 'new2', marks: []},
            ],
          },
        ],
      },
    ])

    expect(change).toEqual([
      {type: 'remove.node', path: [{_key: fooBlockKey}], nearest: null},
      {type: 'remove.node', path: [{_key: barBlockKey}], nearest: null},
    ])
    expect(
      mapPoint(change, {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 1,
      }),
    ).toEqual(null)
  })

  test('moves a point out of a block a container field set drops', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
    ])
    const foo = {
      _type: 'block',
      _key: fooBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
    }
    const bar = {
      _type: 'block',
      _key: barBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
    }
    const base = [{_type: 'callout', _key: calloutKey, content: [foo, bar]}]
    const change = interpretChange({schema, containers, value: base}, [
      {type: 'set', path: [{_key: calloutKey}, 'content'], value: [bar]},
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: calloutKey}, 'content', {_key: fooBlockKey}],
        nearest: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: barBlockKey},
            'children',
            {_key: barSpanKey},
          ],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: calloutKey},
          'content',
          {_key: fooBlockKey},
          'children',
          {_key: fooSpanKey},
        ],
        offset: 2,
      }),
    ).toEqual({
      path: [
        {_key: calloutKey},
        'content',
        {_key: barBlockKey},
        'children',
        {_key: barSpanKey},
      ],
      offset: 0,
    })
  })

  test('moves a point out of a block a table cell set drops', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const schema = compileSchema({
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
                              of: [{type: 'block'}],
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
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'table', arrayField: 'rows'},
      {kind: 'container', type: 'row', arrayField: 'cells'},
      {kind: 'container', type: 'cell', arrayField: 'content'},
    ])
    const foo = {
      _type: 'block',
      _key: fooBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
    }
    const bar = {
      _type: 'block',
      _key: barBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
    }
    const cellPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      'content',
    ]
    const base = [
      {
        _type: 'table',
        _key: tableKey,
        rows: [
          {
            _type: 'row',
            _key: rowKey,
            cells: [{_type: 'cell', _key: cellKey, content: [foo, bar]}],
          },
        ],
      },
    ]
    const change = interpretChange({schema, containers, value: base}, [
      {type: 'set', path: cellPath, value: [bar]},
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [...cellPath, {_key: fooBlockKey}],
        nearest: {
          path: [
            ...cellPath,
            {_key: barBlockKey},
            'children',
            {_key: barSpanKey},
          ],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          ...cellPath,
          {_key: fooBlockKey},
          'children',
          {_key: fooSpanKey},
        ],
        offset: 2,
      }),
    ).toEqual({
      path: [...cellPath, {_key: barBlockKey}, 'children', {_key: barSpanKey}],
      offset: 0,
    })
  })

  test('moves a point out of a span a block set drops', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const thirdSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'bar', marks: ['strong']},
          {_type: 'span', _key: thirdSpanKey, text: 'baz', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}],
        value: {
          _type: 'block',
          _key: blockKey,
          style: 'normal',
          markDefs: [],
          children: [
            {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
            {_type: 'span', _key: thirdSpanKey, text: 'baz', marks: []},
          ],
        },
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        nearest: {
          path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
          offset: 3,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
      offset: 3,
    })
  })

  test('moves a point out of a span a root set drops while keeping the block key', () => {
    const keyGenerator = createTestKeyGenerator()
    const otherBlockKey = keyGenerator()
    const otherSpanKey = keyGenerator()
    const blockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const thirdSpanKey = keyGenerator()
    const second = {
      _type: 'block',
      _key: otherBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: otherSpanKey, text: 'qux', marks: []}],
    }
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'bar', marks: ['strong']},
          {_type: 'span', _key: thirdSpanKey, text: 'baz', marks: []},
        ],
      },
      second,
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [],
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              {_type: 'span', _key: thirdSpanKey, text: 'baz', marks: []},
            ],
          },
          second,
        ],
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        nearest: {
          path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
          offset: 3,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
      offset: 3,
    })
  })

  test('keeps the surviving end of a forward range whose anchor block the set drops', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const newBlockKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const foo = {
      _type: 'block',
      _key: fooBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
    }
    const bar = {
      _type: 'block',
      _key: barBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
    }
    const baz = {
      _type: 'block',
      _key: bazBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: bazSpanKey, text: 'baz', marks: []}],
    }
    const base = [foo, bar, baz]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [],
        value: [
          {
            _type: 'block',
            _key: newBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: newSpanKey, text: 'new', marks: []},
            ],
          },
          bar,
          baz,
        ],
      },
    ])

    expect(
      mapRange(change, {
        anchor: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: bazBlockKey}, 'children', {_key: bazSpanKey}],
          offset: 2,
        },
        backward: false,
      }),
    ).toEqual({
      anchor: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: bazBlockKey}, 'children', {_key: bazSpanKey}],
        offset: 2,
      },
      backward: false,
    })
  })

  test('keeps the surviving end of a backward range whose focus block the set drops', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const newBlockKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const foo = {
      _type: 'block',
      _key: fooBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
    }
    const bar = {
      _type: 'block',
      _key: barBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
    }
    const baz = {
      _type: 'block',
      _key: bazBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: bazSpanKey, text: 'baz', marks: []}],
    }
    const base = [foo, bar, baz]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [],
        value: [
          {
            _type: 'block',
            _key: newBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: newSpanKey, text: 'new', marks: []},
            ],
          },
          bar,
          baz,
        ],
      },
    ])

    expect(
      mapRange(change, {
        anchor: {
          path: [{_key: bazBlockKey}, 'children', {_key: bazSpanKey}],
          offset: 2,
        },
        focus: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 1,
        },
        backward: true,
      }),
    ).toEqual({
      anchor: {
        path: [{_key: bazBlockKey}, 'children', {_key: bazSpanKey}],
        offset: 2,
      },
      focus: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 0,
      },
      backward: true,
    })
  })

  test('returns no steps for a set that drops nothing', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const foo = {
      _type: 'block',
      _key: fooBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
    }
    const bar = {
      _type: 'block',
      _key: barBlockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
    }
    const base = [foo, bar]
    const change = interpretChange({value: base}, [
      {type: 'set', path: [], value: [bar, foo]},
    ])

    expect(change).toEqual([])
    expect(
      mapPoint(change, {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
      offset: 1,
    })
  })

  test('moves a point out of a span a set turns its block into a leaf object over', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const nextBlockKey = keyGenerator()
    const nextSpanKey = keyGenerator()
    const schema = compileSchema({blockObjects: [{name: 'image', fields: []}]})
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      },
      {
        _type: 'block',
        _key: nextBlockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: nextSpanKey, text: 'bar', marks: []}],
      },
    ]
    const change = interpretChange({schema, value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}],
        value: {_type: 'image', _key: blockKey},
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        nearest: {
          path: [{_key: nextBlockKey}, 'children', {_key: nextSpanKey}],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: nextBlockKey}, 'children', {_key: nextSpanKey}],
      offset: 0,
    })
    expect(
      interpretChange({schema, value: base}, [
        {type: 'unset', path: [{_key: blockKey}, 'children', {_key: spanKey}]},
      ]),
    ).toEqual(change)
  })
})

describe('a set of a _key outside a text block', () => {
  test('renames a table cell on the points inside it', () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const newCellKey = keyGenerator()
    const schema = compileSchema({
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
                              of: [{type: 'block'}],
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
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'table', arrayField: 'rows'},
      {kind: 'container', type: 'row', arrayField: 'cells'},
      {kind: 'container', type: 'cell', arrayField: 'content'},
    ])
    const base = [
      {
        _type: 'table',
        _key: tableKey,
        rows: [
          {
            _type: 'row',
            _key: rowKey,
            cells: [
              {
                _type: 'cell',
                _key: cellKey,
                content: [
                  {
                    _type: 'block',
                    _key: blockKey,
                    style: 'normal',
                    markDefs: [],
                    children: [
                      {
                        _type: 'span',
                        _key: spanKey,
                        text: 'foobarbaz',
                        marks: [],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ]
    const change = interpretChange({schema, containers, value: base}, [
      {
        type: 'set',
        path: [
          {_key: tableKey},
          'rows',
          {_key: rowKey},
          'cells',
          {_key: cellKey},
          '_key',
        ],
        value: newCellKey,
      },
    ])

    expect(change).toEqual([
      {
        type: 'set.key',
        path: [
          {_key: tableKey},
          'rows',
          {_key: rowKey},
          'cells',
          {_key: cellKey},
        ],
        newKey: newCellKey,
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: tableKey},
          'rows',
          {_key: rowKey},
          'cells',
          {_key: cellKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
        ],
        offset: 3,
      }),
    ).toEqual({
      path: [
        {_key: tableKey},
        'rows',
        {_key: rowKey},
        'cells',
        {_key: newCellKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ],
      offset: 3,
    })
  })

  test('reads no rename of a root node to an empty key or to a sibling key', () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const otherImageKey = keyGenerator()
    const schema = compileSchema({blockObjects: [{name: 'image', fields: []}]})
    const base = [
      {_type: 'image', _key: imageKey},
      {_type: 'image', _key: otherImageKey},
    ]

    expect(
      interpretChange({schema, value: base}, [
        {type: 'set', path: [{_key: imageKey}, '_key'], value: ''},
      ]),
    ).toEqual(undefined)
    expect(
      interpretChange({schema, value: base}, [
        {type: 'set', path: [{_key: imageKey}, '_key'], value: otherImageKey},
      ]),
    ).toEqual(undefined)
  })

  test('reads no rename of a table cell to an empty key or to a sibling key', () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const otherCellKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const otherBlockKey = keyGenerator()
    const otherSpanKey = keyGenerator()
    const schema = compileSchema({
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
                              of: [{type: 'block'}],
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
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'table', arrayField: 'rows'},
      {kind: 'container', type: 'row', arrayField: 'cells'},
      {kind: 'container', type: 'cell', arrayField: 'content'},
    ])
    const base = [
      {
        _type: 'table',
        _key: tableKey,
        rows: [
          {
            _type: 'row',
            _key: rowKey,
            cells: [
              {
                _type: 'cell',
                _key: cellKey,
                content: [
                  {
                    _type: 'block',
                    _key: blockKey,
                    style: 'normal',
                    markDefs: [],
                    children: [
                      {_type: 'span', _key: spanKey, text: 'foo', marks: []},
                    ],
                  },
                ],
              },
              {
                _type: 'cell',
                _key: otherCellKey,
                content: [
                  {
                    _type: 'block',
                    _key: otherBlockKey,
                    style: 'normal',
                    markDefs: [],
                    children: [
                      {
                        _type: 'span',
                        _key: otherSpanKey,
                        text: 'bar',
                        marks: [],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ]
    const cellPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      '_key',
    ]

    expect(
      interpretChange({schema, containers, value: base}, [
        {type: 'set', path: cellPath, value: ''},
      ]),
    ).toEqual(undefined)
    expect(
      interpretChange({schema, containers, value: base}, [
        {type: 'set', path: cellPath, value: otherCellKey},
      ]),
    ).toEqual(undefined)
  })
})

describe('several replacements in one change', () => {
  test('reads two span text sets against each other', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: firstSpanKey}, 'text'],
        value: 'fo',
      },
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}, 'text'],
        value: 'barbaz',
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
        offset: 2,
        length: 1,
      },
      {
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        offset: 3,
        length: 3,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
        offset: 3,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
      offset: 2,
    })
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        offset: 3,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
      offset: 6,
    })
  })

  test('reads a text set on the span a children replacement before it keeps', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
        ],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [{_type: 'span', _key: firstSpanKey, text: 'foo', marks: []}],
      },
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: firstSpanKey}, 'text'],
        value: 'f',
      },
    ])

    expect(change).toEqual([
      {
        type: 'remove.node',
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        nearest: {
          path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
          offset: 3,
        },
      },
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
        offset: 1,
        length: 2,
      },
    ])
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
        offset: 1,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
      offset: 1,
    })
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
        offset: 3,
      }),
    ).toEqual({
      path: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
      offset: 1,
    })
  })

  test('reads an edit addressed through the key a rename before it gave the cell', () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const newCellKey = keyGenerator()
    const schema = compileSchema({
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
                              of: [{type: 'block'}],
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
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'table', arrayField: 'rows'},
      {kind: 'container', type: 'row', arrayField: 'cells'},
      {kind: 'container', type: 'cell', arrayField: 'content'},
    ])
    const base = [
      {
        _type: 'table',
        _key: tableKey,
        rows: [
          {
            _type: 'row',
            _key: rowKey,
            cells: [
              {
                _type: 'cell',
                _key: cellKey,
                content: [
                  {
                    _type: 'block',
                    _key: blockKey,
                    style: 'normal',
                    markDefs: [],
                    children: [
                      {_type: 'span', _key: spanKey, text: 'foo', marks: []},
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ]
    const change = interpretChange({schema, containers, value: base}, [
      {
        type: 'set',
        path: [
          {_key: tableKey},
          'rows',
          {_key: rowKey},
          'cells',
          {_key: cellKey},
          '_key',
        ],
        value: newCellKey,
      },
      {
        type: 'set',
        path: [
          {_key: tableKey},
          'rows',
          {_key: rowKey},
          'cells',
          {_key: newCellKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
          'text',
        ],
        value: 'f',
      },
    ])

    expect(change).toEqual([
      {
        type: 'set.key',
        path: [
          {_key: tableKey},
          'rows',
          {_key: rowKey},
          'cells',
          {_key: cellKey},
        ],
        newKey: newCellKey,
      },
      {
        type: 'remove.text',
        path: [
          {_key: tableKey},
          'rows',
          {_key: rowKey},
          'cells',
          {_key: newCellKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
        ],
        offset: 1,
        length: 2,
      },
    ])
    expect(
      mapPoint(change, {
        path: [
          {_key: tableKey},
          'rows',
          {_key: rowKey},
          'cells',
          {_key: cellKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
        ],
        offset: 3,
      }),
    ).toEqual({
      path: [
        {_key: tableKey},
        'rows',
        {_key: rowKey},
        'cells',
        {_key: newCellKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ],
      offset: 1,
    })
  })

  test('reads nothing when a replacement shares the change with a patch it does not recognize', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const newBlockKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const base = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      },
    ]
    const change = interpretChange({value: base}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        value: 'fo',
      },
      {
        type: 'insert',
        path: [{_key: blockKey}],
        position: 'after',
        items: [
          {
            _type: 'block',
            _key: newBlockKey,
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: newSpanKey, text: '', marks: []}],
          },
        ],
      },
    ])

    expect(change).toEqual(undefined)
    expect(
      mapPoint(change, {
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 1,
      }),
    ).toEqual(null)
  })
})
