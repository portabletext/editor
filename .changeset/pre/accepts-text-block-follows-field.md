---
'@portabletext/editor': patch
---

fix: decide whether a container field holds text blocks from its `{type: 'block'}` member

With a renamed root block, container fields with text blocks behaved as if they held none.

- Enter on a nested container's empty last line: was nothing, now escapes it.
- Delete across a whole nested container: was nothing, now removes it.
- Click above or below a lonely block object in a `{type: 'block', name: 'paragraph'}` field: inserted `block`, now inserts `paragraph`.
