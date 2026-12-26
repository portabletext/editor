---
'@portabletext/editor': patch
---

fix: keep the props `block.set` gives an inline object in a renamed text block inside a container

When a container field renames its text block, `block.set` on an inline object in one of those blocks dropped every prop instead of setting the fields the container declares for it:

```ts
// A `callout` registered as a container on its `content` field:
const schemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [
            {
              type: 'block',
              name: 'paragraph',
              inlineObjects: [{name: 'stock-ticker', fields: [{name: 'symbol', type: 'string'}]}],
            },
          ],
        },
      ],
    },
  ],
})

editor.send({
  type: 'block.set',
  at: [{_key: 'c1'}, 'content', {_key: 'p1'}, 'children', {_key: 't1'}],
  props: {symbol: 'MSFT'},
})
// Previously left `symbol` unchanged.
```
