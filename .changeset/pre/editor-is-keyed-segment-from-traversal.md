---
'@portabletext/editor': patch
---

fix: export `@portabletext/traversal`'s `isKeyedSegment` from `@portabletext/editor/utils`

`isKeyedSegment` from `@portabletext/editor/utils` is now the same function `@portabletext/traversal` exports, not a copy. It answers the same way and narrows to `@portabletext/patches`' `KeyedSegment`, which has the same `{_key: string}` shape.
