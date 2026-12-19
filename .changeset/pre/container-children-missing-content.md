---
'@portabletext/editor': patch
---

fix: return no children from `getContainerChildren` for a container with missing content

A registered container stays a container when its content field is missing or isn't an array. `getContainerChildren` from `@portabletext/editor/traversal` now returns `{children: [], container}` for it, as `getChildren` already returns `[]`. Previously it returned `undefined`, the same answer as for a node that isn't a container.

```ts
import {getContainerChildren} from '@portabletext/editor/traversal'

const {containers} = editor.getSnapshot().context

getContainerChildren(containers, {_type: 'callout', _key: 'c1'})
// Now: `{children: [], container}`. Previously: `undefined`.
```

`getEnclosingBlock` also returns `undefined` for a missing block inside such a container, such as `[{_key: 'c1'}, 'content', {_key: 'missing'}]`, instead of the container.

An incoming `insert` patch at `[{_key: 'c1'}, 'content', 0]` now creates the `content` array with the inserted block in it. Previously the block was dropped, and the callout got an empty text block instead.

`getSelectedValue` now copies such a container as `{_type: 'callout', _key: 'c1', content: []}` when a selection edge sits inside its missing content. Previously it copied the container without a `content` field.

`getNodes` with the value `[{_type: 'callout', _key: 'c1'}]` and `from: [0, 'content', 0]`, or a `to` bound at the same path, now yields nothing instead of the callout, as it already did when `content` is `[]`.
