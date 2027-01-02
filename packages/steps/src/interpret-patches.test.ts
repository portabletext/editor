import {readdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import {applyAll, type JSONValue, type Patch} from '@portabletext/patches'
import {
  compileSchema,
  isSpan,
  isTextBlock,
  type PortableTextBlock,
  type PortableTextTextBlock,
  type Schema,
  type SchemaDefinition,
} from '@portabletext/schema'
import {
  compileSchema as compileStepsSchema,
  type Schema as StepsSchema,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {
  compileContainers,
  pathEquals,
  type ContainerDeclaration,
} from '@portabletext/traversal'
import type {
  Containers as StepsContainers,
  Node as StepsNode,
} from '@portabletext/traversal'
import {makePatches, stringifyPatches} from '@sanity/diff-match-patch'
import {describe, expect, test} from 'vitest'
import {
  interpretPatches,
  interpretOperations,
  mapPath,
  mapPoint,
  mapRange,
  type Point,
} from './index'
import {isRecord} from './lib/is-record'
import type {Path as StepPath} from './step-mapper'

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

describe(interpretPatches.name, () => {
  const calloutContainer: Array<ContainerDeclaration> = [
    {kind: 'container', type: 'callout', arrayField: 'content'},
  ]
  const tableContainers: Array<ContainerDeclaration> = [
    {kind: 'container', type: 'table', arrayField: 'rows'},
    {kind: 'container', type: 'row', arrayField: 'cells'},
    {kind: 'container', type: 'cell', arrayField: 'content'},
  ]

  test('a caret in a root change that removes every block has nowhere to go', () => {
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
    const steps = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point} of capture.editorPoints) {
      expect(mapPoint(steps, point, {fallback: 'nearest'})).toEqual(null)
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
    const steps = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point, {fallback: 'nearest'})).toEqual(
        editor ?? capture.caret.anchor,
      )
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
    const steps = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point, {fallback: 'nearest'})).toEqual(
        editor ?? capture.caret.anchor,
      )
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
    const steps = stepsOf(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point, {fallback: 'nearest'})).toEqual(
        editor ?? capture.caret.anchor,
      )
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
    const steps = stepsOf(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point, {fallback: 'nearest'})).toEqual(
        editor ?? capture.caret.anchor,
      )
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
    const steps = stepsOf(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point, {fallback: 'nearest'})).toEqual(
        editor ?? capture.caret.anchor,
      )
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
    const steps = stepsOf(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point, {fallback: 'nearest'})).toEqual(
        editor ?? capture.caret.anchor,
      )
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
    const steps = stepsOf(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point, {fallback: 'nearest'})).toEqual(
        editor ?? capture.caret.anchor,
      )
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
    const steps = stepsOf(
      {
        schema,
        containers,
        value: capture.seedValue,
      },
      capture.patches,
    )
    expect(steps === undefined).toEqual(false)
    for (const {point, editor} of capture.editorPoints) {
      expect(mapPoint(steps, point, {fallback: 'nearest'})).toEqual(
        editor ?? capture.caret.anchor,
      )
    }
  })
  test('reads a table join as a merge when a removal comes before its receiver', () => {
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
      stepsOf(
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
    ).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k2'},
          'children',
          {_key: 'k3'},
        ],
        offset: 1,
        length: 2,
      },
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
        nearest: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k2'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'unset',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k6'},
        ],
        nearest: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'unset',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k4'},
        ],
        nearest: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.text',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
          'children',
          {_key: 'k9'},
        ],
        offset: 0,
        length: 2,
      },
      {
        type: 'merge',
        from: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
          'children',
          {_key: 'k9'},
        ],
        at: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k2'},
            'children',
            {_key: 'k3'},
          ],
          offset: 1,
        },
      },
      {
        type: 'unset',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
        ],
        nearest: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k10'},
            'children',
            {_key: 'k11'},
          ],
          offset: 0,
        },
      },
    ])
  })
  test('reads a table join as a merge when a removal is repeated', () => {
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
      stepsOf(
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
    ).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k2'},
          'children',
          {_key: 'k3'},
        ],
        offset: 1,
        length: 2,
      },
      {
        type: 'unset',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k6'},
        ],
        nearest: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'unset',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k4'},
        ],
        nearest: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.text',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
          'children',
          {_key: 'k9'},
        ],
        offset: 0,
        length: 2,
      },
      {
        type: 'merge',
        from: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
          'children',
          {_key: 'k9'},
        ],
        at: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k2'},
            'children',
            {_key: 'k3'},
          ],
          offset: 1,
        },
      },
      {
        type: 'unset',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
        ],
        nearest: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k10'},
            'children',
            {_key: 'k11'},
          ],
          offset: 0,
        },
      },
    ])
  })
  test('falls back to plain steps for a table join with a gap in its removals', () => {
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
      stepsOf(
        {
          schema,
          containers,
          value: capture.seedValue,
        },
        capture.patches.filter((_, index) => index !== 2),
      ),
    ).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k2'},
          'children',
          {_key: 'k3'},
        ],
        offset: 1,
        length: 2,
      },
      {
        type: 'unset',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k6'},
        ],
        nearest: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.text',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
          'children',
          {_key: 'k9'},
        ],
        offset: 0,
        length: 2,
      },
      {
        type: 'unset',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
        ],
        nearest: {
          path: [
            {_key: 'k14'},
            'rows',
            {_key: 'k13'},
            'cells',
            {_key: 'k12'},
            'content',
            {_key: 'k10'},
            'children',
            {_key: 'k11'},
          ],
          offset: 0,
        },
      },
      {
        type: 'insert.text',
        path: [
          {_key: 'k14'},
          'rows',
          {_key: 'k13'},
          'cells',
          {_key: 'k12'},
          'content',
          {_key: 'k2'},
          'children',
          {_key: 'k3'},
        ],
        offset: 1,
        length: 1,
      },
    ])
  })
  test('reads a callout join as a merge when a removal comes before its receiver', () => {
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
      stepsOf(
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
    ).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k12'},
          'content',
          {_key: 'k2'},
          'children',
          {_key: 'k3'},
        ],
        offset: 1,
        length: 2,
      },
      {
        type: 'unset',
        path: [{_key: 'k12'}, 'content', {_key: 'k0'}],
        nearest: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k2'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
      },
      {
        type: 'unset',
        path: [{_key: 'k12'}, 'content', {_key: 'k6'}],
        nearest: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'unset',
        path: [{_key: 'k12'}, 'content', {_key: 'k4'}],
        nearest: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.text',
        path: [
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
          'children',
          {_key: 'k9'},
        ],
        offset: 0,
        length: 2,
      },
      {
        type: 'merge',
        from: [
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
          'children',
          {_key: 'k9'},
        ],
        at: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k2'},
            'children',
            {_key: 'k3'},
          ],
          offset: 1,
        },
      },
      {
        type: 'unset',
        path: [{_key: 'k12'}, 'content', {_key: 'k8'}],
        nearest: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k10'},
            'children',
            {_key: 'k11'},
          ],
          offset: 0,
        },
      },
    ])
  })
  test('reads a callout join as a merge when a removal is repeated', () => {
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
      stepsOf(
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
    ).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k12'},
          'content',
          {_key: 'k2'},
          'children',
          {_key: 'k3'},
        ],
        offset: 1,
        length: 2,
      },
      {
        type: 'unset',
        path: [{_key: 'k12'}, 'content', {_key: 'k6'}],
        nearest: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'unset',
        path: [{_key: 'k12'}, 'content', {_key: 'k4'}],
        nearest: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.text',
        path: [
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
          'children',
          {_key: 'k9'},
        ],
        offset: 0,
        length: 2,
      },
      {
        type: 'merge',
        from: [
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
          'children',
          {_key: 'k9'},
        ],
        at: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k2'},
            'children',
            {_key: 'k3'},
          ],
          offset: 1,
        },
      },
      {
        type: 'unset',
        path: [{_key: 'k12'}, 'content', {_key: 'k8'}],
        nearest: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k10'},
            'children',
            {_key: 'k11'},
          ],
          offset: 0,
        },
      },
    ])
  })
  test('falls back to plain steps for a callout join with a gap in its removals', () => {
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
      stepsOf(
        {
          schema,
          containers,
          value: capture.seedValue,
        },
        capture.patches.filter((_, index) => index !== 2),
      ),
    ).toEqual([
      {
        type: 'remove.text',
        path: [
          {_key: 'k12'},
          'content',
          {_key: 'k2'},
          'children',
          {_key: 'k3'},
        ],
        offset: 1,
        length: 2,
      },
      {
        type: 'unset',
        path: [{_key: 'k12'}, 'content', {_key: 'k6'}],
        nearest: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k8'},
            'children',
            {_key: 'k9'},
          ],
          offset: 0,
        },
      },
      {
        type: 'remove.text',
        path: [
          {_key: 'k12'},
          'content',
          {_key: 'k8'},
          'children',
          {_key: 'k9'},
        ],
        offset: 0,
        length: 2,
      },
      {
        type: 'unset',
        path: [{_key: 'k12'}, 'content', {_key: 'k8'}],
        nearest: {
          path: [
            {_key: 'k12'},
            'content',
            {_key: 'k10'},
            'children',
            {_key: 'k11'},
          ],
          offset: 0,
        },
      },
      {
        type: 'insert.text',
        path: [
          {_key: 'k12'},
          'content',
          {_key: 'k2'},
          'children',
          {_key: 'k3'},
        ],
        offset: 1,
        length: 1,
      },
    ])
  })
  test('reads a root join as a merge when a removal comes before its receiver', () => {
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
      stepsOf(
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
    ).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k2'}, 'children', {_key: 'k3'}],
        offset: 1,
        length: 2,
      },
      {
        type: 'unset',
        path: [{_key: 'k0'}],
        nearest: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 0},
      },
      {
        type: 'unset',
        path: [{_key: 'k6'}],
        nearest: {path: [{_key: 'k8'}, 'children', {_key: 'k9'}], offset: 0},
      },
      {
        type: 'unset',
        path: [{_key: 'k4'}],
        nearest: {path: [{_key: 'k8'}, 'children', {_key: 'k9'}], offset: 0},
      },
      {
        type: 'remove.text',
        path: [{_key: 'k8'}, 'children', {_key: 'k9'}],
        offset: 0,
        length: 2,
      },
      {
        type: 'merge',
        from: [{_key: 'k8'}, 'children', {_key: 'k9'}],
        at: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 1},
      },
      {
        type: 'unset',
        path: [{_key: 'k8'}],
        nearest: {path: [{_key: 'k10'}, 'children', {_key: 'k11'}], offset: 0},
      },
    ])
  })
  test('reads a root join as a merge when a removal is repeated', () => {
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
      stepsOf(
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
    ).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k2'}, 'children', {_key: 'k3'}],
        offset: 1,
        length: 2,
      },
      {
        type: 'unset',
        path: [{_key: 'k6'}],
        nearest: {path: [{_key: 'k8'}, 'children', {_key: 'k9'}], offset: 0},
      },
      {
        type: 'unset',
        path: [{_key: 'k4'}],
        nearest: {path: [{_key: 'k8'}, 'children', {_key: 'k9'}], offset: 0},
      },
      {
        type: 'remove.text',
        path: [{_key: 'k8'}, 'children', {_key: 'k9'}],
        offset: 0,
        length: 2,
      },
      {
        type: 'merge',
        from: [{_key: 'k8'}, 'children', {_key: 'k9'}],
        at: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 1},
      },
      {
        type: 'unset',
        path: [{_key: 'k8'}],
        nearest: {path: [{_key: 'k10'}, 'children', {_key: 'k11'}], offset: 0},
      },
    ])
  })
  test('falls back to plain steps for a root join with a gap in its removals', () => {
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
      stepsOf(
        {
          schema: compileSchema(capture.schemaDefinition),
          value: capture.seedValue,
        },
        capture.patches.filter((_, index) => index !== 2),
      ),
    ).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k2'}, 'children', {_key: 'k3'}],
        offset: 1,
        length: 2,
      },
      {
        type: 'unset',
        path: [{_key: 'k6'}],
        nearest: {path: [{_key: 'k8'}, 'children', {_key: 'k9'}], offset: 0},
      },
      {
        type: 'remove.text',
        path: [{_key: 'k8'}, 'children', {_key: 'k9'}],
        offset: 0,
        length: 2,
      },
      {
        type: 'unset',
        path: [{_key: 'k8'}],
        nearest: {path: [{_key: 'k10'}, 'children', {_key: 'k11'}], offset: 0},
      },
      {
        type: 'insert.text',
        path: [{_key: 'k2'}, 'children', {_key: 'k3'}],
        offset: 1,
        length: 1,
      },
    ])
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

    expect(stepsOf({value}, patches) === undefined).toEqual(false)
    expect(reads).toBeLessThan(value.length * 50)
  })
  test('reads a received join whose carried text is stale as moves, an unset and a typed insertion', () => {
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
      stepsOf(
        {
          schema: compileSchema(capture.schema),
          value: stale,
        },
        received.patches,
      ),
    ).toEqual([
      {
        type: 'move',
        from: [{_key: 'kB'}, 'children', {_key: 's1'}],
        to: [{_key: 'kB'}, 'children', {_key: 'k2'}],
      },
      {
        type: 'move',
        from: [{_key: 'kB'}, 'children', {_key: 's2'}],
        to: [{_key: 'kB'}, 'children', {_key: 'k3'}],
      },
      {
        type: 'move',
        from: [{_key: 'kB'}, 'children', {_key: 's3'}],
        to: [{_key: 'kB'}, 'children', {_key: 'k4'}],
      },
      {
        type: 'unset',
        path: [{_key: 'kB'}],
        nearest: {path: [{_key: 'kA'}, 'children', {_key: 's3'}], offset: 4},
      },
      {
        type: 'insert.text',
        path: [{_key: 'kA'}, 'children', {_key: 's3'}],
        offset: 4,
        length: 4,
      },
    ])
  })
  test('reads a text edit under an empty block key as no steps', () => {
    expect(
      stepsOf(
        {value: [regressionBlock('foo', '', 'k1')] as Array<PortableTextBlock>},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: ''}, 'children', {_key: 'k1'}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual([])
  })
  test('reads a text edit under an empty span key as moving no position', () => {
    expect(
      stepsOf(
        {value: [regressionBlock('foo', 'k0', '')] as Array<PortableTextBlock>},
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'k0'}, 'children', {_key: ''}, 'text'],
            value: regressionDiff('foo', 'foXo'),
          },
        ],
      ),
    ).toEqual([])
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
          const change = stepsOf(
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
                const mapped = mapPoint(change, point, {
                  affinity,
                  fallback: 'nearest',
                })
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
        const change = stepsOf(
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
            const mapped = mapRange(
              change,
              {anchor, focus},
              {fallback: 'nearest'},
            )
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
          const change = stepsOf(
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
          expect(
            mapRange(
              change,
              {anchor, focus},
              {affinity: {anchor: 'backward', focus: 'backward'}},
            ),
          ).toEqual({
            anchor,
            focus: {path: anchor.path, offset: 4},
          })
        })
      }
      if (
        /^(span-merge-cosmetic|block-merge-|annotation-remove|decorator-remove-whole-span|range-delete-|range-type-across-blocks|paste-text-)/.test(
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
            const change = stepsOf(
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
                      mapPoint(change, point, {affinity, fallback: 'nearest'}),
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
        const change = stepsOf(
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
                location(
                  schema,
                  capture.resultValue,
                  mapPoint(change, point, {fallback: 'nearest'}),
                ),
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
      const change = stepsOf(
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
              location(
                schema,
                capture.resultValue,
                mapPoint(change, point, {fallback: 'nearest'}),
              ),
            ).toEqual(expected.expected)
          }
        }
      }
    })
  }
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
    if (!pathEquals([...point.path.slice(0, -2)], [...block.path])) {
      continue
    }
    let textOffset = 0
    for (const child of block.node.children) {
      if (
        pathEquals(
          [...point.path],
          [...block.path, 'children', {_key: child._key}],
        )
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
  test('leaves the untouched block in place when its duplicate is unset and reinserted', () => {
    const base = [regressionBlock('foo'), regressionBlock('foo', 'k4', 'k1')]
    const change = stepsOf({value: base}, [
      {type: 'unset', path: [{_key: 'k0'}]},
      {
        type: 'insert',
        path: [{_key: 'k4'}],
        position: 'after',
        items: [regressionBlock('foo')],
      },
    ])
    expect(change).toEqual([
      {type: 'move', from: [{_key: 'k0'}], to: [{_key: 'k0'}]},
    ])
    expect(
      mapPoint(change, {
        path: [{_key: 'k4'}, 'children', {_key: 'k1'}],
        offset: 2,
      }),
    ).toEqual({path: [{_key: 'k4'}, 'children', {_key: 'k1'}], offset: 2})
  })
  test('leaves the untouched block in place inside children when its duplicate is unset and reinserted', () => {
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
    const change = stepsOf({schema, containers, value: base}, [
      {type: 'unset', path: [{_key: 'c0'}, 'children', {_key: 'k0'}]},
      {
        type: 'insert',
        path: [{_key: 'c0'}, 'children', {_key: 'k4'}],
        position: 'after',
        items: [regressionBlock('foo')],
      },
    ])
    expect(change).toEqual([
      {
        type: 'move',
        from: [{_key: 'c0'}, 'children', {_key: 'k0'}],
        to: [{_key: 'c0'}, 'children', {_key: 'k0'}],
      },
    ])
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
  test('throws on shifted text diff on xxfoo bar baz', () => {
    expect(() =>
      stepsOf({value: [regressionBlock('xxfoo bar baz')]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
          value: regressionDiff('foo bar baz', 'foo bar baz foo'),
        },
      ]),
    ).toThrow('diffMatchPatch does not apply to the current text')
  })
  test('throws on shifted text diff on xxfoo bar', () => {
    expect(() =>
      stepsOf({value: [regressionBlock('xxfoo bar')]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
          value: regressionDiff('foo bar', 'foo baz bar'),
        },
      ]),
    ).toThrow('diffMatchPatch does not apply to the current text')
  })
  test('reads a copied span after typing as the typing alone', () => {
    expect(
      stepsOf(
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
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
        length: 1,
      },
    ])
  })
  test('reads a reinserted block with different text as an unset of the old block', () => {
    expect(
      stepsOf(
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
    ).toEqual([
      {
        type: 'unset',
        path: [{_key: 'k0'}],
        nearest: {path: [{_key: 'k2'}, 'children', {_key: 's2'}], offset: 0},
      },
    ])
  })
  test('reads a nonadjacent join as plain steps', () => {
    expect(
      stepsOf(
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
    ).toEqual([
      {
        type: 'unset',
        path: [{_key: 'k4'}],
        nearest: {path: [{_key: 'k2'}, 'children', {_key: 's2'}], offset: 1},
      },
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
        length: 3,
      },
    ])
  })
  test('reads a split with a different anchor as a plain removal', () => {
    expect(
      stepsOf(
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
    ).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
        length: 3,
      },
    ])
  })
  test('reads a split inserted before its anchor as a plain removal', () => {
    expect(
      stepsOf(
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
    ).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
        length: 3,
      },
    ])
  })
  test('reads a split with a different suffix as a plain removal', () => {
    expect(
      stepsOf(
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
    ).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
        length: 3,
      },
    ])
  })
  test('resolves numeric path 0 against the current document', () => {
    expect(
      stepsOf({value: [regressionBlock('foo')]}, [
        {
          type: 'diffMatchPatch',
          path: [0, 'children', 0, 'text'],
          value: regressionDiff('foo', 'Xfoo'),
        },
      ]),
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
        length: 1,
      },
    ])
  })
  test('resolves numeric path -1 against the current document', () => {
    expect(
      stepsOf({value: [regressionBlock('foo')]}, [
        {
          type: 'diffMatchPatch',
          path: [-1, 'children', -1, 'text'],
          value: regressionDiff('foo', 'Xfoo'),
        },
      ]),
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
        length: 1,
      },
    ])
  })
  test('reads a text edit next to a null sibling', () => {
    expect(
      stepsOf(
        {value: [null, regressionBlock('foo')] as Array<PortableTextBlock>},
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
  test('reads a text edit next to a string child', () => {
    expect(
      stepsOf(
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
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
    ])
  })
  test('reads a text edit in a block that has an unkeyed array field', () => {
    expect(
      stepsOf(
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
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
    ])
  })
  test('throws on stale received style h2', () => {
    expect(() =>
      stepsOf({value: [{...regressionBlock('foo'), style: 'h2'}]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'style'],
          value: regressionDiff('normal', 'h1'),
        },
      ]),
    ).toThrow('diffMatchPatch does not apply to the current text')
  })
  test('throws on stale received style blockquote', () => {
    expect(() =>
      stepsOf({value: [{...regressionBlock('foo'), style: 'blockquote'}]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'style'],
          value: regressionDiff('normal', 'h1'),
        },
      ]),
    ).toThrow('diffMatchPatch does not apply to the current text')
  })
  test('throws on stale received key s9', () => {
    expect(() =>
      stepsOf({value: [regressionBlock('foo', 'k0', 's9')]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'children', {_key: 's9'}, '_key'],
          value: '@@ -1,2 +1,2 @@\n-s1\n+k2\n',
        },
      ]),
    ).toThrow('diffMatchPatch does not apply to the current text')
  })
  test('throws on stale received key zz', () => {
    expect(() =>
      stepsOf({value: [regressionBlock('foo', 'k0', 'zz')]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'children', {_key: 'zz'}, '_key'],
          value: '@@ -1,2 +1,2 @@\n-s1\n+k2\n',
        },
      ]),
    ).toThrow('diffMatchPatch does not apply to the current text')
  })
  test('throws on a stale received rename in a join', () => {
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
    expect(() =>
      stepsOf(
        {
          schema: compileSchema(capture.schema),
          value: stale,
        },
        patches,
      ),
    ).toThrow('diffMatchPatch does not apply to the current text')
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
    const change = stepsOf({schema, containers, value: base}, patches)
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
    const change = stepsOf({schema, containers, value: base}, [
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

    const removeBeforeDuplicates = stepsOf(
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
        type: 'unset',
        path: [{_key: firstBlockKey}],
        nearest: {
          path: [{_key: secondBlockKey}, 'children', {_key: duplicateKey}],
          offset: 0,
        },
      },
    ])
    expect(
      mapPoint(
        removeBeforeDuplicates,
        {
          path: [{_key: firstBlockKey}, 'children', {_key: firstSpanKey}],
          offset: 1,
        },
        {fallback: 'nearest'},
      ),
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

    const removeAfterDuplicates = stepsOf(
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
        type: 'unset',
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

    const removeBeforeDuplicateContainer = stepsOf(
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
        type: 'unset',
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

    const removeAfterDuplicateContainer = stepsOf(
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
        type: 'unset',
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
  test('reads a text edit in a block with duplicate sibling keys', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const duplicateKey = keyGenerator()

    expect(
      stepsOf(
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
    ).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
        length: 1,
      },
    ])
  })

  test('reads a source block as removed when only its key and text joined together match', () => {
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
      stepsOf({value, schema}, [
        {
          type: 'insert',
          path: [{_key: 'receiver'}, 'children', {_key: 'anchor'}],
          position: 'after',
          items: [{_key: 's', _type: 'span', marks: [], text: 't\u0000foo'}],
        },
        {type: 'unset', path: [{_key: 'source'}]},
      ]),
    ).toEqual([
      {
        type: 'unset',
        path: [{_key: 'source'}],
        nearest: {
          path: [{_key: 'receiver'}, 'children', {_key: 's'}],
          offset: 5,
        },
      },
    ])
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
        const change = stepsOf({value: [regressionBlock(text)]}, [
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
        const change = stepsOf({value: [regressionBlock(before)]}, [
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
    const change = stepsOf({value: [regressionBlock(before)]}, [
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
      stepsOf({value: [{...regressionBlock('foo'), style: 'åæø foo bar 😀'}]}, [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'k0'}, 'style'],
          value: regressionDiff('åæø foo bar 😀', 'åæø foo baz 😀'),
        },
      ]),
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
      stepsOf({value: base}, [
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
      stepsOf({value: [{...regressionBlock('foo'), tags: ['a', 'b']}]}, [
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
  test('edits with a number array', () => {
    expect(
      stepsOf(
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
      stepsOf(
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
      stepsOf(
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
    const change = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k7'}], offset: 4},
      },
    ])
    expect(
      mapPoint(
        change,
        {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k7'}], offset: 4})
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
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
      mapPoint(
        change,
        {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({
      path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k8'}],
      offset: 4,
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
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
            {_key: 'k3'},
          ],
          offset: 0,
        },
        {fallback: 'nearest'},
      ),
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
      offset: 4,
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k2'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'merge',
        from: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'unset',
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k2'}],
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
      {
        type: 'merge',
        from: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        at: {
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
        type: 'unset',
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k2'},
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
      {
        type: 'merge',
        from: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        at: {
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
        type: 'unset',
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
    const change = stepsOf(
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
        offset: 2,
        length: 1,
      },
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
        to: [{_key: 'k0'}, 'children', {_key: 'k8'}],
      },
      {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k8'}], offset: 4},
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
    const change = stepsOf(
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
        offset: 2,
        length: 1,
      },
      {
        type: 'split',
        at: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
        to: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k9'}],
      },
      {
        type: 'unset',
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
    const change = stepsOf(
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
        offset: 2,
        length: 1,
      },
      {
        type: 'split',
        at: {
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
        },
        to: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k10'},
        ],
      },
      {
        type: 'unset',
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
    const change = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 2},
        to: [{_key: 'k0'}, 'children', {_key: 'k8'}],
      },
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
        to: [{_key: 'k0'}, 'children', {_key: 'k9'}],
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'split',
        at: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 2,
        },
        to: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k9'}],
      },
      {
        type: 'split',
        at: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
        to: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k10'}],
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'split',
        at: {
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
        },
        to: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k10'},
        ],
      },
      {
        type: 'split',
        at: {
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
        },
        to: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k11'},
        ],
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k2'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'merge',
        from: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'unset',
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
    const change = stepsOf(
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
        type: 'unset',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k2'}],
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
      {
        type: 'merge',
        from: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        at: {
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
        type: 'unset',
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
    const change = stepsOf(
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
        type: 'unset',
        path: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k2'},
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
      {
        type: 'merge',
        from: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k3'},
        ],
        at: {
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
        type: 'unset',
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
    const change = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 0},
        to: [{_key: 'k7'}, 'children', {_key: 'k3'}],
      },
      {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'split',
        at: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k3'},
          ],
          offset: 0,
        },
        to: [{_key: 'k5'}, 'content', {_key: 'k8'}, 'children', {_key: 'k3'}],
      },
      {
        type: 'unset',
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'split',
        at: {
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
        to: [
          {_key: 'k6'},
          'content',
          {_key: 'k5'},
          'content',
          {_key: 'k9'},
          'children',
          {_key: 'k3'},
        ],
      },
      {
        type: 'unset',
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
        type: 'split',
        at: {path: [{_key: 'k15'}, 'children', {_key: 'k13'}], offset: 3},
        to: [{_key: 'k15'}, 'children', {_key: 'k14'}],
      },
      {
        type: 'remove.text',
        path: [{_key: 'k15'}, 'children', {_key: 'k13'}],
        offset: 0,
        length: 3,
      },
      {
        type: 'unset',
        path: [{_key: 'k15'}],
        nearest: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 0},
      },
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
        length: 2,
      },
    ])
    expect(
      mapPoint(
        change,
        {
          path: [{_key: 'k15'}, 'children', {_key: 'k13'}],
          offset: 3,
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 0})
    expect(
      mapPoint(
        change,
        {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 4,
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3})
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
    const change = stepsOf(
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
        type: 'split',
        at: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k14'},
          ],
          offset: 3,
        },
        to: [{_key: 'k7'}, 'content', {_key: 'k16'}, 'children', {_key: 'k15'}],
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
        type: 'unset',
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
        type: 'insert.text',
        path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 1,
        length: 2,
      },
    ])
    expect(
      mapPoint(
        change,
        {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k16'},
            'children',
            {_key: 'k14'},
          ],
          offset: 3,
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k3'}, 'children', {_key: 'k4'}],
      offset: 0,
    })
    expect(
      mapPoint(
        change,
        {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 4,
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 3,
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
    const change = stepsOf(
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
        type: 'split',
        at: {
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
        },
        to: [
          {_key: 'k8'},
          'content',
          {_key: 'k7'},
          'content',
          {_key: 'k17'},
          'children',
          {_key: 'k16'},
        ],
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
        type: 'unset',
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
      mapPoint(
        change,
        {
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
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({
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
    })
    expect(
      mapPoint(
        change,
        {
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
        },
        {fallback: 'nearest'},
      ),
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
      offset: 3,
    })
  })

  test('recognizes root cut undo', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-root-cut-undo.json'),
        'utf8',
      ),
    )
    const change = stepsOf(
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
        length: 1,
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
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3})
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
    const change = stepsOf(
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
        length: 1,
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
      path: [{_key: 'k7'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 3,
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
    const change = stepsOf(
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
        length: 1,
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
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 3,
    })
  })

  test('recognizes root image-insert edit', () => {
    const capture = JSON.parse(
      readFileSync(
        join(fixtures, 'compositional', 'fold-root-image-insert-edit.json'),
        'utf8',
      ),
    )
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(change).toEqual([
      {
        type: 'unset',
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
    const change = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(
        change,
        {
          anchor: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 0},
          focus: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 3},
        },
        {fallback: 'nearest'},
      ),
    ).toEqual(null)
    expect(
      mapPoint(
        change,
        {
          path: [{_key: 'k5'}, 'children', {_key: 'k6'}],
          offset: 1,
        },
        {fallback: 'nearest'},
      ),
    ).toEqual(null)
    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 0,
        length: 3,
      },
      {
        type: 'unset',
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
        type: 'unset',
        path: [{_key: 'k5'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      },
      {type: 'unset', path: [{_key: 'k0'}], nearest: null},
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(
        change,
        {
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
        },
        {fallback: 'nearest'},
      ),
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
      mapPoint(
        change,
        {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k5'},
            'children',
            {_key: 'k6'},
          ],
          offset: 1,
        },
        {fallback: 'nearest'},
      ),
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
        type: 'unset',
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
        type: 'unset',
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(
        change,
        {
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
        },
        {fallback: 'nearest'},
      ),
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
      mapPoint(
        change,
        {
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
        },
        {fallback: 'nearest'},
      ),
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
        type: 'unset',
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
        type: 'unset',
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
      {
        schema: compileSchema(capture.schemaDefinition),
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(
        change,
        {
          anchor: {path: [{_key: 'k7'}, 'children', {_key: 'k2'}], offset: 0},
          focus: {path: [{_key: 'k7'}, 'children', {_key: 'k3'}], offset: 0},
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 0},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k3'}], offset: 0},
    })
    expect(change).toEqual([
      {
        type: 'unset',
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(
        change,
        {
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
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({
      anchor: {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'k5'}, 'content', {_key: 'k0'}, 'children', {_key: 'k3'}],
        offset: 0,
      },
    })
    expect(change).toEqual([
      {
        type: 'unset',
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
    const change = stepsOf(
      {
        schema,
        containers,
        value: capture.before,
      },
      capture.patches,
    )
    expect(
      mapRange(
        change,
        {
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
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({
      anchor: {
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
        type: 'unset',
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

  // The text edit lands on the first block keyed `k0`, the one just inserted,
  // so a position held in the block that had `k0` before stays where it is.
  test('reads the edit after a root clear as an edit of the inserted block', () => {
    const change = stepsOf(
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
    expect(change).toEqual([])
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    const change = stepsOf(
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
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3})
    expect(
      mapPoint(
        change,
        {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        {affinity: 'backward'},
      ),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1})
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
    const steps = stepsOf({value, schema, containers}, patches)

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

  test('reads a text edit inside an undeclared container as a text step', () => {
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
    const steps = stepsOf({value, schema}, patches)

    expect(steps).toEqual([
      {type: 'insert.text', path: spanPath, offset: 0, length: 4},
    ])
    expect(mapPoint(steps, {path: spanPath, offset: 3})).toEqual({
      path: spanPath,
      offset: 7,
    })
  })

  test('reads a text edit behind an object field as a text step', () => {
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
    const steps = stepsOf({value, schema, containers}, patches)

    expect(steps).toEqual([
      {type: 'insert.text', path: spanPath, offset: 0, length: 4},
    ])
    expect(mapPoint(steps, {path: spanPath, offset: 3})).toEqual({
      path: spanPath,
      offset: 7,
    })
  })

  test('reads a text edit in a second array field of a declared container as a text step', () => {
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
    const steps = stepsOf({value, schema, containers}, patches)

    expect(steps).toEqual([
      {type: 'insert.text', path: spanPath, offset: 0, length: 4},
    ])
    expect(mapPoint(steps, {path: spanPath, offset: 3})).toEqual({
      path: spanPath,
      offset: 7,
    })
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
    const steps = stepsOf({value, schema}, [
      {type: 'unset', path: [{_key: blockKey}]},
    ])

    expect(steps).toEqual([
      {
        type: 'unset',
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
    const steps = stepsOf({value, schema}, [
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
        type: 'unset',
        path: [{_key: blockKey}, 'children', {_key: inlineKey}],
        nearest: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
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

  test('reads an inline object reinserted in a block that is rekeyed later as removed', () => {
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
    const steps = stepsOf({value, schema}, [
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

    const inlinePoint = {
      path: [{_key: blockKey}, 'children', {_key: inlineKey}],
      offset: 0,
    }
    expect(mapPoint(steps, inlinePoint)).toEqual(null)
    expect(mapPoint(steps, inlinePoint, {fallback: 'nearest'})).toEqual({
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 3,
    })
  })
})

// Tests here pass {schema, containers, value}; `interpretPatches` takes a
// snapshot and also returns operations, which these tests do not assert.
function stepsOf(
  input: {
    schema?: StepsSchema
    containers?: StepsContainers
    value: ReadonlyArray<unknown>
  },
  patches: ReadonlyArray<Patch>,
) {
  return interpretPatches(
    {
      context: {
        schema: input.schema ?? compileStepsSchema({}),
        containers: input.containers ?? new Map(),
        value: input.value as Array<StepsNode>,
      },
    },
    patches,
  ).steps
}
describe('v9 acceptance: interpretPatches and interpretOperations', () => {
  const schema = compileSchema({})
  const containers = compileContainers(schema, [])
  const snapshotOf = (value: Array<PortableTextBlock>) => ({
    context: {schema, containers, value},
  })
  const textDiff = (from: string, to: string) =>
    stringifyPatches(makePatches(from, to))
  const block = (key: string, spanKey: string, text: string) => ({
    _type: 'block',
    _key: key,
    style: 'normal',
    markDefs: [],
    children: [{_type: 'span', _key: spanKey, text, marks: []}],
  })
  const p = [{_key: 'b1'}, 'children', {_key: 's1'}]
  const q = [{_key: 'b2'}, 'children', {_key: 's2'}]

  test('a remote Enter is one split, whichever patch arrives first', () => {
    const shorten: Patch = {
      type: 'diffMatchPatch',
      path: [...p, 'text'],
      value: textDiff('foo', 'f'),
    }
    const insertBlock: Patch = {
      type: 'insert',
      path: [{_key: 'b1'}],
      position: 'after',
      items: [block('b2', 's2', 'oo')],
    }
    const split = {type: 'split', at: {path: p, offset: 1}, to: q}
    const value = [block('b1', 's1', 'foo')]
    expect(
      interpretPatches(snapshotOf(value), [shorten, insertBlock]).steps,
    ).toEqual([split])
    expect(
      interpretPatches(snapshotOf(value), [insertBlock, shorten]).steps,
    ).toEqual([split])
  })

  test('Backspace at the start of a block merges its text into the block before', () => {
    const {steps} = interpretPatches(
      snapshotOf([block('b1', 's1', 'foo'), block('b2', 's2', 'ba')]),
      [
        {
          type: 'diffMatchPatch',
          path: [...p, 'text'],
          value: textDiff('foo', 'fooba'),
        },
        {type: 'unset', path: [{_key: 'b2'}]},
      ],
    )
    expect(mapPoint(steps, {path: q, offset: 2})).toEqual({path: p, offset: 5})
    expect(mapPath(steps, q)).toEqual(p)
  })

  test('setting a span text replaces all of it', () => {
    const {steps} = interpretPatches(snapshotOf([block('b1', 's1', 'hello')]), [
      {type: 'set', path: [...p, 'text'], value: 'help'},
    ])
    expect(
      mapRange(
        steps,
        {anchor: {path: p, offset: 2}, focus: {path: p, offset: 4}},
        {affinity: {anchor: 'forward', focus: 'backward'}},
      ),
    ).toEqual(null)
    expect(
      mapPoint(steps, {path: p, offset: 4}, {fallback: 'nearest'}),
    ).toEqual({path: p, offset: 4})
  })

  test('unsetting a span text removes all of it', () => {
    const {steps} = interpretPatches(snapshotOf([block('b1', 's1', 'foo')]), [
      {type: 'unset', path: [...p, 'text']},
    ])
    expect(mapPoint(steps, {path: p, offset: 1})).toEqual({path: p, offset: 0})
  })

  test('replacing children removes the old spans even when a key comes back', () => {
    const {steps} = interpretPatches(snapshotOf([block('b1', 's1', 'foo')]), [
      {
        type: 'set',
        path: [{_key: 'b1'}, 'children'],
        value: [{_type: 'span', _key: 's1', text: 'foo', marks: []}],
      },
    ])
    expect(mapPoint(steps, {path: p, offset: 1})).toEqual(null)
    expect(
      mapPoint(steps, {path: p, offset: 1}, {fallback: 'nearest'}),
    ).toEqual({path: p, offset: 0})
  })

  test('replacing a block removes what was in it and leaves its siblings', () => {
    const {steps} = interpretPatches(
      snapshotOf([block('b1', 's1', 'foo'), block('b2', 's2', 'bar')]),
      [{type: 'set', path: [{_key: 'b1'}], value: block('b1', 's1', 'foo')}],
    )
    expect(mapPoint(steps, {path: p, offset: 1})).toEqual(null)
    expect(mapPoint(steps, {path: q, offset: 1})).toEqual({path: q, offset: 1})
  })

  test('a rename then an edit under the new key carries the point through both', () => {
    const {operations, steps} = interpretPatches(
      snapshotOf([block('b1', 's1', 'foo')]),
      [
        {type: 'set', path: [{_key: 'b1'}, '_key'], value: 'b9'},
        {
          type: 'diffMatchPatch',
          path: [{_key: 'b9'}, 'children', {_key: 's1'}, 'text'],
          value: textDiff('foo', 'Xfoo'),
        },
      ],
    )
    expect(operations.map((operation) => operation.type)).toEqual([
      'set',
      'insert.text',
    ])
    expect(mapPoint(steps, {path: p, offset: 2})).toEqual({
      path: [{_key: 'b9'}, 'children', {_key: 's1'}],
      offset: 3,
    })
  })

  test('a text set after a children replacement only touches the new span', () => {
    const {operations, steps} = interpretPatches(
      snapshotOf([block('b1', 's1', 'foo')]),
      [
        {
          type: 'set',
          path: [{_key: 'b1'}, 'children'],
          value: [{_type: 'span', _key: 's5', text: 'abc', marks: []}],
        },
        {
          type: 'set',
          path: [{_key: 'b1'}, 'children', {_key: 's5'}, 'text'],
          value: 'abcd',
        },
      ],
    )
    expect(operations[1]).toEqual({
      type: 'set',
      path: [{_key: 'b1'}, 'children', {_key: 's5'}, 'text'],
      value: 'abcd',
    })
    expect(mapPoint(steps, {path: p, offset: 1})).toEqual(null)
  })

  test('a block arriving with a key that is already used never takes over positions on the original', () => {
    const original = [{_key: 'k0'}, 'children', {_key: 'x1'}]
    const {steps} = interpretPatches(snapshotOf([block('k0', 'x1', 'foo')]), [
      {
        type: 'insert',
        path: [{_key: 'k0'}],
        position: 'before',
        items: [block('k0', 'x2', 'bar')],
      },
      {type: 'set', path: [0, '_key'], value: 'k4'},
    ])
    const comment = {
      anchor: {path: original, offset: 1},
      focus: {path: original, offset: 3},
    }
    expect(
      mapRange(steps, comment, {
        affinity: {anchor: 'forward', focus: 'backward'},
      }),
    ).toEqual(comment)
  })

  test('removing the original after a duplicate arrives does not revive it on the newcomer', () => {
    const original = [{_key: 'k0'}, 'children', {_key: 'x1'}]
    const {steps} = interpretPatches(snapshotOf([block('k0', 'x1', 'foo')]), [
      {
        type: 'insert',
        path: [{_key: 'k0'}],
        position: 'before',
        items: [block('k0', 'x2', 'bar')],
      },
      {type: 'unset', path: [1]},
    ])
    expect(mapPoint(steps, {path: original, offset: 1})).toEqual(null)
  })

  test('an indexed edit in the same batch to a block that arrived without a key sets its keyed owner', () => {
    const keyless = {
      _type: 'block',
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: 'y1', text: 'new', marks: []}],
    }
    const {operations} = interpretPatches(
      snapshotOf([block('b1', 's1', 'foo')]),
      [
        {type: 'insert', path: [0], position: 'after', items: [keyless]},
        {type: 'set', path: [1, 'title'], value: 'T'},
      ],
    )
    // Each patch gives its own operations. Nothing can name the keyless
    // block, so the edit is a `set` of its nearest keyed owner: the root.
    expect(operations).toEqual([
      {
        type: 'insert',
        path: [{_key: 'b1'}],
        position: 'after',
        node: keyless,
      },
      {
        type: 'set',
        path: [],
        value: [block('b1', 's1', 'foo'), {...keyless, title: 'T'}],
      },
    ])
  })

  test('moving a block between operations turns into a move step and patches that reproduce it', () => {
    const value = [block('b1', 's1', 'foo'), block('b2', 's2', 'bar')]
    const {steps, patches} = interpretOperations(snapshotOf(value), [
      {
        type: 'move',
        from: [{_key: 'b2'}],
        position: 'before',
        path: [{_key: 'b1'}],
      },
    ])
    expect(applyAll(value, patches)).toEqual([
      block('b2', 's2', 'bar'),
      block('b1', 's1', 'foo'),
    ])
    expect(mapPoint(steps, {path: q, offset: 2})).toEqual({path: q, offset: 2})
    expect(mapPoint(steps, {path: p, offset: 2})).toEqual({path: p, offset: 2})
  })

  test('typing as operations gives text steps and a patch that reproduces it', () => {
    const value = [block('b1', 's1', 'foo')]
    const {steps, patches} = interpretOperations(snapshotOf(value), [
      {type: 'insert.text', path: p, offset: 3, text: 'd'},
    ])
    expect(steps).toEqual([
      {type: 'insert.text', path: p, offset: 3, length: 1},
    ])
    expect(applyAll(value, patches)).toEqual([block('b1', 's1', 'food')])
  })

  test('neither interpreter changes its input', () => {
    const value = Object.freeze([
      Object.freeze(block('b1', 's1', 'foo')),
    ]) as unknown as Array<PortableTextBlock>
    expect(() =>
      interpretPatches(snapshotOf(value), [
        {type: 'set', path: [...p, 'text'], value: 'bar'},
      ]),
    ).not.toThrow()
    expect(value[0]).toEqual(block('b1', 's1', 'foo'))
  })

  test('operations from a change reproduce it, even when a node arrives and leaves in the same change', () => {
    const value = [block('b1', 's1', 'foo')]
    const {operations} = interpretPatches(snapshotOf(value), [
      {
        type: 'insert',
        path: [{_key: 'b1'}],
        position: 'after',
        items: [block('t', 'ts', 'tmp')],
      },
      {
        type: 'insert',
        path: [{_key: 't'}],
        position: 'before',
        items: [block('b2', 's2', 'bar')],
      },
      {type: 'unset', path: [{_key: 't'}]},
    ])
    const {patches} = interpretOperations(snapshotOf(value), operations)
    expect(applyAll(value, patches)).toEqual([
      block('b1', 's1', 'foo'),
      block('b2', 's2', 'bar'),
    ])
  })

  test('a span that comes back under its key with other text is not carried by a split', () => {
    const value = [
      {
        ...block('b1', 's1', 'foo'),
        children: [
          {_type: 'span', _key: 's1', text: 'foo', marks: []},
          {_type: 'span', _key: 't1', text: 'bar', marks: []},
        ],
      },
    ]
    const {steps} = interpretPatches(snapshotOf(value), [
      {
        type: 'diffMatchPatch',
        path: [...p, 'text'],
        value: textDiff('foo', 'f'),
      },
      {
        type: 'insert',
        path: [{_key: 'b1'}],
        position: 'after',
        items: [
          {
            ...block('b2', 's1', 'oo'),
            children: [
              {_type: 'span', _key: 's1', text: 'oo', marks: []},
              {_type: 'span', _key: 't1', text: 'baz', marks: []},
            ],
          },
        ],
      },
      {type: 'unset', path: [{_key: 'b1'}, 'children', {_key: 't1'}]},
    ])
    expect(
      mapPoint(steps, {
        path: [{_key: 'b1'}, 'children', {_key: 't1'}],
        offset: 1,
      }),
    ).toEqual(null)
  })

  test('a reinserted node whose key was removed in two places carries neither', () => {
    const value = [
      {
        ...block('b1', 's', 'foo'),
        children: [
          {_type: 'span', _key: 's', text: 'foo', marks: []},
          {_type: 'span', _key: 'a', text: 'x', marks: []},
        ],
      },
      block('b2', 's', 'foo'),
    ]
    const {steps} = interpretPatches(snapshotOf(value), [
      {type: 'unset', path: [{_key: 'b1'}, 'children', {_key: 's'}]},
      {type: 'unset', path: [{_key: 'b2'}, 'children', {_key: 's'}]},
      {
        type: 'insert',
        path: [{_key: 'b1'}, 'children', {_key: 'a'}],
        position: 'before',
        items: [{_type: 'span', _key: 's', text: 'foo', marks: []}],
      },
    ])
    expect(
      mapPoint(steps, {
        path: [{_key: 'b1'}, 'children', {_key: 's'}],
        offset: 1,
      }),
    ).toEqual(null)
    expect(
      mapPoint(steps, {
        path: [{_key: 'b2'}, 'children', {_key: 's'}],
        offset: 1,
      }),
    ).toEqual(null)
  })

  describe('an unset root', () => {
    const snapshotOfRoot = (value: Array<PortableTextBlock> | undefined) => ({
      context: {schema, containers, value},
    })
    const insertPatch: Patch = {
      type: 'insert',
      path: [0],
      position: 'before',
      items: [block('b1', 's1', 'foo')],
    }
    const insertOperation = {
      type: 'insert',
      path: [0],
      position: 'before',
      node: block('b1', 's1', 'foo'),
    } as const
    const setEmpty: Patch = {type: 'set', path: [], value: []}

    test('interpretPatches ignores an insert on an unset root and reads it on an empty one', () => {
      expect(
        interpretPatches(snapshotOfRoot(undefined), [insertPatch]),
      ).toEqual({operations: [], steps: []})
      expect(interpretPatches(snapshotOfRoot([]), [insertPatch])).toEqual({
        operations: [insertOperation],
        steps: [],
      })
    })

    test('interpretOperations ignores an insert on an unset root and reads it on an empty one', () => {
      expect(
        interpretOperations(snapshotOfRoot(undefined), [insertOperation]),
      ).toEqual({steps: [], patches: []})
      expect(
        interpretOperations(snapshotOfRoot([]), [insertOperation]),
      ).toEqual({steps: [], patches: [insertPatch]})
    })

    test('interpretPatches reads an insert after the root is set to an empty array', () => {
      expect(
        interpretPatches(snapshotOfRoot(undefined), [setEmpty, insertPatch]),
      ).toEqual({operations: [setEmpty, insertOperation], steps: []})
    })

    test('interpretOperations reads an insert after the root is set to an empty array', () => {
      expect(
        interpretOperations(snapshotOfRoot(undefined), [
          {type: 'set', path: [], value: []},
          insertOperation,
        ]),
      ).toEqual({steps: [], patches: [setEmpty, insertPatch]})
    })

    test('interpretPatches reads an insert after a setIfMissing of an empty array', () => {
      expect(
        interpretPatches(snapshotOfRoot(undefined), [
          {type: 'setIfMissing', path: [], value: []},
          insertPatch,
        ]),
      ).toEqual({operations: [setEmpty, insertOperation], steps: []})
    })

    test('interpretPatches ignores an insert after a stored root is unset', () => {
      expect(
        interpretPatches(snapshotOfRoot([block('b2', 's2', 'bar')]), [
          {type: 'unset', path: []},
          insertPatch,
        ]),
      ).toEqual({
        operations: [{type: 'unset', path: []}],
        steps: [{type: 'unset', path: [{_key: 'b2'}], nearest: null}],
      })
    })

    test('interpretOperations ignores an insert after the root is unset', () => {
      expect(
        interpretOperations(snapshotOfRoot([]), [
          {type: 'unset', path: []},
          insertOperation,
        ]),
      ).toEqual({steps: [], patches: [{type: 'unset', path: []}]})
    })
  })

  describe('unusual changes', () => {
    const span = (key: string, text: string) => ({
      _type: 'span',
      _key: key,
      text,
      marks: [],
    })
    type Child = {[key: string]: JSONValue}
    const twoSpans = (key: string, first: Child, second: Child) => ({
      ...block(key, 'unused', ''),
      children: [first, second],
    })
    const replay = (value: Array<PortableTextBlock>, patches: Array<Patch>) => {
      const snapshot = snapshotOf(value)
      const {operations} = interpretPatches(snapshot, patches)
      expect(
        applyAll(value, interpretOperations(snapshot, operations).patches),
      ).toEqual(applyAll(value, patches))
    }

    const withExtra = (extra: Array<JSONValue>) =>
      ({...block('b1', 's1', 'foo'), extra}) as unknown as PortableTextBlock

    test('a replacing insert into an empty array inserts its items', () => {
      replay(
        [withExtra([])],
        [
          {
            type: 'insert',
            path: [0, 'extra', -1],
            position: 'replace',
            items: [{_key: 'x1', _type: 'object'}],
          },
        ],
      )
    })

    test('several keyless items inserted into an empty array are read', () => {
      replay(
        [withExtra([])],
        [
          {
            type: 'insert',
            path: [0, 'extra', 0],
            position: 'before',
            items: [1, 2],
          },
        ],
      )
    })

    test('an inc at a range changes nothing', () => {
      replay(
        [withExtra([1, 2])],
        [{type: 'inc', path: [0, 'extra', ['', '']], value: 3}],
      )
    })

    test('a range with a fractional bound changes nothing', () => {
      replay(
        [block('b1', 's1', 'foo'), block('b2', 's2', 'bar')],
        [{type: 'unset', path: [[0, 1.5]]}],
      )
    })

    test('items inserted before a node whose key one of them repeats keep their order', () => {
      replay(
        [block('b1', 's1', 'foo')],
        [
          {
            type: 'insert',
            path: [0],
            position: 'before',
            items: [block('b1', 's1', 'foo'), block('b2', 's2', 'bar')],
          },
        ],
      )
    })

    test('a keyed edit after a newcomer took the key changes the first match and leaves positions on the old holder', () => {
      const value = [
        {...block('b1', 's1', 'foo'), count: 2},
      ] as unknown as Array<PortableTextBlock>
      const patches: Array<Patch> = [
        {
          type: 'insert',
          path: [0],
          position: 'before',
          items: [{...block('b1', 's2', 'bar'), count: 8}],
        },
        {type: 'inc', path: [{_key: 'b1'}, 'count'], value: 3},
      ]
      replay(value, patches)
      const {steps} = interpretPatches(snapshotOf(value), patches)
      expect(mapPoint(steps, {path: p, offset: 2})).toEqual({
        path: p,
        offset: 2,
      })
    })

    test('an unset at a reversed range is read as Sanity applies it', () => {
      replay(
        [block('A', 'a', 'a'), block('B', 'b', 'b'), block('C', 'c', 'c')],
        [{type: 'unset', path: [[2, 1]]}],
      )
    })

    test('a set of a whole arrival returns plain data', () => {
      const {operations} = interpretPatches(
        snapshotOf([block('b1', 's1', 'foo')]),
        [
          {
            type: 'insert',
            path: [{_key: 'b1'}],
            position: 'after',
            items: [block('b2', 's2', 'bar')],
          },
          {type: 'set', path: [{_key: 'b2'}], value: block('b2', 's2', 'baz')},
        ],
      )
      for (const operation of operations) {
        const value = 'value' in operation ? operation.value : undefined
        const node = 'node' in operation ? operation.node : undefined
        for (const data of [value, node]) {
          if (typeof data === 'object' && data !== null) {
            expect(Object.getOwnPropertySymbols(data)).toEqual([])
          }
        }
      }
    })

    test('operations give the steps of the patches they were read from when an arrival is set whole', () => {
      const snapshot = snapshotOf([block('b1', 's1', 'foo')])
      const read = interpretPatches(snapshot, [
        {
          type: 'insert',
          path: [{_key: 'b1'}],
          position: 'after',
          items: [block('b2', 's2', 'bar')],
        },
        {type: 'set', path: [{_key: 'b2'}], value: block('b2', 's2', 'baz')},
        {
          type: 'diffMatchPatch',
          path: [{_key: 'b2'}, 'children', {_key: 's2'}, 'text'],
          value: textDiff('baz', 'bazz'),
        },
      ])
      expect(interpretOperations(snapshot, read.operations).steps).toEqual(
        read.steps,
      )
    })

    test('an unset by a key a newcomer took removes the newcomer and leaves the old holder', () => {
      const withNewcomer = interpretPatches(
        snapshotOf([block('X', 'x', 'xx'), block('A', 'a', 'foo')]),
        [
          {
            type: 'insert',
            path: [{_key: 'X'}],
            position: 'before',
            items: [block('A', 'n', 'new')],
          },
          {type: 'unset', path: [{_key: 'A'}]},
        ],
      )
      expect(
        mapPoint(withNewcomer.steps, {
          path: [{_key: 'A'}, 'children', {_key: 'a'}],
          offset: 2,
        }),
      ).toEqual({path: [{_key: 'A'}, 'children', {_key: 'a'}], offset: 2})
    })

    test('a range that starts before the array starts at the first item', () => {
      replay(
        [block('A', 'a', 'a'), block('B', 'b', 'b'), block('C', 'c', 'c')],
        [{type: 'set', path: [[-10, 1], 'style'], value: 'h1'}],
      )
    })

    test('a text edit two levels below a range changes nothing', () => {
      replay(
        [block('A', 'a', 'q'), block('B', 'b', 'q'), block('C', 'c', 'q')],
        [
          {
            type: 'diffMatchPatch',
            path: [[0, 2], 'children', 0, 'text'],
            value: textDiff('q', 'qx'),
          },
        ],
      )
    })

    test('a set two levels below a range changes nothing', () => {
      replay(
        [block('A', 'a', 'q'), block('B', 'b', 'q'), block('C', 'c', 'q')],
        [{type: 'set', path: [[0, 2], 'children', 0, 'text'], value: 'z'}],
      )
    })

    test('a span renamed inside a block put back carries its positions', () => {
      const {steps} = interpretPatches(
        snapshotOf([block('A', 'a', 'foobar'), block('B', 'b', 'x')]),
        [
          {type: 'unset', path: [{_key: 'A'}]},
          {
            type: 'insert',
            path: [{_key: 'B'}],
            position: 'after',
            items: [block('A', 'a', 'foobar')],
          },
          {
            type: 'set',
            path: [{_key: 'A'}, 'children', {_key: 'a'}, '_key'],
            value: 'a2',
          },
        ],
      )
      expect(
        mapPoint(steps, {
          path: [{_key: 'A'}, 'children', {_key: 'a'}],
          offset: 3,
        }),
      ).toEqual({path: [{_key: 'A'}, 'children', {_key: 'a2'}], offset: 3})
    })

    test('a block put back and then split carries the split text', () => {
      const {steps} = interpretPatches(
        snapshotOf([block('A', 'a', 'foobar'), block('B', 'b', 'x')]),
        [
          {type: 'unset', path: [{_key: 'A'}]},
          {
            type: 'insert',
            path: [{_key: 'B'}],
            position: 'after',
            items: [block('A', 'a', 'foobar')],
          },
          {
            type: 'diffMatchPatch',
            path: [{_key: 'A'}, 'children', {_key: 'a'}, 'text'],
            value: textDiff('foobar', 'foo'),
          },
          {
            type: 'insert',
            path: [{_key: 'A'}],
            position: 'after',
            items: [block('N', 'n', 'bar')],
          },
        ],
      )
      expect(
        mapPoint(steps, {
          path: [{_key: 'A'}, 'children', {_key: 'a'}],
          offset: 5,
        }),
      ).toEqual({path: [{_key: 'N'}, 'children', {_key: 'n'}], offset: 2})
    })

    test('a span renamed to a key its sibling holds leaves the sibling its positions and takes its own out', () => {
      const {steps} = interpretPatches(
        snapshotOf([
          twoSpans(
            'A',
            span('a', 'foo'),
            span('b', 'bar'),
          ) as PortableTextBlock,
        ]),
        [
          {
            type: 'set',
            path: [{_key: 'A'}, 'children', {_key: 'b'}, '_key'],
            value: 'a',
          },
        ],
      )
      const a = [{_key: 'A'}, 'children', {_key: 'a'}]
      const b = [{_key: 'A'}, 'children', {_key: 'b'}]
      expect(mapPoint(steps, {path: a, offset: 1})).toEqual({
        path: a,
        offset: 1,
      })
      expect(mapPoint(steps, {path: b, offset: 1})).toEqual(null)
    })

    test('a renamed arrival keeps the node inserted after it', () => {
      replay(
        [block('b1', 's1', 'foo')],
        [
          {
            type: 'insert',
            path: [{_key: 'b1'}],
            position: 'after',
            items: [block('b2', 's2', 'bar')],
          },
          {
            type: 'insert',
            path: [{_key: 'b2'}],
            position: 'after',
            items: [block('b3', 's3', 'baz')],
          },
          {type: 'set', path: [{_key: 'b2'}, '_key'], value: 'b4'},
        ],
      )
    })

    test('a renamed arrival that leaves keeps the node inserted after it', () => {
      replay(
        [block('b1', 's1', 'foo')],
        [
          {
            type: 'insert',
            path: [{_key: 'b1'}],
            position: 'after',
            items: [block('b2', 's2', 'bar')],
          },
          {
            type: 'insert',
            path: [{_key: 'b2'}],
            position: 'after',
            items: [block('b3', 's3', 'baz')],
          },
          {type: 'set', path: [{_key: 'b2'}, '_key'], value: 'b4'},
          {type: 'unset', path: [{_key: 'b4'}]},
        ],
      )
    })

    test('text typed into a keyless arrival is read', () => {
      replay(
        [block('b1', 's1', 'foo')],
        [
          {
            type: 'insert',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            position: 'after',
            items: [{_type: 'span', text: 'bar', marks: []}],
          },
          {
            type: 'diffMatchPatch',
            path: [{_key: 'b1'}, 'children', 1, 'text'],
            value: textDiff('bar', 'barx'),
          },
        ],
      )
    })

    test('a block put back and then edited is a move and an edit', () => {
      const value = [
        block('b1', 's1', 'foo'),
        block('b2', 's2', 'bar'),
      ] as Array<PortableTextBlock>
      const patches: Array<Patch> = [
        {type: 'unset', path: [{_key: 'b2'}]},
        {
          type: 'insert',
          path: [{_key: 'b1'}],
          position: 'before',
          items: [block('b2', 's2', 'bar')],
        },
        {
          type: 'diffMatchPatch',
          path: [{_key: 'b2'}, 'children', {_key: 's2'}, 'text'],
          value: textDiff('bar', 'xbar'),
        },
      ]
      replay(value, patches)
      const {steps} = interpretPatches(snapshotOf(value), patches)
      expect(
        mapPoint(steps, {
          path: [{_key: 'b2'}, 'children', {_key: 's2'}],
          offset: 1,
        }),
      ).toEqual({path: [{_key: 'b2'}, 'children', {_key: 's2'}], offset: 2})
    })

    test('an insert after an index range inserts once, after the range', () => {
      replay(
        [block('b1', 's1', 'foo'), block('b2', 's2', 'bar')],
        [
          {
            type: 'insert',
            path: [[0, 2]],
            position: 'after',
            items: [block('b3', 's3', 'baz')],
          },
        ],
      )
    })

    test('an insert into an empty document is read', () => {
      const {operations, steps} = interpretPatches(snapshotOf([]), [
        {
          type: 'insert',
          path: [0],
          position: 'before',
          items: [block('b1', 's1', 'foo')],
        },
      ])
      expect(operations).toEqual([
        {
          type: 'insert',
          path: [0],
          position: 'before',
          node: block('b1', 's1', 'foo'),
        },
      ])
      expect(steps).toEqual([])
    })

    test('a keyless arrival removed later in the change is read', () => {
      replay(
        [block('b1', 's1', 'foo')],
        [
          {
            type: 'insert',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            position: 'after',
            items: [{_type: 'span', text: 'bar', marks: []}],
          },
          {type: 'unset', path: [{_key: 'b1'}, 'children', 1]},
        ],
      )
    })

    test('a merge into a block renamed earlier in the change moves the following spans under its new key', () => {
      const value = [
        block('b1', 's1', 'foo'),
        twoSpans('b2', span('s2', 'bar'), span('s3', 'baz')),
      ] as Array<PortableTextBlock>
      const {steps} = interpretPatches(snapshotOf(value), [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
          value: textDiff('foo', 'foobar'),
        },
        {
          type: 'insert',
          path: [{_key: 'b1'}, 'children', {_key: 's1'}],
          position: 'after',
          items: [span('s3', 'baz')],
        },
        {type: 'set', path: [{_key: 'b1'}, '_key'], value: 'b9'},
        {type: 'unset', path: [{_key: 'b2'}]},
      ])
      expect(
        mapPoint(steps, {
          path: [{_key: 'b2'}, 'children', {_key: 's3'}],
          offset: 1,
        }),
      ).toEqual({path: [{_key: 'b9'}, 'children', {_key: 's3'}], offset: 1})
    })

    test('a merge moves a following span under the key it was renamed to', () => {
      const value = [
        block('b1', 's1', 'foo'),
        twoSpans('b2', span('s2', 'bar'), span('s3', 'baz')),
      ] as Array<PortableTextBlock>
      const {steps} = interpretPatches(snapshotOf(value), [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
          value: textDiff('foo', 'foobar'),
        },
        {
          type: 'insert',
          path: [{_key: 'b1'}, 'children', {_key: 's1'}],
          position: 'after',
          items: [span('s3', 'baz')],
        },
        {
          type: 'set',
          path: [{_key: 'b1'}, 'children', {_key: 's3'}, '_key'],
          value: 's4',
        },
        {type: 'unset', path: [{_key: 'b2'}]},
      ])
      expect(
        mapPoint(steps, {
          path: [{_key: 'b2'}, 'children', {_key: 's3'}],
          offset: 1,
        }),
      ).toEqual({path: [{_key: 'b1'}, 'children', {_key: 's4'}], offset: 1})
    })

    test('a split into a block renamed earlier in the change names its new key', () => {
      const {steps} = interpretPatches(snapshotOf([block('b1', 's1', 'foo')]), [
        {
          type: 'insert',
          path: [{_key: 'b1'}],
          position: 'after',
          items: [block('b2', 's2', 'oo')],
        },
        {type: 'set', path: [{_key: 'b2'}, '_key'], value: 'b3'},
        {
          type: 'diffMatchPatch',
          path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
          value: textDiff('foo', 'f'),
        },
      ])
      expect(
        mapPoint(steps, {
          path: [{_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 2,
        }),
      ).toEqual({path: [{_key: 'b3'}, 'children', {_key: 's2'}], offset: 1})
    })

    test('an edit to a span without a key leaves positions in its block where they are', () => {
      const value = [
        {
          ...block('b1', 's1', 'foo'),
          children: [
            {_type: 'span', _key: 's1', text: 'foo', marks: []},
            {_type: 'span', text: 'bar', marks: []},
          ],
        },
      ]
      const {steps} = interpretPatches(snapshotOf(value), [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'b1'}, 'children', 1, 'text'],
          value: textDiff('bar', 'barx'),
        },
      ])
      expect(mapPoint(steps, {path: p, offset: 2})).toEqual({
        path: p,
        offset: 2,
      })
    })

    test('an edit to a later block with a duplicate key leaves the first holder alone', () => {
      const {steps} = interpretPatches(
        snapshotOf([block('b1', 's1', 'foo'), block('b1', 's2', 'bar')]),
        [{type: 'set', path: [1, 'style'], value: 'h1'}],
      )
      expect(mapPoint(steps, {path: p, offset: 2})).toEqual({
        path: p,
        offset: 2,
      })
    })

    test('an indexed insert after a keyless arrival is read', () => {
      replay(
        [block('b1', 's1', 'foo')],
        [
          {
            type: 'insert',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            position: 'after',
            items: [{_type: 'span', text: 'bar', marks: []}],
          },
          {
            type: 'insert',
            path: [{_key: 'b1'}, 'children', 1],
            position: 'after',
            items: [span('s3', 'baz')],
          },
        ],
      )
    })

    test('a split keeps text typed into the moved span earlier in the change', () => {
      const value = [
        twoSpans('A', span('s', 'foo'), span('t', 'bar')),
      ] as Array<PortableTextBlock>
      const {steps} = interpretPatches(snapshotOf(value), [
        {
          type: 'diffMatchPatch',
          path: [{_key: 'A'}, 'children', {_key: 't'}, 'text'],
          value: textDiff('bar', 'bazr'),
        },
        {
          type: 'diffMatchPatch',
          path: [{_key: 'A'}, 'children', {_key: 's'}, 'text'],
          value: textDiff('foo', 'f'),
        },
        {
          type: 'insert',
          path: [{_key: 'A'}],
          position: 'after',
          items: [twoSpans('B', span('u', 'oo'), span('t', 'bazr'))],
        },
        {type: 'unset', path: [{_key: 'A'}, 'children', {_key: 't'}]},
      ])
      expect(
        mapPoint(steps, {
          path: [{_key: 'A'}, 'children', {_key: 't'}],
          offset: 2,
        }),
      ).toEqual({path: [{_key: 'B'}, 'children', {_key: 't'}], offset: 3})
    })

    test('text removed from the middle of a span is gone even when it is typed again after a paste', () => {
      const path = [{_key: 'b1'}, 'children', {_key: 's1'}]
      const text = [...path, 'text']
      const {steps} = interpretPatches(
        snapshotOf([block('b1', 's1', 'foo bar baz')]),
        [
          {
            type: 'diffMatchPatch',
            path: text,
            value: textDiff('foo bar baz', 'foo  baz'),
          },
          {
            type: 'diffMatchPatch',
            path: text,
            value: textDiff('foo  baz', 'foo X baz'),
          },
          {
            type: 'diffMatchPatch',
            path: text,
            value: textDiff('foo X baz', 'foo Xbar baz'),
          },
        ],
      )
      // "bar" is not the end of the span, so this is no paste: offset 5 clamps to 4,
      // "X" at 4 pushes it to 5, "bar" at 5 pushes it to 8.
      expect(mapPoint(steps, {path, offset: 5})).toEqual({path, offset: 8})
      expect(mapPoint(steps, {path, offset: 9})).toEqual({path, offset: 10})
    })

    test('a split does not undo a replacement of a span it moves', () => {
      const path = [{_key: 'A'}, 'children', {_key: 't'}]
      const {steps} = interpretPatches(
        snapshotOf([
          twoSpans('A', span('s', 'foo'), span('t', 'bar')),
        ] as Array<PortableTextBlock>),
        [
          {type: 'set', path, value: span('t', 'bar')},
          {
            type: 'diffMatchPatch',
            path: [{_key: 'A'}, 'children', {_key: 's'}, 'text'],
            value: textDiff('foo', 'f'),
          },
          {
            type: 'insert',
            path: [{_key: 'A'}],
            position: 'after',
            items: [twoSpans('B', span('u', 'oo'), span('t', 'bar'))],
          },
          {type: 'unset', path},
        ],
      )
      expect(mapPoint(steps, {path, offset: 2})).toEqual(null)
    })

    test('a split keeps text typed into the moved span between the split and the new block', () => {
      const path = [{_key: 'A'}, 'children', {_key: 't'}]
      const {steps} = interpretPatches(
        snapshotOf([
          twoSpans('A', span('s', 'foo'), span('t', 'bar')),
        ] as Array<PortableTextBlock>),
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'A'}, 'children', {_key: 's'}, 'text'],
            value: textDiff('foo', 'f'),
          },
          {
            type: 'diffMatchPatch',
            path: [...path, 'text'],
            value: textDiff('bar', 'bazr'),
          },
          {
            type: 'insert',
            path: [{_key: 'A'}],
            position: 'after',
            items: [twoSpans('B', span('u', 'oo'), span('t', 'bazr'))],
          },
          {type: 'unset', path},
        ],
      )
      expect(mapPoint(steps, {path, offset: 2})).toEqual({
        path: [{_key: 'B'}, 'children', {_key: 't'}],
        offset: 3,
      })
    })

    test('a merge whose target span was renamed earlier in the change is read', () => {
      const {steps} = interpretPatches(
        snapshotOf([
          block('A', 'a', 'foo'),
          twoSpans('B', span('b', 'bar'), span('c', 'baz')),
        ] as Array<PortableTextBlock>),
        [
          {
            type: 'diffMatchPatch',
            path: [{_key: 'A'}, 'children', {_key: 'a'}, 'text'],
            value: textDiff('foo', 'foobar'),
          },
          {
            type: 'insert',
            path: [{_key: 'A'}, 'children', {_key: 'a'}],
            position: 'after',
            items: [span('c', 'baz')],
          },
          {
            type: 'set',
            path: [{_key: 'A'}, 'children', {_key: 'a'}, '_key'],
            value: 'a2',
          },
          {type: 'unset', path: [{_key: 'B'}]},
        ],
      )
      expect(
        mapPoint(steps, {
          path: [{_key: 'B'}, 'children', {_key: 'b'}],
          offset: 1,
        }),
      ).toEqual({path: [{_key: 'A'}, 'children', {_key: 'a2'}], offset: 4})
    })

    test('a block put back unchanged stays a move when its text is also appended elsewhere', () => {
      const {steps} = interpretPatches(
        snapshotOf([block('A', 'a', 'foo'), block('B', 'b', 'bar')]),
        [
          {type: 'unset', path: [{_key: 'B'}]},
          {
            type: 'insert',
            path: [{_key: 'A'}],
            position: 'after',
            items: [block('B', 'b', 'bar')],
          },
          {
            type: 'diffMatchPatch',
            path: [{_key: 'A'}, 'children', {_key: 'a'}, 'text'],
            value: textDiff('foo', 'foobar'),
          },
        ],
      )
      expect(
        mapPoint(steps, {
          path: [{_key: 'B'}, 'children', {_key: 'b'}],
          offset: 1,
        }),
      ).toEqual({path: [{_key: 'B'}, 'children', {_key: 'b'}], offset: 1})
    })
  })

  describe('arrivals that leave in the same change', () => {
    const seed = [block('A', 'a', 'foo')]
    const insert = (
      key: string,
      position: 'before' | 'after',
      anchor: string,
    ) =>
      ({
        type: 'insert',
        path: [{_key: anchor}],
        position,
        items: [block(key, `${key}s`, key)],
      }) satisfies Patch
    const replay = (patches: Array<Patch>) => {
      const snapshot = snapshotOf(seed)
      const {operations} = interpretPatches(snapshot, patches)
      expect(
        applyAll(seed, interpretOperations(snapshot, operations).patches),
      ).toEqual(applyAll(seed, patches))
    }

    test('keeps the order of the nodes placed around it', () => {
      replay([
        insert('T', 'after', 'A'),
        insert('B', 'before', 'T'),
        insert('C', 'after', 'T'),
        {type: 'unset', path: [{_key: 'T'}]},
      ])
    })

    test('a node placed next to it can still leave', () => {
      replay([
        insert('T', 'after', 'A'),
        insert('B', 'before', 'T'),
        {type: 'unset', path: [{_key: 'T'}]},
        {type: 'unset', path: [{_key: 'B'}]},
      ])
    })

    test('a node placed next to it keeps later edits', () => {
      replay([
        insert('T', 'after', 'A'),
        insert('B', 'before', 'T'),
        {type: 'unset', path: [{_key: 'T'}]},
        {type: 'set', path: [{_key: 'B'}, 'style'], value: 'h1'},
      ])
    })
  })

  test('a split whose following span was edited earlier in the change carries it', () => {
    const value = [
      {
        ...block('A', 's', 'foo'),
        children: [
          {_type: 'span', _key: 's', text: 'foo', marks: []},
          {_type: 'span', _key: 't', text: 'bar', marks: []},
        ],
      },
    ]
    const {steps} = interpretPatches(snapshotOf(value), [
      {
        type: 'diffMatchPatch',
        path: [{_key: 'A'}, 'children', {_key: 's'}, 'text'],
        value: stringifyPatches(makePatches('foo', 'f')),
      },
      {
        type: 'diffMatchPatch',
        path: [{_key: 'A'}, 'children', {_key: 't'}, 'text'],
        value: stringifyPatches(makePatches('bar', 'barbaz')),
      },
      {
        type: 'insert',
        path: [{_key: 'A'}],
        position: 'after',
        items: [
          {
            ...block('B', 'u', 'oo'),
            children: [
              {_type: 'span', _key: 'u', text: 'oo', marks: []},
              {_type: 'span', _key: 't', text: 'barbaz', marks: []},
            ],
          },
        ],
      },
      {type: 'unset', path: [{_key: 'A'}, 'children', {_key: 't'}]},
    ])
    expect(
      mapPoint(steps, {
        path: [{_key: 'A'}, 'children', {_key: 't'}],
        offset: 1,
      }),
    ).toEqual({path: [{_key: 'B'}, 'children', {_key: 't'}], offset: 1})
  })

  describe('a split or merge whose moved nodes are changed later in the change', () => {
    const span = (key: string, text: string, marks: Array<string> = []) => ({
      _type: 'span',
      _key: key,
      text,
      marks,
    })
    const textBlock = (
      key: string,
      children: Array<ReturnType<typeof span>>,
    ) => ({
      _type: 'block',
      _key: key,
      style: 'normal',
      markDefs: [],
      children,
    })
    const dmp = (
      blockKey: string,
      spanKey: string,
      from: string,
      to: string,
    ): Patch => ({
      type: 'diffMatchPatch',
      path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
      value: textDiff(from, to),
    })
    const splitSeed = [
      textBlock('b1', [span('s1', 'foobar'), span('s2', 'Z', ['strong'])]),
    ]
    const splitPatches = (
      arrival: ReturnType<typeof textBlock>,
    ): Array<Patch> => [
      dmp('b1', 's1', 'foobar', 'foo'),
      {
        type: 'insert',
        path: [{_key: 'b1'}],
        position: 'after',
        items: [arrival],
      },
      {type: 'unset', path: [{_key: 'b1'}, 'children', {_key: 's2'}]},
    ]

    test('a mid-block split counts text ahead of the tail in the new block', () => {
      const patches = splitPatches(
        textBlock('b2', [span('n1', 'Xbar'), span('s2', 'Z', ['strong'])]),
      )
      const {steps} = interpretPatches(snapshotOf(splitSeed), patches)
      // "foobar" became "foo" and "Xbar": the "r" at 5 sits after "X" and "ba".
      expect(
        mapPoint(steps, {
          path: [{_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 5,
        }),
      ).toEqual({
        path: [{_key: 'b2'}, 'children', {_key: 'n1'}],
        offset: 3,
      })
    })

    test('a mid-block split names a moved span renamed later in the change', () => {
      const patches = [
        ...splitPatches(
          textBlock('b2', [span('n1', 'bar'), span('s2', 'Z', ['strong'])]),
        ),
        {
          type: 'set',
          path: [{_key: 'b2'}, 'children', {_key: 's2'}, '_key'],
          value: 'R',
        } satisfies Patch,
      ]
      const {steps} = interpretPatches(snapshotOf(splitSeed), patches)
      expect(
        mapPoint(steps, {
          path: [{_key: 'b1'}, 'children', {_key: 's2'}],
          offset: 1,
        }),
      ).toEqual({path: [{_key: 'b2'}, 'children', {_key: 'R'}], offset: 1})
    })

    test('a mid-block split names the first span renamed later in the change', () => {
      const patches = [
        ...splitPatches(
          textBlock('b2', [span('n1', 'bar'), span('s2', 'Z', ['strong'])]),
        ),
        {
          type: 'set',
          path: [{_key: 'b2'}, 'children', {_key: 'n1'}, '_key'],
          value: 'R',
        } satisfies Patch,
      ]
      const {steps} = interpretPatches(snapshotOf(splitSeed), patches)
      expect(
        mapPoint(steps, {
          path: [{_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 5,
        }),
      ).toEqual({path: [{_key: 'b2'}, 'children', {_key: 'R'}], offset: 2})
    })

    test('a merge names a moved span renamed later in the change', () => {
      const value = [
        textBlock('b1', [span('s1', 'foo')]),
        textBlock('b2', [span('t1', 'ba'), span('t2', 'Z', ['strong'])]),
      ]
      const {steps} = interpretPatches(snapshotOf(value), [
        dmp('b1', 's1', 'foo', 'fooba'),
        {
          type: 'insert',
          path: [{_key: 'b1'}, 'children', {_key: 's1'}],
          position: 'after',
          items: [span('t2', 'Z', ['strong'])],
        },
        {type: 'unset', path: [{_key: 'b2'}]},
        {
          type: 'set',
          path: [{_key: 'b1'}, 'children', {_key: 't2'}, '_key'],
          value: 'R',
        },
      ])
      expect(
        mapPoint(steps, {
          path: [{_key: 'b2'}, 'children', {_key: 't2'}],
          offset: 1,
        }),
      ).toEqual({path: [{_key: 'b1'}, 'children', {_key: 'R'}], offset: 1})
    })

    test('deleting a word that is not the end of the span and typing it elsewhere is not a paste', () => {
      const value = [textBlock('b1', [span('s1', 'aa BAD cc dd')])]
      const {steps} = interpretPatches(snapshotOf(value), [
        dmp('b1', 's1', 'aa BAD cc dd', 'aa  cc dd'),
        dmp('b1', 's1', 'aa  cc dd', 'aa XY cc dd'),
        dmp('b1', 's1', 'aa XY cc dd', 'aa XYBAD cc dd'),
      ])
      // Without pairing: remove.text(3, "BAD") clamps @4 to @3; insert.text at
      // 3 (length 2) pushes it to @5; insert.text at 5 (length 3) pushes it to
      // @8, because a point at the insert offset moves after it by default.
      expect(
        mapPoint(steps, {
          path: [{_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 4,
        }),
      ).toEqual({path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 8})
    })
  })
})

describe('operations reproduce every recorded change', () => {
  for (const file of captures) {
    test(`replays ${file}`, () => {
      const capture: Capture = JSON.parse(
        readFileSync(join(fixtures, 'wire-catalogue', file), 'utf8'),
      )
      const schema = compileSchema(capture.schema)
      const snapshot = {
        context: {
          schema,
          containers: compileContainers(schema, [
            {kind: 'container', type: 'callout', arrayField: 'content'},
            {kind: 'container', type: 'aside', arrayField: 'content'},
          ]),
          value: capture.seedValue,
        },
      }
      const {operations} = interpretPatches(snapshot, capture.patches)
      const {patches} = interpretOperations(snapshot, operations)
      expect(applyAll(capture.seedValue, patches)).toEqual(
        applyAll(capture.seedValue, capture.patches),
      )
    })
  }
})
