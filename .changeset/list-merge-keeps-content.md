---
'@portabletext/editor': patch
---

fix: keep content the schema doesn't declare when Backspace or Delete merges text into an empty list item

Pressing Delete in an empty list item, or Backspace at the start of a text block that follows one, used to drop values the schema doesn't declare from the text block: decorators, custom fields on spans, inline objects and annotations, and annotations or inline objects of undeclared types. The text block now keeps them, along with its key.

These merges no longer raise `insert.block`. A Behavior that should react to them can listen to `delete.backward` or `delete.forward` instead.
