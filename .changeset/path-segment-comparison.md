---
'@portabletext/traversal': patch
---

fix: require a string `_key` in path segments and compare index tuples by their bounds

`pathEquals` and `pathContains` now compare index tuples such as `[0, '']` by their bounds, so two tuples built separately match where previously only the same array did. An empty string and an omitted bound mean the same open end.

`isKeyedSegment` now requires a string `_key`, so `{_key: 1}` and `{_key: undefined}` are no longer keyed segments. `pathEquals` and `pathContains` match nothing at a segment with a `_key` that isn't a string, or at a segment that is neither a key, a field name, an index nor an index tuple (such as `undefined`), not even the same segment. `pathContains` also returns `false` when the descendant holds such a segment past the ancestor, so the empty path contains every valid path.

```ts
import {isKeyedSegment, pathEquals} from '@portabletext/traversal'

pathEquals([{_key: 'b1'}, 'children', [0, '']], [{_key: 'b1'}, 'children', [0, '']])
// true (previously false)
isKeyedSegment({_key: 1})
// false (previously true)
```
