---
'@portabletext/traversal': minor
---

feat: add `getNearestSpan`

`getNearestSpan` finds the span before or after a path in document order, skipping the subtree at that path, so the span it returns still exists once the node at that path is removed. A path that names no node returns `undefined`, and a path that ends in data, such as an annotation, looks out from the node that owns the data:

```ts
getNearestSpan(snapshot, [{_key: 'i1'}], {direction: 'backward'})
// {node: {_type: 'span', _key: 's1', ...}, path: [{_key: 'b1'}, 'children', {_key: 's1'}]}
```
