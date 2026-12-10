---
'@portabletext/editor': patch
---

fix: reject a text block registration a container field does not name

`defineContainer` registered a `defineTextBlock` in `of` whose `type` the field does not use.

- `defineTextBlock({type: 'block'})` on `{type: 'block', name: 'paragraph'}`: was registered, now warns (`block` not found) and is skipped.
- `defineTextBlock({type: 'block'})` on `{type: 'block'}` with root block `text`: was registered, now warns and is skipped.
- `defineTextBlock` using the field's text block name: unchanged.
