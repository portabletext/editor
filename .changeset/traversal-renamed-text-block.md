---
'@portabletext/traversal': patch
---

fix: treat text blocks renamed in a container field as text blocks

A container field can accept text blocks under their own name with `{type: 'block', name: 'paragraph'}` in its `of`. Lookups inside such a field now treat those nodes as text blocks: `getTextBlock` returns them, `getChildren` returns their spans, `getNode`, `getSpan` and `getAncestors` reach into their `children`, `getAnnotation` returns their annotations, `isLeafObject` no longer counts them as leaf objects, and `getPathSubSchema` at a span inside them returns the container's sub-schema:

```ts
import {compileSchema, defineSchema} from '@portabletext/schema'
import {compileContainers, getChildren, getTextBlock} from '@portabletext/traversal'

const schema = compileSchema(
  defineSchema({
    blockObjects: [
      {
        name: 'callout',
        fields: [{name: 'content', type: 'array', of: [{type: 'block', name: 'paragraph'}]}],
      },
    ],
  }),
)
const containers = compileContainers(schema, [{kind: 'container', type: 'callout', arrayField: 'content'}])
const span = {_type: 'span', _key: 's0', text: 'foo', marks: []}
const paragraph = {_type: 'paragraph', _key: 'b0', children: [span], markDefs: [], style: 'normal'}
const snapshot = {context: {schema, containers, value: [{_type: 'callout', _key: 'c0', content: [paragraph]}]}}

getTextBlock(snapshot, [{_key: 'c0'}, 'content', {_key: 'b0'}])
// {node: paragraph, path: [{_key: 'c0'}, 'content', {_key: 'b0'}]}
// Previously: undefined

getChildren(snapshot, [{_key: 'c0'}, 'content', {_key: 'b0'}])
// [{node: span, path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}]}]
// Previously: []
```

The name only applies in the field that declares it: a `paragraph` node at the root of this document is still an object, not a text block. In that field, `getContainer` and `getContainerChildren` no longer treat the text block as a container, even when the same type is registered as a container elsewhere. `compileContainers` also skips a container declaration for a renamed text block type in the field that renames it, and warns that the type is the text block type instead of reporting it as not found.
