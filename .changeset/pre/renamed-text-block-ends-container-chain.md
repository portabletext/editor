---
'@portabletext/editor': patch
---

fix: stop a renamed text block from activating a container of the same name

When a field renames its text block (`of: [{type: 'block', name: 'paragraph'}]`) and you also register `defineContainer({type: 'paragraph', ...})`, the editor treated those text blocks as containers and added `_key`s to their data field on load, emitting patches with no user edit. Inside such a field a `paragraph` is now a text block, and the registration applies only where `paragraph` is a block object.

A node below an object that isn't a registered container also no longer activates its own container registration.
