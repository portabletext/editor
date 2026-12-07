// Keep in sync with `packages/editor/src/traversal/get-container-children.test.ts`.
import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {getContainerChildren} from './get-container-children'
import {resolveTestbedContainers} from './node-traversal-testbed'

describe(getContainerChildren.name, () => {
  const schema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    }),
  )
  const containers = resolveTestbedContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
  ])

  test('a container with a missing content field has no children', () => {
    const keyGenerator = createTestKeyGenerator()
    const callout = {_type: 'callout', _key: keyGenerator()}

    expect(getContainerChildren(containers, callout)).toEqual({
      children: [],
      container: containers.get('callout'),
    })
  })

  test('a container whose content field is not an array has no children', () => {
    const keyGenerator = createTestKeyGenerator()
    const callout = {_type: 'callout', _key: keyGenerator(), content: 'foo'}

    expect(getContainerChildren(containers, callout)).toEqual({
      children: [],
      container: containers.get('callout'),
    })
  })
})

describe(`${getContainerChildren.name} with a type that is a text block in one field and a container elsewhere`, () => {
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
        {
          name: 'paragraph',
          fields: [{name: 'body', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    }),
  )
  const containers = resolveTestbedContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'paragraph', arrayField: 'body'},
  ])

  test('a text block in the field that renames it is not a container', () => {
    const keyGenerator = createTestKeyGenerator()
    const paragraph = {
      _type: 'paragraph',
      _key: keyGenerator(),
      children: [{_type: 'span', _key: keyGenerator(), text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
      body: [],
    }

    expect(
      getContainerChildren(containers, paragraph, containers.get('callout')),
    ).toEqual(undefined)
  })

  test('the same type at the root is a container', () => {
    const keyGenerator = createTestKeyGenerator()
    const block = {
      _type: 'block',
      _key: keyGenerator(),
      children: [{_type: 'span', _key: keyGenerator(), text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const paragraph = {_type: 'paragraph', _key: keyGenerator(), body: [block]}

    expect(getContainerChildren(containers, paragraph)).toEqual({
      children: [block],
      container: containers.get('paragraph'),
    })
  })
})
