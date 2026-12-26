---
'@portabletext/patches': patch
'@portabletext/editor': patch
---

fix: create missing parent objects on `set` and `setIfMissing` in `applyAll`

`applyAll` ignored a `set` or `setIfMissing` whose path goes through fields that don't exist. It now creates them as objects, as Sanity does, when the rest of the path is field names: `set` at `[0, 'analysis', 'status']` on a block without `analysis` gives the block `analysis: {status}`. A path that continues into an array still leaves the value unchanged. A remote `set` sent with `editor.send({type: 'apply', patches})` on a path through a missing field, such as a field inside a markDef, now creates the field too.
