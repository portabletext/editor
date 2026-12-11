---
'@portabletext/traversal': patch
---

fix: return early from `getContainer` when no containers are registered

`getContainer` no longer looks up the node at the path when the snapshot has no registered containers. On a 200-block document without containers, a call now takes about 0.02µs instead of 1µs for a block path and 1.6µs for a span path.
