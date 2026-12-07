# @portabletext/traversal

## 1.1.0

### Minor Changes

- [#3852](https://github.com/portabletext/editor/pull/3852) [`07628e1`](https://github.com/portabletext/editor/commit/07628e1002b732b8f12a669cb4f5263dda6bbcf3) Thanks [@christianhg](https://github.com/christianhg)! - feat: look up nodes in a Portable Text document with `@portabletext/traversal`
  
  `@portabletext/traversal` now finds and walks the nodes of a plain Portable Text document, with no editor. Build a snapshot from the document, its schema and the containers from `compileContainers`, then pass it to a lookup:
  
  ```ts
  import {compileSchema, defineSchema} from '@portabletext/schema'
  import {compileContainers, getNode} from '@portabletext/traversal'
  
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
  
  The new functions are the same as the editor's traversal functions: `comparePoints`, `getAncestor`, `getAncestors`, `getAnnotation`, `getBlock`, `getChildren`, `getContainer`, `getContainerChildren`, `getEnclosingBlock`, `getFirstChild`, `getLastChild`, `getLeaf`, `getNode`, `getParent`, `getPathSubSchema`, `getSibling`, `getSpan`, `getTextBlock`, `getUnionSchema`, `hasNode`, `isBlock`, `isInline`, `isLeafObject` and `rangeIntersects`, plus `compileContainers`. The exported types are `TraversalSnapshot`, `Node`, `ContainerDeclaration`, `BlockObjectDeclaration`, `TextBlockDeclaration`, `SpanDeclaration`, `InlineObjectDeclaration`, `DecoratorDeclaration`, `AnnotationDeclaration`, `Containers`, `RegisteredContainer`, `RegisteredPositional`, `EditorSelection`, `EditorSelectionPoint` and `TextDirection`.
  
  `compileContainers` accepts an editor container registration as it is: `render`, text block entries and `'*'` block object entries are accepted and ignored. It skips a declaration whose type or field isn't in the schema with a `console.warn`. When a type is declared twice, it keeps the first declaration and warns. A snapshot can carry an optional `indexMap` from serialized keyed paths to sibling indexes, as an editor snapshot does. Lookups use it as a shortcut and give the same results without it.

### Patch Changes

- [#3864](https://github.com/portabletext/editor/pull/3864) [`58c3344`](https://github.com/portabletext/editor/commit/58c33442824699850fb90cf7cb5b779f2fffacee) Thanks [@christianhg](https://github.com/christianhg)! - fix: prefer inline shapes with the requested container array

- [#3852](https://github.com/portabletext/editor/pull/3852) [`dec49f6`](https://github.com/portabletext/editor/commit/dec49f6e3b095e870e9899153c366d7260f376d8) Thanks [@christianhg](https://github.com/christianhg)! - fix: require a string `_key` in path segments and compare index tuples by their bounds
  
  `pathEquals` and `pathContains` now compare index tuples such as `[0, '']` by their bounds, so two tuples built separately match where previously only the same array did. An empty string and an omitted bound mean the same open end.
  
  `isKeyedSegment` now requires a string `_key`, so `{_key: 1}` and `{_key: undefined}` are no longer keyed segments. `pathEquals` and `pathContains` match nothing at a segment with a `_key` that isn't a string, or at a segment that is neither a key, a field name, an index nor an index tuple (such as `undefined`), not even the same segment. `pathContains` also returns `false` when the descendant holds such a segment past the ancestor, so the empty path contains every valid path.
  
  ```ts
  import {isKeyedSegment, pathEquals} from '@portabletext/traversal'
  
  pathEquals([{_key: 'b1'}, 'children', [0, '']], [{_key: 'b1'}, 'children', [0, '']])
  // true (previously false)
  isKeyedSegment({_key: 1})
  // false (previously true)
  ```

- [#3867](https://github.com/portabletext/editor/pull/3867) [`af41a64`](https://github.com/portabletext/editor/commit/af41a6411e2e873a1325ccdf9320ebb28b7bf789) Thanks [@christianhg](https://github.com/christianhg)! - fix: skip container declarations for the text block type, which holds spans, not blocks

## 1.0.2

### Patch Changes

- Updated dependencies [[`fe227d2`](https://github.com/portabletext/editor/commit/fe227d2fc048822f02543cae1201a05e2fe3a568)]:
  - @portabletext/patches@4.0.0

## 1.0.1

### Patch Changes

- Updated dependencies [[`99979cf`](https://github.com/portabletext/editor/commit/99979cf5dc3c124ae210625363849418cce0ad8e)]:
  - @portabletext/patches@3.0.7
