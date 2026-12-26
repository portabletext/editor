---
'@portabletext/editor': major
---

feat!: resolve block boundaries by path in the editor snapshot

Text blocks with a different name inside a container now start and end at their first and last children, so selecting from the start to the end of one counts as selecting the entire block. An inline object at either edge has offset `0`. A text block with no children, a block object or a container has both points on the block itself at offset `0`.

Pass a snapshot and a path to the utilities from `@portabletext/editor/utils`. A missing or inline path returns `undefined`. The selectors from `@portabletext/editor/selectors` take just the path and return `false` in those cases. For `isAtTheStartOfBlock` and `isAtTheEndOfBlock`, keys and indexes that identify the same node match.

```ts
getBlockStartPoint(snapshot: TraversalSnapshot, path: Path): EditorSelectionPoint | undefined
getBlockEndPoint(snapshot: TraversalSnapshot, path: Path): EditorSelectionPoint | undefined
isAtTheStartOfBlock(path: Path): EditorSelector<boolean>
isAtTheEndOfBlock(path: Path): EditorSelector<boolean>
```

Before:

```ts
const start = getBlockStartPoint({context: snapshot.context, block})
const atEnd = isAtTheEndOfBlock(block)(snapshot)
```

After:

```ts
const start = getBlockStartPoint(snapshot, block.path)
const atEnd = isAtTheEndOfBlock(block.path)(snapshot)
if (start) {
  editor.send({type: 'select', at: {anchor: start, focus: start}})
}
```
