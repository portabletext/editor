---
'@portabletext/patches': patch
---

fix: change nothing in `applyAll` when a path segment's `_key` is not a string

`applyAll` now changes nothing when a path segment's `_key` is not a string, such as `{_key: undefined}` or `{_key: 1}`. Previously such a segment matched an item with the same `_key` value, so `{_key: undefined}` matched the first item without a `_key`:

```ts
applyAll([{_type: 'image'}], [{type: 'unset', path: [{_key: undefined}]}])
// Previously `[]`, now `[{_type: 'image'}]`
```
