---
'@portabletext/editor': patch
---

fix: give a container's placeholder text block the name that container's field gives it

Emptying a container whose field renames its text blocks left a placeholder you could not type in.

- Delete a range covering a whole container with a `{type: 'block', name: 'paragraph'}` field: left an uneditable `block`, now leaves an editable `paragraph`.
