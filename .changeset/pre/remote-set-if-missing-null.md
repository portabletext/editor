---
'@portabletext/editor': patch
---

fix: apply a remote `setIfMissing` to a field holding `null`

A collaborator's `setIfMissing` now writes its value when the field it targets, or a field on its path, holds `null`. A field holding any other value, `[]` and `{}` included, is still left alone.

- `setIfMissing` of `'A cat'` at `[{_key: 'b1'}, 'alt']` where `alt` is `null`: was `null`, now `'A cat'`
- `setIfMissing` of `'done'` at `[{_key: 'b1'}, 'target', 'status']` where `target` is `null`: was `null`, now `{status: 'done'}`
