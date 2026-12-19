---
'@portabletext/editor': patch
---

fix: treat a caret in an empty field as a position when moving and deleting

Arrow keys and Backspace in an empty editor no longer throw, and leave the empty editor and its caret alone. In an empty container field, such as a callout whose `content` is `[]`, the arrow keys now step to the start of the block after it and the end of the block before it instead of landing one character inside them, and Delete no longer removes the block that follows the container.
