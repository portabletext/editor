---
'@portabletext/plugin-table': patch
---

fix: pad pasted table rows and columns with the schema's text block type

Pasting a table fragment that grows the table now fills the new empty cells with the schema's text block (for example `text` in `defineSchema({block: {name: 'text'}})`) instead of always inserting a `block`, which a schema with a renamed text block does not allow.
