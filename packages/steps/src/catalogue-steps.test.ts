import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import type {Patch} from '@portabletext/patches'
import {
  compileSchema,
  defineSchema,
  isTextBlock,
  type PortableTextBlock,
} from '@portabletext/schema'
import {
  compileSchema as compileStepsSchema,
  type Schema as StepsSchema,
} from '@portabletext/schema'
import {fromTextspec, createTestKeyGenerator} from '@portabletext/test'
import type {
  Containers as StepsContainers,
  Node as StepsNode,
} from '@portabletext/traversal'
import {describe, expect, test} from 'vitest'
import {interpretPatches} from './interpret-patches'
import {mapPoint, type Step} from './step-mapper'
function readFixture(scenario: string): {
  seed: string | Array<PortableTextBlock>
  patches: Array<Patch>
} {
  const file =
    scenario === 'span-merge-cosmetic'
      ? `${scenario}.json`
      : `${scenario}@root.json`
  const capture = JSON.parse(
    readFileSync(
      join(import.meta.dirname, '../fixtures/wire-catalogue', file),
      'utf8',
    ),
  )
  return {
    seed:
      scenario === 'block-merge-duplicate-keys'
        ? capture.seedValue
        : capture.seed,
    patches: capture.patches,
  }
}
function seedFromTextspec(
  textspec: string,
  schemaDefinition = defineSchema({}),
): Array<PortableTextBlock> {
  const compiledSchema = compileSchema(schemaDefinition)
  const {blocks} = fromTextspec(
    {schema: compiledSchema, keyGenerator: createTestKeyGenerator()},
    textspec,
  )
  return blocks.map((block) =>
    isTextBlock({schema: compiledSchema}, block)
      ? {style: 'normal', markDefs: [], ...block}
      : block,
  )
}

