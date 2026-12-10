---
'@portabletext/editor': patch
---

fix: apply a remote `setIfMissing` to a field holding `null`

A collaborator's `setIfMissing` on a block object field that holds `null` now writes its value instead of leaving the `null` in place, and one on a path below such a field, such as `[{_key: 'b1'}, 'target', 'status']` where `target` is `null`, now gives `target` an object carrying the value. A field holding any other value, `[]` and `{}` included, is still left alone.
