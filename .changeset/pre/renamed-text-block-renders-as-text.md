---
'@portabletext/editor': patch
---

fix: render a renamed text block as text when a container has the same name

A text block that a container field renames, such as `of: [{type: 'block', name: 'note'}]`, now renders as a text block even when a `note` container is registered with `defineContainer`. Before, it rendered through the `note` container's `render` while editing still treated it as text.
