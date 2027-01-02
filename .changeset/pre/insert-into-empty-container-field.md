---
'@portabletext/editor': patch
---

fix: insert blocks into the empty container field the selection is on

`insert.block`, `insert.blocks` and `insert.span` now insert into a container's empty field when the selection, or the event's `at`, is on that field. Previously the content landed next to the container. A Behavior that replaces the only paragraph of a callout, whose `content` field holds blocks, shows the difference:

```ts
const paragraph = {
  path: [{_key: 'callout1'}, 'content', {_key: 'paragraph1'}],
  offset: 0,
}
const field = {path: [{_key: 'callout1'}, 'content'], offset: 0}

defineBehavior<{}, 'custom.replace content'>({
  on: 'custom.replace content',
  actions: [
    () => [
      raise({
        type: 'delete',
        unit: 'block',
        at: {anchor: paragraph, focus: paragraph},
      }),
      raise({
        type: 'insert.block',
        placement: 'auto',
        at: {anchor: field, focus: field},
        block: {_type: 'block', children: [{_type: 'span', text: 'new'}]},
      }),
    ],
  ],
})
// Now: the callout contains "new"
// Previously: the callout contained an empty paragraph, and "new" came after it
```
