---
'@portabletext/editor': patch
---

fix: key every keyless node that a remote batch inserts

When a remote batch inserts several blocks without a `_key` (for example one `insert` patch with three keyless text blocks, each holding a keyless span), every block and every span now gets a `_key`. Missing keys among siblings are assigned from the first sibling to the last, before the siblings' own children are keyed. Previously only some of them were keyed (in the three-block case, two blocks and one span). A large batch, such as 100 keyless blocks, now keys every block and span too, where it previously left blocks without keys.
