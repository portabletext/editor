---
'@portabletext/editor': patch
---

fix: require a string `_key` in a keyed path segment

A path segment whose `_key` is not a string, such as `{_key: undefined}` or `{_key: 1}`, now names nothing, wherever it sits in the path. `getNode` from `@portabletext/editor/traversal` returns `undefined` for such a path, a remote patch at such a path changes nothing, and `isKeyedSegment` from `@portabletext/editor/utils` returns `false` for such a segment:

```ts
getNode(snapshot, [{_key: undefined}, 'children', {_key: undefined}])
// Previously the first span of the first block without a `_key`, now `undefined`

isKeyedSegment({_key: undefined})
// Previously `true`, now `false`
```
