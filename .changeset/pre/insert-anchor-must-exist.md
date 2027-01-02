---
'@portabletext/editor': patch
---

fix: require an `insert` to name an item that is there

An `insert` whose `at` ended in an index with no item could change the editor without the change reaching the stored document, and a remote `insert` of several items without `_key` could drop or reorder items.

- `insert` at `[3]` on three blocks, `position: 'before'`: was appending the block with a patch that addresses nothing, now changes nothing. The same applies inside a container field, such as `[{_key: 'c1'}, 'content', 3]`.
- `insert` at `[3]` on three blocks, `position: 'after'`: was logging a console error, now changes nothing.
- `insert` at `[2]` on three blocks, `position: 'after'`, or at `[0]`, `position: 'before'`, into an empty array: unchanged, still inserts.
- Remote `insert` of `[8, 9]` without `_key` at `[0, 'matrix', 0, 1]`: was keeping only `8`, now inserts both.
- Remote `insert` of several items without `_key` at a negative or keyed anchor: was putting them out of order, now keeps their order.
