---
'@portabletext/editor': patch
---

fix: stop `focus` from restoring the previous selection over a following `select` on Android

On Android, sending `select` right after `focus` (for example `editor.send({type: 'focus'})` followed by `editor.send({type: 'select', at})`) no longer puts the caret back where it was before. The editor now keeps the selection from `select`.
