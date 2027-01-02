# `@portabletext/traversal`

> Find, compare and walk the nodes of any Portable Text document

A Portable Text document is an array of blocks, and blocks hold spans, inline objects and sometimes more blocks. `@portabletext/traversal` looks nodes up by path in a plain document, with no editor: the node at a path, its parent, ancestors, children and siblings, what kind of node it is, and the schema that applies at that position. It also compares paths and points. The [traversal documentation](https://www.portabletext.org/traversal/) covers the same ground as a guide.

## Installation

```sh
npm install @portabletext/traversal
```

## The snapshot

Every lookup takes a `TraversalSnapshot`: the document, its schema and its containers. `context.value` is required. It is the array of blocks, or `undefined` for a field that is unset. A lookup treats an unset field as holding no blocks and never initializes it, so the value stays `undefined`.

Use `snapshot.context.value?.length ?? 0` to count blocks. When you build a snapshot from a known array, write `satisfies TraversalSnapshot` instead of annotating the variable, so `snapshot.context.value` stays an array in your own code:

```ts
import {compileSchema, defineSchema} from '@portabletext/schema'
import {
  compileContainers,
  type TraversalSnapshot,
} from '@portabletext/traversal'

const schema = compileSchema(
  defineSchema({
    annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
    blockObjects: [
      {name: 'image', fields: [{name: 'alt', type: 'string'}]},
      {
        name: 'callout',
        fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
      },
    ],
  }),
)

const containers = compileContainers(schema, [
  {kind: 'container', type: 'callout', arrayField: 'content'},
])

const snapshot = {
  context: {
    schema,
    containers,
    value: [
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'Hello', marks: ['l1']}],
        markDefs: [{_type: 'link', _key: 'l1', href: 'https://a.com'}],
      },
      {_type: 'image', _key: 'i1', alt: 'A diagram'},
      {
        _type: 'callout',
        _key: 'c1',
        content: [
          {
            _type: 'block',
            _key: 'b2',
            children: [
              {
                _type: 'span',
                _key: 's2',
                text: 'Inside',
                marks: ['l2'],
              },
            ],
            markDefs: [{_type: 'link', _key: 'l2', href: 'https://b.com'}],
          },
        ],
      },
    ],
  },
} satisfies TraversalSnapshot
```

A snapshot can also carry an `indexMap`: a `ReadonlyMap<string, number>` from each node's serialized keyed path (e.g. `[_key=="c1"].content[_key=="b2"]`) to its index among its siblings. With it, a keyed lookup jumps straight to the node instead of scanning. The map is only a shortcut: a lookup uses an entry only when the node at that index has the expected `_key`, and scans otherwise, so a missing or stale map gives the same answers when sibling keys are unique.

### `compileContainers`

Resolves container declarations against a schema into the `Containers` map a snapshot carries. A declaration names an object type and the array field that holds its child nodes. Declarations nested in `of` apply only to the children of that container. A `{kind: 'blockObject', type}` entry in `of` makes `type` a block object among that container's children, even where a top-level declaration makes it a container.

An editor container registration can be passed in as it is. Containers and block objects with an exact type are used for structure. `render`, text block entries and `'*'` block object entries are accepted and ignored. A container declaration whose type or field doesn't match the schema, a container declaration using the text block type and a repeated top-level type are skipped with a `console.warn`, along with the declarations nested inside them.

```ts continue
import {compileContainers as cc} from '@portabletext/traversal'

const tableSchema = compileSchema(
  defineSchema({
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
  }),
)

const tableContainers = cc(tableSchema, [
  {
    kind: 'container',
    type: 'table',
    arrayField: 'rows',
    of: [{kind: 'container', type: 'row', arrayField: 'content'}],
  },
])
```

## Paths

A path points at one node in the tree, one segment per step down. Node segments are keyed segments (`{_key: 'b1'}`) or indexes, and a field name sits between every two of them: `[{_key: 'b1'}, 'children', {_key: 's1'}]` is the span with key `s1` in the `children` of the block with key `b1`.

A negative index counts once from the end, so `-1` is the last node. An index outside the array names no node. A compact path with no field name between node segments, such as `[0, 0]`, names no node either.

A path that goes past a node into its data, such as `[{_key: 'b1'}, 'markDefs', {_key: 'l1'}]` or a field the node doesn't have, means the node that owns the data. Lookups return the node's own path, keyed where the key identifies the node unambiguously among its siblings; keyless nodes, empty-key nodes and later duplicate keys keep a numeric segment.

A lookup that finds no node returns `undefined`, `[]` or `false`.

## Lookups

### `getNode`

Gets the node at a path, with the path that identifies it.

```ts continue
import {getNode} from '@portabletext/traversal'

getNode(snapshot, [{_key: 'i1'}])
// {node: {_type: 'image', _key: 'i1', ...}, path: [{_key: 'i1'}]}

getNode(snapshot, [1])
// {node: {_type: 'image', _key: 'i1', ...}, path: [{_key: 'i1'}]}

getNode(snapshot, [-1])
// {node: {_type: 'callout', _key: 'c1', ...}, path: [{_key: 'c1'}]}

// An annotation path names the owning text block.
getNode(snapshot, [{_key: 'b1'}, 'markDefs', {_key: 'l1'}])
// {node: {_type: 'block', _key: 'b1', ...}, path: [{_key: 'b1'}]}

getNode(snapshot, [3])
// undefined
```

### `hasNode`

Checks whether a path names a node.

```ts continue
import {hasNode} from '@portabletext/traversal'

hasNode(snapshot, [{_key: 's1'}]) // false (no root node with key s1)
hasNode(snapshot, [{_key: 'b1'}, 'children', {_key: 's1'}]) // true
hasNode(snapshot, [{_key: 'x'}]) // false
```

### `isBlock`

Checks whether a path names a node at a block position: not inside a text block's `children`.

```ts continue
import {isBlock} from '@portabletext/traversal'

isBlock(snapshot, [{_key: 'b1'}]) // true
isBlock(snapshot, [{_key: 'c1'}]) // true
isBlock(snapshot, [{_key: 'b1'}, 'children', {_key: 's1'}]) // false
```

### `getBlock`

Gets the node at a path if it is at a block position.

```ts continue
import {getBlock} from '@portabletext/traversal'

getBlock(snapshot, [{_key: 'i1'}])
// {node: {_type: 'image', _key: 'i1', ...}, path: [{_key: 'i1'}]}

getBlock(snapshot, [{_key: 'b1'}, 'children', {_key: 's1'}]) // undefined
```

### `getTextBlock`

Gets the node at a path if it is a text block at a block position (a block with `_type` matching the schema's block name, not inside a text block's `children`).

```ts continue
import {getTextBlock} from '@portabletext/traversal'

getTextBlock(snapshot, [{_key: 'b1'}])
// {node: {_type: 'block', _key: 'b1', ...}, path: [{_key: 'b1'}]}

// An annotation path names the owning text block.
getTextBlock(snapshot, [{_key: 'b1'}, 'markDefs', {_key: 'l1'}])
// {node: {_type: 'block', _key: 'b1', ...}, path: [{_key: 'b1'}]}

getTextBlock(snapshot, [{_key: 'i1'}])
// undefined
```

### `getSpan`

Gets the node at a path if it is a span: a child of a text block at a block position whose `_type` is the schema's span name.

```ts continue
import {getSpan} from '@portabletext/traversal'

getSpan(snapshot, [{_key: 'b1'}, 'children', {_key: 's1'}])
// {node: {_type: 'span', _key: 's1', text: 'Hello', ...}, path: [{_key: 'b1'}, 'children', {_key: 's1'}]}

getSpan(snapshot, [{_key: 'b1'}])
// undefined
```

### `getAnnotation`

Gets the annotation at a path. Annotations live in a text block's `markDefs`, outside its `children`, so `getNode` returns the owning text block instead.

```ts continue
import {getAnnotation} from '@portabletext/traversal'

getAnnotation(snapshot, [{_key: 'b1'}, 'markDefs', {_key: 'l1'}])
// {node: {_type: 'link', _key: 'l1', href: 'https://a.com'}, path: [{_key: 'b1'}, 'markDefs', {_key: 'l1'}]}

getAnnotation(snapshot, [{_key: 'b1'}])
// undefined
```

### `getContainer`

Gets the node at a path if its type is registered as a container at that position.

```ts continue
import {getContainer} from '@portabletext/traversal'

getContainer(snapshot, [{_key: 'c1'}])
// {node: {_type: 'callout', _key: 'c1', ...}, path: [{_key: 'c1'}]}

getContainer(snapshot, [{_key: 'i1'}])
// undefined
```

### `getEnclosingContainer`

Gets the registered container a path sits inside, with the `of` of the field that holds the node: the schema definitions that field accepts. Text blocks and spans on the way up are skipped, so a span gets the container holding its text block. Returns `undefined` at the document root, and for a path with no registered container above it.

```ts continue
import {getEnclosingContainer} from '@portabletext/traversal'

getEnclosingContainer(snapshot, [
  {_key: 'c1'},
  'content',
  {_key: 'b2'},
  'children',
  {_key: 's2'},
])
// {of: [{type: 'block', styles: [...], ...}], path: [{_key: 'c1'}]}

getEnclosingContainer(snapshot, [{_key: 'b1'}])
// undefined
```

## Relatives

### `getParent`

Gets the parent of the node at a path. With `match`, returns the parent only if it satisfies the predicate.

```ts continue
import {getParent} from '@portabletext/traversal'

getParent(snapshot, [{_key: 'b1'}, 'children', {_key: 's1'}])
// {node: {_type: 'block', _key: 'b1', ...}, path: [{_key: 'b1'}]}

// A root block has no parent.
getParent(snapshot, [{_key: 'b1'}])
// undefined
```

### `getAncestors`

Gets every ancestor of the node at a path, nearest first. A root block has no ancestors.

```ts continue
import {getAncestors} from '@portabletext/traversal'

getAncestors(snapshot, [{_key: 'b1'}, 'children', {_key: 's1'}])
// [{node: {_type: 'block', _key: 'b1', ...}, path: [{_key: 'b1'}]}]

getAncestors(snapshot, [{_key: 'b1'}])
// []
```

### `getAncestor`

Gets the nearest ancestor of the node at a path that matches a predicate. Does not check the node at the path itself. `mode: 'lowest'` (default) returns the nearest match; `mode: 'highest'` returns the outermost.

```ts continue
import {getAncestor} from '@portabletext/traversal'

getAncestor(
  snapshot,
  [{_key: 'c1'}, 'content', {_key: 'b2'}, 'children', {_key: 's2'}],
  {match: (node) => node._type === 'callout'},
)
// {node: {_type: 'callout', _key: 'c1', ...}, path: [{_key: 'c1'}]}
```

### `getEnclosingBlock`

Gets the block a path is in, or names. Returns the node at the path if it is a block, otherwise the first ancestor block. `mode: 'lowest'` (default) returns the innermost; `mode: 'highest'` returns the outermost. With `match`, returns the first enclosing block that also satisfies the predicate.

```ts continue
import {getEnclosingBlock} from '@portabletext/traversal'

getEnclosingBlock(snapshot, [{_key: 'b1'}, 'children', {_key: 's1'}])
// {node: {_type: 'block', _key: 'b1', ...}, path: [{_key: 'b1'}]}

getEnclosingBlock(snapshot, [{_key: 'i1'}])
// {node: {_type: 'image', _key: 'i1', ...}, path: [{_key: 'i1'}]}

getEnclosingBlock(
  snapshot,
  [{_key: 'c1'}, 'content', {_key: 'b2'}, 'children', {_key: 's2'}],
  {mode: 'highest'},
)
// {node: {_type: 'callout', _key: 'c1', ...}, path: [{_key: 'c1'}]}
```

### `getChildren`

Gets the child nodes at a path. The empty path selects the root, whose children are the blocks of the document. It returns `[]` for an empty array and for an unset field.

```ts continue
import {getChildren} from '@portabletext/traversal'

getChildren(snapshot, []).map((entry) => entry.node._key)
// ['b1', 'i1', 'c1']

getChildren(snapshot, [{_key: 'b1'}]).map((entry) => entry.node._key)
// ['s1']

getChildren(snapshot, [{_key: 'c1'}]).map((entry) => entry.node._key)
// ['b2']

getChildren(snapshot, [{_key: 'i1'}])
// []
```

### `getFirstChild`

Gets the first child of the node at a path, or `undefined` when there are no children.

```ts continue
import {getFirstChild} from '@portabletext/traversal'

getFirstChild(snapshot, [])
// {node: {_type: 'block', _key: 'b1', ...}, path: [{_key: 'b1'}]}

getFirstChild(snapshot, [{_key: 'i1'}])
// undefined
```

### `getLastChild`

Gets the last child of the node at a path, or `undefined` when there are no children.

```ts continue
import {getLastChild} from '@portabletext/traversal'

getLastChild(snapshot, [])
// {node: {_type: 'callout', _key: 'c1', ...}, path: [{_key: 'c1'}]}

getLastChild(snapshot, [{_key: 'i1'}])
// undefined
```

### `getSibling`

Gets a sibling of the node at a path. `direction` is document order, not writing direction: `'forward'` returns the next sibling in right-to-left text too. Without `match`, returns the immediate neighbor; with `match`, the first sibling in that direction satisfying the predicate.

```ts continue
import {getSibling} from '@portabletext/traversal'

getSibling(snapshot, [{_key: 'b1'}], {direction: 'forward'})
// {node: {_type: 'image', _key: 'i1', ...}, path: [{_key: 'i1'}]}

getSibling(snapshot, [{_key: 'i1'}], {direction: 'backward'})
// {node: {_type: 'block', _key: 'b1', ...}, path: [{_key: 'b1'}]}

getSibling(snapshot, [{_key: 'b1'}], {
  direction: 'backward',
})
// undefined
```

### `getNearestSpan`

Gets the span nearest to a path in document order, looking outside the subtree at that path. `direction` is document order, as in `getSibling`. The span found is never the node at the path or one of its descendants, so it still names a span once that node is removed. A path that names no node returns `undefined`, and a path that ends in data looks out from the node that owns the data.

```ts continue
import {getNearestSpan} from '@portabletext/traversal'

getNearestSpan(snapshot, [{_key: 'i1'}], {direction: 'backward'})
// {node: {_type: 'span', _key: 's1', ...}, path: [{_key: 'b1'}, 'children', {_key: 's1'}]}

getNearestSpan(snapshot, [{_key: 'i1'}], {direction: 'forward'})
// {node: {_type: 'span', _key: 's2', ...}, path: [{_key: 'c1'}, 'content', {_key: 'b2'}, 'children', {_key: 's2'}]}

getNearestSpan(snapshot, [{_key: 'b1'}], {direction: 'backward'})
// undefined
```

### `getLeaf`

Gets the deepest node with no children, starting from the node at a path and walking toward `'start'` or `'end'`.

```ts continue
import {getLeaf} from '@portabletext/traversal'

getLeaf(snapshot, [], {edge: 'start'})
// {node: {_type: 'span', _key: 's1', ...}, path: [{_key: 'b1'}, 'children', {_key: 's1'}]}

getLeaf(snapshot, [], {edge: 'end'})
// {node: {_type: 'span', _key: 's2', ...}, path: [{_key: 'c1'}, 'content', {_key: 'b2'}, 'children', {_key: 's2'}]}
```

### `getContainerChildren`

Resolves a container node's editable child array. Returns `{children, container}` for a registered container, or `undefined` for anything else. Takes the node itself and an optional parent registration. Thread the returned `container` back in as `parent` when descending into children.

```ts continue
import {getContainerChildren} from '@portabletext/traversal'

const result = getContainerChildren(
  snapshot.context.containers,
  snapshot.context.value[2],
)
result?.children.map((child) => child._key)
// ['b2']
result?.container.field.name
// 'content'

getContainerChildren(snapshot.context.containers, snapshot.context.value[0])
// undefined (text blocks are not containers)
```

## Compare and walk

### `comparePoints`

Returns `-1`, `0` or `1` comparing two selection points by document order, or `undefined` when either point names no node. When both points name the same node, compares offsets.

```ts continue
import {comparePoints} from '@portabletext/traversal'

comparePoints(
  snapshot,
  {path: [{_key: 'b1'}], offset: 0},
  {path: [{_key: 'i1'}], offset: 0},
)
// -1

comparePoints(
  snapshot,
  {path: [1], offset: 0},
  {path: [{_key: 'i1'}], offset: 0},
)
// 0

comparePoints(
  snapshot,
  {path: [{_key: 'x'}], offset: 0},
  {path: [0], offset: 0},
)
// undefined
```

### `rangeIntersects`

Checks whether a selection range touches a target. The target can be a path (is the node inside the range?), a point, or another range.

```ts continue
import {rangeIntersects} from '@portabletext/traversal'

const range = {
  anchor: {
    path: [{_key: 'b1'}, 'children', {_key: 's1'}],
    offset: 0,
  },
  focus: {
    path: [{_key: 'b1'}, 'children', {_key: 's1'}],
    offset: 5,
  },
}

rangeIntersects(snapshot, range, {
  path: [{_key: 'b1'}, 'children', {_key: 's1'}],
  offset: 2,
})
// true

rangeIntersects(snapshot, range, [{_key: 'i1'}])
// false
```

### `isInline`

Checks whether a path names a node inside a text block's `children`. For paths that name a node, the inverse of `isBlock`; both return `false` for a path that names no node.

```ts continue
import {isInline} from '@portabletext/traversal'

isInline(snapshot, [{_key: 'b1'}, 'children', {_key: 's1'}]) // true
isInline(snapshot, [{_key: 'i1'}]) // false
```

### `isLeafObject`

Checks whether the node at a path is a typed object that is not a text block, not a span, and not a registered container. A path naming no node returns `false`.

```ts continue
import {isLeafObject} from '@portabletext/traversal'

isLeafObject(snapshot, [{_key: 'i1'}]) // true
isLeafObject(snapshot, [{_key: 'b1'}]) // false (text block)
isLeafObject(snapshot, [{_key: 'c1'}]) // false (container)
```

## Schema

### `getPathSubSchema`

Returns the schema that applies at a path. At the root or with no ancestor container, returns the top-level schema. Inside a container, returns the sub-schema derived from its `of` declaration. Returns `undefined` when the path names no node.

```ts continue
import {getPathSubSchema} from '@portabletext/traversal'

getPathSubSchema(snapshot, [{_key: 'b1'}])?.blockObjects.map(
  (type) => type.name,
)
// ['image', 'callout']

getPathSubSchema(snapshot, [
  {_key: 'c1'},
  'content',
  {_key: 'b2'},
])?.blockObjects.map((type) => type.name)
// []
```

### `getUnionSchema`

Returns a schema containing every named member declared anywhere in the schema graph reachable from text-editing positions. The root schema is merged with sub-schemas of registered containers that accept text blocks, deduplicated by name. The first definition by name wins: the root schema first, then containers in registration order, then nested declarations breadth-first.

```ts continue
import {getUnionSchema} from '@portabletext/traversal'

getUnionSchema(snapshot).annotations.map((type) => type.name)
// ['link']
```

### `isTextBlockIn`

Checks whether a node is a text block in an array field, given that field's `of`, or at the document root when `of` is `undefined`. Unlike `getTextBlock`, it judges a node you already hold, so it takes no snapshot and no path, and says nothing about where the node sits.

The field decides which names are text blocks: inside one they are exactly the names its `{type: 'block'}` members resolve to (`name` when the member has one, the schema's block name otherwise), so a field that renames the text block accepts only that name, and a field with no `{type: 'block'}` member holds no text blocks at all. At the root the text block is the schema's block name. A text block also has a `children` array.

```ts continue
import {isTextBlockIn} from '@portabletext/traversal'

const calloutField = containers.get('callout')?.field.of

isTextBlockIn(schema, undefined, snapshot.context.value[0]) // true
isTextBlockIn(schema, undefined, snapshot.context.value[1]) // false (an image)
isTextBlockIn(schema, calloutField, {
  _type: 'block',
  _key: 'b2',
  children: [],
}) // true

// A field with no `{type: 'block'}` member holds no text blocks.
isTextBlockIn(schema, [{type: 'image'}], snapshot.context.value[0]) // false

// A text block always has a `children` array.
isTextBlockIn(schema, undefined, {_type: 'block', _key: 'b3'}) // false
```

## Comparing paths

### `isKeyedSegment`

Checks whether a path segment is a keyed segment: an object with a string `_key`.

```ts
import {isKeyedSegment} from '@portabletext/traversal'

isKeyedSegment({_key: 'b1'}) // true
isKeyedSegment(0) // false
isKeyedSegment('children') // false
```

### `pathEquals`

Checks whether two paths have the same segment at every position. Keyed segments are compared by `_key`, numbers and strings by value, index tuples by their bounds. A key and an index never match.

```ts
import {pathEquals} from '@portabletext/traversal'

pathEquals(
  [{_key: 'b1'}, 'children', {_key: 's1'}],
  [{_key: 'b1'}, 'children', {_key: 's1'}],
) // true

pathEquals([{_key: 'b1'}], [{_key: 'b1'}, 'children', {_key: 's1'}])
// false

pathEquals([0], [{_key: 'b1'}]) // false
```

### `pathContains`

Checks whether the first path equals the second, or whether the second path lives anywhere inside the first path's subtree. The empty path contains every valid path. A key and an index never match; resolve paths with `getNode` first.

```ts
import {pathContains} from '@portabletext/traversal'

pathContains([{_key: 'b1'}], [{_key: 'b1'}, 'children', {_key: 's1'}]) // true

pathContains([{_key: 'b1'}], [{_key: 'b1'}]) // true
pathContains([0], [{_key: 'b1'}, 'children', {_key: 's1'}]) // false
```
