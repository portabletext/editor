---
'@portabletext/editor': patch
---

fix: drop items a container field doesn't declare when inserting a block

`insert.block` and pasted content now drop an item inside a container field when the field's `of` doesn't declare its type, the same way an undeclared block is dropped at the root. Previously the item was inserted unchanged.

```ts
const schemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

editor.send({
  type: 'insert.block',
  block: {
    _type: 'callout',
    content: [
      {_type: 'block', children: [{_type: 'span', text: 'foo'}]},
      {_type: 'unknown'},
    ],
  },
  placement: 'auto',
})
// The callout's `content` now holds only the text block.
// Previously it also held `{_type: 'unknown'}`.
```
