---
'@portabletext/editor': patch
---

fix: keep a container when `delete` targets its missing content

A `delete` whose `at` points into a registered container's missing content field now does nothing. Previously it fell back to the container and removed it.

```ts
// The callout is registered with `defineContainer({type: 'callout', arrayField: 'content'})`
// and has no `content` field.
execute({
  type: 'delete',
  at: {
    anchor: {path: [{_key: 'c1'}, 'content', 0], offset: 0},
    focus: {path: [{_key: 'c1'}, 'content', 0], offset: 0},
  },
  unit: 'block',
})
// Previously removed the callout.
```
