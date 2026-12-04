---
'@portabletext/traversal': minor
---

feat: look up nodes in a Portable Text document with `@portabletext/traversal`

`@portabletext/traversal` now finds and walks the nodes of a plain Portable Text document, with no editor. Build a snapshot from the document, its schema and the containers from `compileContainers` in `@portabletext/schema`, then pass it to a lookup:

```ts
import {
  compileContainers,
  compileSchema,
  defineSchema,
} from '@portabletext/schema'
import {getNode} from '@portabletext/traversal'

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

const snapshot = {
  context: {
    schema,
    containers: compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
    ]),
    value: [
      {
        _type: 'callout',
        _key: 'c1',
        content: [
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'foo'}],
          },
        ],
      },
    ],
  },
}

getNode(snapshot, [0, 'content', 0])
// {node: {_type: 'block', _key: 'b1', ...}, path: [{_key: 'c1'}, 'content', {_key: 'b1'}]}
```

The new functions are the same as the editor's traversal functions: `comparePoints`, `getAncestor`, `getAncestors`, `getAnnotation`, `getBlock`, `getChildren`, `getContainer`, `getContainerChildren`, `getEnclosingBlock`, `getFirstChild`, `getLastChild`, `getLeaf`, `getNode`, `getParent`, `getPathSubSchema`, `getSibling`, `getSpan`, `getTextBlock`, `getUnionSchema`, `hasNode`, `isBlock`, `isInline`, `isLeafObject` and `rangeIntersects`. The exported types are `TraversalSnapshot`, `Node`, `EditorSelection`, `EditorSelectionPoint` and `TextDirection`.

A snapshot can carry an optional `indexMap` from serialized keyed paths to sibling indexes, as an editor snapshot does. Lookups use it as a shortcut and give the same results without it.
