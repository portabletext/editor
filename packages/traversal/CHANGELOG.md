# @portabletext/traversal

## 1.2.0-next.0

### Minor Changes

- [#3921](https://github.com/portabletext/editor/pull/3921) [`a79f6c6`](https://github.com/portabletext/editor/commit/a79f6c6d71a1053f2107545d2aba11366b5f7f27) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `getNearestSpan`
  
  `getNearestSpan` finds the span before or after a path in document order, skipping the subtree at that path, so the span it returns still exists once the node at that path is removed. A path that names no node returns `undefined`, and a path that ends in data, such as an annotation, looks out from the node that owns the data:
  
  ```ts
  getNearestSpan(snapshot, [{_key: 'i1'}], {direction: 'backward'})
  // {node: {_type: 'span', _key: 's1', ...}, path: [{_key: 'b1'}, 'children', {_key: 's1'}]}
  ```

- [#3939](https://github.com/portabletext/editor/pull/3939) [`172940c`](https://github.com/portabletext/editor/commit/172940c15bfd5ab050e49812607a9ce17fa2abb9) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `isTextBlockIn`
  
  `isTextBlockIn(schema, of, node)` tells you whether a node you already hold is a text block in an array field, given the field's `of`, or at the document root when `of` is `undefined`. A field that renames the text block accepts only the new name:
  
  ```ts
  import {isTextBlockIn} from '@portabletext/traversal'
  
  const of = [{type: 'block', name: 'paragraph'}]
  
  isTextBlockIn(schema, of, {_type: 'paragraph', _key: 'p1', children: []}) // true
  isTextBlockIn(schema, of, {_type: 'block', _key: 'b1', children: []}) // false
  ```

- [#3941](https://github.com/portabletext/editor/pull/3941) [`52621af`](https://github.com/portabletext/editor/commit/52621afef9f60fea2a9dc63d5f1cade06fe28995) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `getEnclosingContainer`
  
  `getEnclosingContainer` gets the registered container a path sits inside, together with the `of` of the field that holds the node: the schema definitions that field accepts there. The container is the nearest ancestor registered as a container at its own position, so a container registered only inside another one is found where it applies. Text blocks and spans on the way up are skipped, so a span gets the container holding its text block. A path at the document root, a path with no registered container above it, and a path that names no node all return `undefined`:
  
  ```ts
  getEnclosingContainer(snapshot, [
    {_key: 'c1'},
    'content',
    {_key: 'b2'},
    'children',
    {_key: 's2'},
  ])
  // {of: [{type: 'block', styles: [...], ...}], path: [{_key: 'c1'}]}
  ```

- [#3880](https://github.com/portabletext/editor/pull/3880) [`6245b7a`](https://github.com/portabletext/editor/commit/6245b7aa4bd6342d691d8cc11e25857efcd6cb7f) Thanks [@christianhg](https://github.com/christianhg)! - feat: export `walkPath` and `getNodes`
  
  `getNodes(snapshot, options)` iterates the nodes of a document in document order, each as `{node, path}`, with a node before its own descendants. `at` limits it to the descendants of one node, `from` and `to` bound it to the nodes between two paths (inclusive, so the ancestors of `from` and `to` are in range but the descendants of `to` are not), `direction: 'backward'` visits siblings in reverse order (still with each node before its descendants), and `match` filters what it yields:
  
  ```ts
  import {getNodes} from '@portabletext/traversal'
  
  // value: [b0: 'foo', b1: 'bar', b2: 'baz'], one span each
  const nodes = [
    ...getNodes(snapshot, {
      from: [{_key: 'b1'}],
      to: [{_key: 'b2'}],
    }),
  ].map((entry) => entry.path)
  // [[{_key: 'b1'}], [{_key: 'b1'}, 'children', {_key: 's1'}], [{_key: 'b2'}]]
  ```
  
  `walkPath(snapshot, path)` follows a path from the root and reports every node it passed through, and whether the path was `found`, `missing` (with the array the next node was not found in) or `invalid`. Its types are exported as `PathWalk`, `WalkedNode`, `NodeChildren` and `NodeKind`.
  
  A `childField` option decides which field holds a node's children by your own rule instead of the schema's, which is what reaches nodes the editor's structure does not own, such as the annotations in a text block's `markDefs`. It is asked at each node the walk reaches, gets the field name the path has after that node, and ends the walk when it returns `undefined`. Every node of such a walk has an `undefined` `kind`, since the schema is what decides kinds:
  
  ```ts
  import {walkPath} from '@portabletext/traversal'
  
  const walk = walkPath(snapshot, path, {
    childField: (node, pathField) =>
      pathField !== undefined && Array.isArray(node.node[pathField])
        ? {name: pathField}
        : undefined,
  })
  ```

### Patch Changes

- [#3920](https://github.com/portabletext/editor/pull/3920) [`8c00802`](https://github.com/portabletext/editor/commit/8c00802706dca649f243217631231df393e58013) Thanks [@christianhg](https://github.com/christianhg)! - fix: return early from `getContainer` when no containers are registered
  
  `getContainer` no longer looks up the node at the path when the snapshot has no registered containers. On a 200-block document without containers, a call now takes about 0.02µs instead of 1µs for a block path and 1.6µs for a span path.

- [#3909](https://github.com/portabletext/editor/pull/3909) [`9dee8aa`](https://github.com/portabletext/editor/commit/9dee8aa36e4cc3095853cf54fea825e0d3732ad5) Thanks [@christianhg](https://github.com/christianhg)! - fix: treat only the names a container field declares as text blocks inside it
  
  In a field with `of: [{type: 'block', name: 'paragraph'}]`, only `paragraph` is a text block now, matching `getSubSchema`. A node that still carries the root `block` name there is an object, so `getTextBlock` returns `undefined` for it and `getChildren` returns `[]`. A field that declares no `{type: 'block'}` member holds no text blocks. Fields with a plain `{type: 'block'}`, and the document root, are unchanged.

- [#3875](https://github.com/portabletext/editor/pull/3875) [`f8004c3`](https://github.com/portabletext/editor/commit/f8004c33a48e730e074c1508ae1cb6dc693a26bb) Thanks [@christianhg](https://github.com/christianhg)! - fix: treat text blocks renamed in a container field as text blocks
  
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

- [#3909](https://github.com/portabletext/editor/pull/3909) [`ce7f880`](https://github.com/portabletext/editor/commit/ce7f880cf2e0bb98849dce73cf259175348c9353) Thanks [@christianhg](https://github.com/christianhg)! - fix: leave structural fields out of `getUnionSchema` when the root block is renamed
  
  With a renamed root block, such as `defineSchema({block: {name: 'text'}})`, `getUnionSchema` now leaves out a container field that holds `{type: 'text'}` only as an object member, so that field's block objects are not added to the union. Only fields that declare a `{type: 'block'}` member add to it.
- Updated dependencies [[`c0a8b5e`](https://github.com/portabletext/editor/commit/c0a8b5e4e5751047c3d7e77ba6d19d1813e0b028), [`5fa8cd4`](https://github.com/portabletext/editor/commit/5fa8cd4801cde6026d727e9873206b42b5792904), [`0de18e6`](https://github.com/portabletext/editor/commit/0de18e669c64ce4c2106aaf8d25a44c0e4da0b55), [`01972c0`](https://github.com/portabletext/editor/commit/01972c070a13bfeeb7c79818b011a90d9026aac5), [`1dde58b`](https://github.com/portabletext/editor/commit/1dde58bae9333e3838dbcc2e113ac7302ae04439)]:
  - @portabletext/patches@4.0.1-next.0
  - @portabletext/schema@3.2.0-next.0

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
