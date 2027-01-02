---
'@portabletext/editor': patch
---

fix: place and focus the caret in an empty field

Clicking into an empty editor or an empty container field now places the caret there, focusing the editor puts the caret there, and `editor.dom.getSelectionRect` returns its rect.