describe(interpretPatches.name, () => {
  test('block-split reads as one split', () => {
    const fixture = readFixture('block-split')
    const seed = seedFromTextspec(fixture.seed as string)

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
        to: [{_key: 'k4'}, 'children', {_key: 'k1'}],
      },
    ] satisfies Array<Step>)
  })

  test('block-split-multi-span splits the span and moves the spans after it', () => {
    const fixture = readFixture('block-split-multi-span')
    const seed = seedFromTextspec(
      fixture.seed as string,
      defineSchema({decorators: [{name: 'strong'}]}),
    )

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        to: [{_key: 'k6'}, 'children', {_key: 'k1'}],
      },
      {
        type: 'move',
        from: [{_key: 'k0'}, 'children', {_key: 'k2'}],
        to: [{_key: 'k6'}, 'children', {_key: 'k2'}],
      },
      {
        type: 'move',
        from: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        to: [{_key: 'k6'}, 'children', {_key: 'k3'}],
      },
    ] satisfies Array<Step>)
  })

  test('block-split-multi-span keeps a caret on the retained head span from being dragged into the reinserted duplicate key', () => {
    const fixture = readFixture('block-split-multi-span')
    const seed = seedFromTextspec(
      fixture.seed as string,
      defineSchema({decorators: [{name: 'strong'}]}),
    )

    const change = stepsOf({value: seed}, fixture.patches)

    for (let offset = 0; offset < 2; offset++) {
      expect(
        mapPoint(change, {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset,
        }),
      ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset})
    }

    expect(
      mapPoint(
        change,
        {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        {affinity: 'backward'},
      ),
    ).toEqual({path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2})
    expect(
      mapPoint(change, {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 2,
      }),
    ).toEqual({path: [{_key: 'k6'}, 'children', {_key: 'k1'}], offset: 0})
  })

  test('decorator-add-mid-span carves the span in three with two splits', () => {
    const fixture = readFixture('decorator-add-mid-span')
    const seed = seedFromTextspec(
      fixture.seed as string,
      defineSchema({decorators: [{name: 'strong'}]}),
    )

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 7},
        to: [{_key: 'k0'}, 'children', {_key: 'k4'}],
      },
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
        to: [{_key: 'k0'}, 'children', {_key: 'k5'}],
      },
    ] satisfies Array<Step>)
  })

  test('type-text yields a single insert', () => {
    const fixture = readFixture('type-text')
    const seed = seedFromTextspec(fixture.seed as string)

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'insert.text',
        path: [
          {
            _key: 'k0',
          },
          'children',
          {
            _key: 'k1',
          },
        ],
        offset: 11,
        length: 4,
      },
    ] satisfies Array<Step>)
  })

  test('delete-within-span yields a single removal', () => {
    const fixture = readFixture('delete-within-span')
    const seed = seedFromTextspec(fixture.seed as string)

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'remove.text',
        path: [
          {
            _key: 'k0',
          },
          'children',
          {
            _key: 'k1',
          },
        ],
        offset: 4,
        length: 3,
      },
    ] satisfies Array<Step>)
  })

  test('span-merge-cosmetic merges the absorbed span into its neighbour', () => {
    const fixture = readFixture('span-merge-cosmetic')
    const seed = fixture.seed as Array<PortableTextBlock>

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k2'}],
        offset: 3,
        length: 1,
      },
      {
        type: 'merge',
        from: [{_key: 'k0'}, 'children', {_key: 'k2'}],
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
      },
      {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k2'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 8},
      },
    ] satisfies Array<Step>)
  })

  test('block-merge-backspace merges the deleted block into the surviving span', () => {
    const fixture = readFixture('block-merge-backspace')
    const seed = seedFromTextspec(fixture.seed as string)

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'merge',
        from: [{_key: 'k2'}, 'children', {_key: 'k3'}],
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
      {
        type: 'unset',
        path: [{_key: 'k2'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      },
    ] satisfies Array<Step>)
  })

  test('block-merge-duplicate-keys moves each renamed child by its original key', () => {
    const fixture = readFixture('block-merge-duplicate-keys')
    const seed = fixture.seed as Array<PortableTextBlock>

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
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
        type: 'merge',
        from: [{_key: 'kB'}, 'children', {_key: 'k2'}],
        at: {path: [{_key: 'kA'}, 'children', {_key: 's3'}], offset: 4},
      },
      {
        type: 'move',
        from: [{_key: 'kB'}, 'children', {_key: 'k3'}],
        to: [{_key: 'kA'}, 'children', {_key: 'k3'}],
      },
      {
        type: 'move',
        from: [{_key: 'kB'}, 'children', {_key: 'k4'}],
        to: [{_key: 'kA'}, 'children', {_key: 'k4'}],
      },
      {
        type: 'unset',
        path: [{_key: 'kB'}],
        nearest: {path: [{_key: 'kA'}, 'children', {_key: 's3'}], offset: 4},
      },
    ] satisfies Array<Step>)

    const movedCaret = {
      path: [{_key: 'kB'}, 'children', {_key: 's3'}],
      offset: 3,
    }

    expect(mapPoint(change, movedCaret)).toEqual({
      path: [{_key: 'kA'}, 'children', {_key: 'k4'}],
      offset: 3,
    })

    for (const untouchedCaret of [
      {path: [{_key: 'kA'}, 'children', {_key: 's1'}], offset: 2},
      {path: [{_key: 'kA'}, 'children', {_key: 's2'}], offset: 1},
      {path: [{_key: 'kA'}, 'children', {_key: 's3'}], offset: 2},
    ]) {
      expect(mapPoint(change, untouchedCaret)).toEqual(untouchedCaret)
    }
  })

  test('annotation-add-mid-span carves the span in three with two splits', () => {
    const fixture = readFixture('annotation-add-mid-span')
    const seed = seedFromTextspec(
      fixture.seed as string,
      defineSchema({
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
    )

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 7},
        to: [{_key: 'k0'}, 'children', {_key: 'k5'}],
      },
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
        to: [{_key: 'k0'}, 'children', {_key: 'k6'}],
      },
    ] satisfies Array<Step>)
  })

  test('annotation-remove merges both flanks back into the surviving span', () => {
    const fixture = readFixture('annotation-remove')
    const seed = seedFromTextspec(
      fixture.seed as string,
      defineSchema({
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
    )

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'merge',
        from: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
      },
      {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 7},
      },
      {
        type: 'merge',
        from: [{_key: 'k0'}, 'children', {_key: 'k4'}],
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 7},
      },
      {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k4'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 11},
      },
    ] satisfies Array<Step>)
  })

  test('block-move reads as a move of the dragged block', () => {
    const fixture = readFixture('block-move')
    const seed = seedFromTextspec(fixture.seed as string)

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {type: 'move', from: [{_key: 'k0'}], to: [{_key: 'k0'}]},
    ] satisfies Array<Step>)
  })

  test('decorator-remove-sub-range carves the span in three with two splits', () => {
    const fixture = readFixture('decorator-remove-sub-range')
    const seed = seedFromTextspec(
      fixture.seed as string,
      defineSchema({decorators: [{name: 'strong'}]}),
    )

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 7},
        to: [{_key: 'k0'}, 'children', {_key: 'k4'}],
      },
      {
        type: 'split',
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
        to: [{_key: 'k0'}, 'children', {_key: 'k5'}],
      },
    ] satisfies Array<Step>)
  })

  test('decorator-remove-whole-span merges both flanks back into the surviving span', () => {
    const fixture = readFixture('decorator-remove-whole-span')
    const seed = seedFromTextspec(
      fixture.seed as string,
      defineSchema({decorators: [{name: 'strong'}]}),
    )

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'merge',
        from: [{_key: 'k0'}, 'children', {_key: 'k2'}],
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
      },
      {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k2'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 7},
      },
      {
        type: 'merge',
        from: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        at: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 7},
      },
      {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
        nearest: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 11},
      },
    ] satisfies Array<Step>)
  })

  test('insert-blocks-auto leaves one insertion into the target', () => {
    const fixture = readFixture('insert-blocks-auto')
    const seed = seedFromTextspec(fixture.seed as string)

    const change = stepsOf({value: seed}, fixture.patches)

    expect(change).toEqual([
      {
        type: 'insert.text',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
        length: 3,
      },
    ] satisfies Array<Step>)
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
