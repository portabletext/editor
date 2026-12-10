---
'@portabletext/editor': patch
---

fix: emit a patch that adds an item inserted at the end of an array

Inserting at the slot past the last item, `editor.send({type: 'insert', at: [1], position: 'before', value: block})` with one block in the array, now emits an `insert` patch anchored on the last existing item, so the new item reaches the value the host holds. Previously the patch was anchored on an index that holds no item, which leaves an array unchanged, so the item appeared in the local editor but never in the host's value.
