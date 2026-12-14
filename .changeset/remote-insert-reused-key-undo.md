---
'@portabletext/editor': patch
---

fix: undo keeps editing your own text when a collaborator inserts a node that reuses its key

When a collaborator inserts a span or block whose `_key` one of yours already has, the editor now gives the arriving node a fresh key and sends it as one index-addressed `set` patch, instead of renaming your node. Your caret, point and range refs, and undo steps stay on your own node.

- Type `x` after `foo`, receive a span `barbaz` that reuses its key, press undo: was `baraz` and `foox`, now `barbaz` and `foo`.
