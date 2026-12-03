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
