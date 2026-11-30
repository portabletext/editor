---
'@portabletext/editor': patch
---

fix: leave the zero-width character out of empty lines

An empty block now renders only a line break, on every platform. Previously desktop browsers and iOS rendered a zero-width character before it, which mobile keyboards read as text before the caret. Copying across an empty line still writes a blank line to `text/plain`.
