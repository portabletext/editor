---
'@portabletext/editor': patch
---

fix: clear the list and leave the container on Enter in empty text blocks in a field that renames its text block

In a container field that declares its text block under another name (`{type: 'block', name: 'paragraph'}`), Enter in an empty list item now clears the list, and Enter on an empty last line after another empty line now leaves the container, as they already did for text blocks that keep the default name.
