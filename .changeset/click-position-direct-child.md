---
'@portabletext/editor': patch
---

fix: measure `mouse.click` positions relative to the block beside the click

Clicking between blocks B and C now reports `position.block` as `'end'` if the browser places the caret in B, or `'start'` if it places it in C. The built-in Behavior no longer inserts a paragraph at the edge of a container when you click between objects.

For clicks in the padding or gaps of an editable container, `position.selection` now points to the direct child containing the caret position. Use `position.isContainer` to identify these surface clicks. A click on an editable container’s own surface emits no `mouse.click` when the click cannot be resolved to a direct child.
