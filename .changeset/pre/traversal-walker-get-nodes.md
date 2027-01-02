---
'@portabletext/traversal': minor
---

feat: export `walkPath` and `getNodes`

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
