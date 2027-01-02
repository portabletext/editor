# Changelog

## 9.0.0-next.0

### Major Changes

- [#4002](https://github.com/portabletext/editor/pull/4002) [`45640c9`](https://github.com/portabletext/editor/commit/45640c9803af8db9804ddf05a4c399dbe63d6652) Thanks [@christianhg](https://github.com/christianhg)! - feat!: resolve block boundaries by path in the editor snapshot
  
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

- [#3817](https://github.com/portabletext/editor/pull/3817) [`c5de84c`](https://github.com/portabletext/editor/commit/c5de84c60df1ef0a03083d02426dd33343bfe4ea) Thanks [@christianhg](https://github.com/christianhg)! - fix!: return `undefined` from `comparePoints` when a point names no node
  
  `comparePoints` from `@portabletext/editor/traversal` now returns `-1 | 0 | 1 | undefined`, and `undefined` when either point names no node: a missing key, an index outside the array, or the empty path. Previously it still answered, ordering a missing key by comparing key strings and an index past the end by its number. `rangeIntersects` returns `false` for any path that names no node.
  
  Both now order keys and indexes by where the node sits. A negative index counts from the end, and a key and an index that name the same node are the same position. A path that ends in data, such as an annotation in a text block's `markDefs`, means the node that owns it.
  
  With a document holding text blocks `b1` and `b2` around an image `image1`:
  
  ```ts
  import {comparePoints, rangeIntersects} from '@portabletext/editor/traversal'
  
  const snapshot = editor.getSnapshot()
  
  comparePoints(snapshot, {path: [{_key: 'missing'}], offset: 0}, {path: [{_key: 'b1'}], offset: 0})
  // Now: `undefined`. Previously: `1`.
  
  comparePoints(snapshot, {path: [-1], offset: 0}, {path: [0], offset: 0})
  // Now: `1`. Previously: `-1`.
  
  comparePoints(snapshot, {path: [{_key: 'b2'}], offset: 0}, {path: [0], offset: 0})
  // Now: `1`. Previously: `0`.
  
  rangeIntersects(snapshot, {anchor: {path: [0], offset: 0}, focus: {path: [2], offset: 0}}, [-2])
  // Now: `true`. Previously: `false`.
  ```
  
  Code that stores the result in a `-1 | 0 | 1` type or compares it with `<` and `>` needs to handle `undefined`.

- [#3821](https://github.com/portabletext/editor/pull/3821) [`f8dcc76`](https://github.com/portabletext/editor/commit/f8dcc76caeb3aa787f642eeb14cbcd1134707fcf) Thanks [@christianhg](https://github.com/christianhg)! - fix!: resolve data paths to the owning node in traversal lookups
  
  The lookups in `@portabletext/editor/traversal` now resolve any path that ends in data to the node that owns the data. That covers an annotation in a text block's `markDefs`, the content of a block object that is not registered as a container, and an inline object's own array, at any depth. Previously only a primitive field such as `[{_key: 'b1'}, 'style']` resolved this way, and the others named no node. A path into a registered container's child field, or a text block's `children`, still names no node when that field is missing or not an array.
  
  ```ts
  getNode(snapshot, [{_key: 'b1'}, 'markDefs', {_key: 'link1'}])
  // Now: {node: b1, path: [{_key: 'b1'}]}. Previously: `undefined`.
  
  // `callout` is not registered as a container
  getNode(snapshot, [{_key: 'c1'}, 'content', {_key: 'b2'}])
  // Now: {node: c1, path: [{_key: 'c1'}]}. Previously: `undefined`.
  ```
  
  `getNode`, `hasNode`, `getBlock`, `getTextBlock`, `getInline`, `getContainer`, `isBlock`, `isInline`, `getChildren`, `getFirstChild`, `getLastChild` and `getSibling` now answer for the owning node where they returned `undefined`, `false` or `[]`. `getLeaf` descends from the owning node. `isLeafObject` judges the owning node at its own path, so a registered container given with a path into its own data is no longer a leaf object.
  
  Operations that act on a node follow `getNode`. Given a data path, `block.set`, `block.unset`, `child.set`, `child.unset`, `delete` with `unit: 'block'` and `move.block` now act on the owning node. Previously they threw or did nothing.

- [#3845](https://github.com/portabletext/editor/pull/3845) [`79045f1`](https://github.com/portabletext/editor/commit/79045f1d57b66da3d9a20831c07440a9fdd173a8) Thanks [@christianhg](https://github.com/christianhg)! - fix!: take only a path in `isLeafObject`
  
  `isLeafObject` from `@portabletext/editor/traversal` now takes a snapshot and a path, like `isBlock` and `isInline`. It looks up the node at the path itself. Drop the node argument:
  
  ```ts
  // Before
  isLeafObject(snapshot, node, path)
  // Now
  isLeafObject(snapshot, path)
  ```
  
  A path that ends in data is judged as the node that owns the data, so an annotation at `[{_key: 'b1'}, 'markDefs', {_key: 'link1'}]` is no longer a leaf object, because its text block isn't one. A path that names no node returns `false`. `isLeafObject` now returns `boolean`, so it no longer narrows a node to `PortableTextObject`.

- [#3819](https://github.com/portabletext/editor/pull/3819) [`efb9be6`](https://github.com/portabletext/editor/commit/efb9be661021b6adf7b0e22098f3285970ac55d6) Thanks [@christianhg](https://github.com/christianhg)! - fix!: return no parent or ancestors when a path names no node
  
  `getParent`, `getAncestor`, `getAncestors` and `getEnclosingBlock` from `@portabletext/editor/traversal` now return `undefined` (or `[]` for `getAncestors`) for a path that names no node: a missing key, or an index outside the array. Previously they walked up from the missing node and answered with the nodes above it.
  
  A path that ends in data, such as an annotation in a text block's `markDefs`, now means the text block that owns it. `getParent` and `getAncestors` answer with the text block's parent and ancestors, so an annotation on a top-level text block has none. Previously they counted the text block itself as the annotation's parent. `getEnclosingBlock` still returns the text block. Every path that ends in data now resolves to its owner, so some data paths that used to resolve to nothing, such as one keyed into data below an annotation, now get the owner's enclosing block.
  
  With a document holding a text block `b1` (with a link annotation `link1`):
  
  ```ts
  import {
    getAncestors,
    getEnclosingBlock,
    getParent,
  } from '@portabletext/editor/traversal'
  
  const snapshot = editor.getSnapshot()
  
  getParent(snapshot, [{_key: 'b1'}, 'children', {_key: 'missing'}])
  // Now: `undefined`. Previously: the `b1` entry.
  
  getParent(snapshot, [0, 'children', 99])
  // Now: `undefined`. Previously: the `b1` entry.
  
  getEnclosingBlock(snapshot, [{_key: 'b1'}, 'children', {_key: 'missing'}])
  // Now: `undefined`. Previously: the `b1` entry.
  
  getParent(snapshot, [{_key: 'b1'}, 'markDefs', {_key: 'link1'}])
  // Now: `undefined`. Previously: the `b1` entry.
  
  getAncestors(snapshot, [{_key: 'b1'}, 'markDefs', {_key: 'link1'}])
  // Now: `[]`. Previously: `[b1 entry]`.
  ```
  
  Code that looks up the parent of a node it is about to insert, or of a node a collaborator may have removed, now gets `undefined` and needs to look up the parent from a path that exists, such as the container's own path.

- [#3830](https://github.com/portabletext/editor/pull/3830) [`51cdc44`](https://github.com/portabletext/editor/commit/51cdc447456833b9b1d6562a30c328a3d51b8f96) Thanks [@christianhg](https://github.com/christianhg)! - fix!: return `undefined` from `getPathSubSchema` when a path names no node
  
  `getPathSubSchema` from `@portabletext/editor/traversal` now returns `undefined` for a path that names no node: a missing key, an index outside the array, or a slot in an empty container field such as `[...containerPath, 'content', 0]`. Previously it returned the root schema, or the container's sub-schema when the missing node sat inside an existing container. A path that ends in data, such as an annotation in a text block's `markDefs`, still gets the schema of the block that owns it.
  
  ```ts
  import {getPathSubSchema} from '@portabletext/editor/traversal'
  
  getPathSubSchema(editor.getSnapshot(), [{_key: 'missing'}])
  // Now: `undefined`. Previously: the root schema.
  ```
  
  The return type is now `Schema | undefined`. To get the schema of a field you are about to insert into, resolve it from the declaration of the container that owns the field.

- [#3871](https://github.com/portabletext/editor/pull/3871) [`00f3a82`](https://github.com/portabletext/editor/commit/00f3a82d0fd5afd472b661e6947e1846181ea4b5) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `blockIndexMap` from the editor snapshot
  
  `EditorSnapshot.blockIndexMap` is gone. Read `indexMap` instead. It is the same map:
  
  ```ts
  const snapshot = editor.getSnapshot()
  
  // Previously: snapshot.blockIndexMap.get('[_key=="b0"]')
  const index = snapshot.indexMap.get('[_key=="b0"]')
  ```
  
  Code that builds `EditorSnapshot` objects by hand (for example in tests) no longer sets `blockIndexMap`.

- [#3942](https://github.com/portabletext/editor/pull/3942) [`5534198`](https://github.com/portabletext/editor/commit/5534198fe9efd1eeb31f454e0c5b8a9baf0f46d8) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove the `@portabletext/editor/traversal` subpath
  
  The subpath only re-exported `@portabletext/traversal`, so add that package and change the import. Every name is the same: `comparePoints`, `getAncestor`, `getAncestors`, `getAnnotation`, `getBlock`, `getChildren`, `getContainer`, `getContainerChildren`, `getEnclosingBlock`, `getFirstChild`, `getLastChild`, `getLeaf`, `getNode`, `getParent`, `getPathSubSchema`, `getSibling`, `getSpan`, `getTextBlock`, `getUnionSchema`, `hasNode`, `isBlock`, `isInline`, `isLeafObject`, `pathContains` and `rangeIntersects`.
  
  ```ts
  // Before
  import {getNode, getParent} from '@portabletext/editor/traversal'
  
  // After
  import {getNode, getParent} from '@portabletext/traversal'
  ```

- [#3859](https://github.com/portabletext/editor/pull/3859) [`64d4a87`](https://github.com/portabletext/editor/commit/64d4a87adbca26b220e35427abb96fdf6d4dd9f8) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `getText` from `@portabletext/editor/traversal`
  
  `getText` is no longer exported from `@portabletext/editor/traversal`. To get a text block's text, join the `text` of its spans:
  
  ```ts
  const text = block.children
    .filter((child) => child._type === 'span')
    .map((child) => child.text)
    .join('')
  ```
  
  To collect text across a subtree, walk with `getChildren` and join the spans of each text block you reach.

- [#3723](https://github.com/portabletext/editor/pull/3723) [`e99d949`](https://github.com/portabletext/editor/commit/e99d9493249eb80078033527e523b7339340b2d4) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove the `patch` and `mutation` events
  
  The `patch` and `mutation` events and the `MutationEvent` type are removed. Listen to `change` instead. Local `change.patches` are emitted at once, including fixes on load and while the editor is read-only.
  
  Read `editor.getSnapshot().context.value` instead of `mutation.value`. There is no typing debounce. To take a burst of changes at once, listen with `editor.on('change', listener, {batch: true})`, and the listener receives the burst's `change` events as one array. To relay local patches to another editor, send each local `change`'s `patches` in order. With `{batch: true}`, you can send a whole burst in one `apply` by concatenating the local events' patches in order.
  
  Before:
  
  ```ts
  editor.on('mutation', (event) => {
    publish(event.patches)
  })
  ```
  
  After:
  
  ```ts
  editor.on('change', (event) => {
    if (event.origin === 'local') {
      publish(event.patches)
    }
  })
  ```

- [#3619](https://github.com/portabletext/editor/pull/3619) [`b993cec`](https://github.com/portabletext/editor/commit/b993cec04e90ffaf0c44292a2671f6d6f026d5c9) Thanks [@christianhg](https://github.com/christianhg)! - feat!: replace the `patches` event with `apply`
  
  `editor.send({type: 'apply', patches})` applies patches that came from someone else, such as a collaborator's change arriving from your backend. It replaces the `patches` event, which is removed along with the `PatchesEvent` type.
  
  The patches apply in order as another writer's change. They don't become steps in your undo history, and the caret stays put in text they don't touch. If they change the content, the editor emits one remote `change` event, followed by a local change if it had to fix something. An `unset` of the whole value clears the undo history.
  
  Every patch counts as another writer's, so the patches need no `origin` and there is no `snapshot` to pass. If you relayed your own editor's patches back to it marked `origin: 'local'`, stop sending those, since `apply` would apply them a second time.
  
  ```ts
  // Before
  editor.send({type: 'patches', patches: incomingPatches, snapshot})
  
  // After
  editor.send({type: 'apply', patches: incomingPatches})
  ```
  
  The `ApplyEvent` type is exported.

- [#3876](https://github.com/portabletext/editor/pull/3876) [`2bf2651`](https://github.com/portabletext/editor/commit/2bf26518ada25606f108ece38f3db4b86f6ce85c) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `isObject` from `@portabletext/editor/traversal`
  
  `isObject` was an alias for `isObjectNode` from `@portabletext/schema`, which takes the schema context instead of the whole snapshot:
  
  ```ts
  // Before
  import {isObject} from '@portabletext/editor/traversal'
  isObject(snapshot, node)
  
  // After
  import {isObjectNode} from '@portabletext/schema'
  isObjectNode(snapshot.context, node)
  ```

- [#3654](https://github.com/portabletext/editor/pull/3654) [`0b3524c`](https://github.com/portabletext/editor/commit/0b3524c6aeb6bb0705de1d7b742708056b5c9509) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove the `update value` event and value validation
  
  The `update value` event and the `value changed` and `invalid value` notifications are removed, along with the `InvalidValueResolution` type. The initial value is read once from `initialConfig` and loads in one step. To show another document or a new snapshot of the same document, remount with a `key`:
  
  ```tsx
  <EditorProvider
    key={documentId}
    initialConfig={{schemaDefinition, initialValue}}
  >
    <PortableTextEditable />
  </EditorProvider>
  ```
  
  The editor no longer validates the value it receives, but it still removes `null`, string, number, boolean and array entries and emits the removal as a local change. A block of a type the schema does not know shows as a block object. A start value with a missing `_key` gets its key as a local change with `patches`. A root block with an empty or missing `_key` or no `_type` used to drop content from the start value. It now shows, and its key or the schema's text block type is emitted as a local change with `patches`. A block with no `_type` already got the same fix through remote patches and inside containers. A span outside a text block now throws on render too, as it already did for remote patches. An unused mark definition is kept. `operation` listeners see one `set` of the whole value on mount, followed by the editor's own fixes.

- [#3834](https://github.com/portabletext/editor/pull/3834) [`958dcec`](https://github.com/portabletext/editor/commit/958dcec77afc1dd8d4d59b165193e31f1b5f0bd7) Thanks [@christianhg](https://github.com/christianhg)! - feat!: take `'forward'` and `'backward'` as `getSibling` directions
  
  `getSibling` from `@portabletext/editor/traversal` now takes `direction: 'forward' | 'backward'`, the same words the editor uses for selection and delete directions. Like those, the direction is document order, not writing direction: `'forward'` returns the next sibling in right-to-left text too. Rename `'next'` to `'forward'` and `'previous'` to `'backward'`:
  
  ```ts
  import {getSibling} from '@portabletext/editor/traversal'
  
  // Before
  getSibling(snapshot, path, {direction: 'next'})
  getSibling(snapshot, path, {direction: 'previous'})
  
  // After
  getSibling(snapshot, path, {direction: 'forward'})
  getSibling(snapshot, path, {direction: 'backward'})
  ```
  
  `'next'` and `'previous'` are no longer accepted.

- [#3823](https://github.com/portabletext/editor/pull/3823) [`fcc695b`](https://github.com/portabletext/editor/commit/fcc695bb73c358589fe71fd337551af46b7b01ef) Thanks [@christianhg](https://github.com/christianhg)! - feat!: take a snapshot in `getUnionSchema`
  
  `getUnionSchema` from `@portabletext/editor/traversal` now takes a snapshot, like the other traversal functions, instead of a schema and a container map:
  
  ```ts
  // Before
  getUnionSchema(snapshot.context.schema, snapshot.context.containers)
  
  // After
  getUnionSchema(snapshot)
  ```

### Minor Changes

- [#3413](https://github.com/portabletext/editor/pull/3413) [`77b4cda`](https://github.com/portabletext/editor/commit/77b4cda5764d7b392d710c6578060d623b9e5507) Thanks [@christianhg](https://github.com/christianhg)! - feat: emit `change` events for local and remote changes
  
  The editor now emits a `change` event, synchronously, every time its content changes. Each event carries the `operations` the editor applied to its content (the public `Operation` type), never the input it received:
  
  ```ts
  editor.on('change', (event) => {
    if (event.origin === 'local') {
      // Send `event.patches` to your backend.
      publish(event.patches)
    }
  })
  ```
  
  - `origin: 'local'`: one event for a user action, including everything the action's Behaviors raised and any fixes it caused, such as merging adjacent spans that share marks after a paste. Undo and redo are one action each. Operations and patches stay in application order. `patches` holds the change as Sanity patches, available as soon as the action finishes. A fix that no user action caused is its own local change. That covers fixes after loading the value, after a value arrives through `apply` (also while the editor is read-only), and after registering or unregistering a node with `editor.registerNode`. When the editor repairs a value it receives, every child without a `_key` gets a new `_key`, and a text block without children gets an empty span. The remote `change` holds the value as received, without the repair. A fix's `patches` are emitted at once, without waiting for the editor to become editable.
  - `origin: 'remote'`: one event per `apply` event that changed the content. Remote changes carry no `patches`.
  
  A remote `change` and the local `change` that fixes it are delivered before any `change` that a listener sets off while receiving them. A local `change` is too. Loading the initial value emits no `change`, except a local change when the editor fixes the loaded value, and a `change` never has an empty `operations` array. The empty block the editor shows in an empty field is part of the snapshot and never reported, but when the editor puts one back later, because the last block was deleted or another writer unset the field, its insert is in the `operations` of the change that caused it. After a remote unset it arrives as a local change with `patches: []`, since the field is already gone. `ChangeEvent` is exported as a beta type. `EditorEmittedEvent` gains the `change` member, so exhaustive switches over `event.type` gain a case.
  
  An `operation` listener now sees a block the editor repairs on arrival as it was received, followed by each repair as its own operation. A child without a `_key` gets its key through a `set` operation. An `operation` listener sees that `set` with the origin of the received content, so `remote` for a loaded or applied value. The `set` itself is in a local `change`. When the DOM selection leaves a read-only editor's content, the editor now deselects through the `select` event with `at: null`, so Behaviors listening to `select` see it.

### Patch Changes

- [#3922](https://github.com/portabletext/editor/pull/3922) [`8e5e6aa`](https://github.com/portabletext/editor/commit/8e5e6aaa919fa02956c7e6633905dab10539326a) Thanks [@christianhg](https://github.com/christianhg)! - fix: decide whether a container field holds text blocks from its `{type: 'block'}` member
  
  With a renamed root block, container fields with text blocks behaved as if they held none.
  
  - Enter on a nested container's empty last line: was nothing, now escapes it.
  - Delete across a whole nested container: was nothing, now removes it.
  - Click above or below a lonely block object in a `{type: 'block', name: 'paragraph'}` field: inserted `block`, now inserts `paragraph`.

- [#3826](https://github.com/portabletext/editor/pull/3826) [`4f839c6`](https://github.com/portabletext/editor/commit/4f839c685c66eab79fc6ed022df39c5c73444d21) Thanks [@christianhg](https://github.com/christianhg)! - fix: stop `focus` from restoring the previous selection over a following `select` on Android
  
  On Android, sending `select` right after `focus` (for example `editor.send({type: 'focus'})` followed by `editor.send({type: 'select', at})`) no longer puts the caret back where it was before. The editor now keeps the selection from `select`.

- [#3811](https://github.com/portabletext/editor/pull/3811) [`c0a8b5e`](https://github.com/portabletext/editor/commit/c0a8b5e4e5751047c3d7e77ba6d19d1813e0b028) Thanks [@christianhg](https://github.com/christianhg)! - fix: create missing parent objects on `set` and `setIfMissing` in `applyAll`
  
  `applyAll` ignored a `set` or `setIfMissing` whose path goes through fields that don't exist. It now creates them as objects, as Sanity does, when the rest of the path is field names: `set` at `[0, 'analysis', 'status']` on a block without `analysis` gives the block `analysis: {status}`. A path that continues into an array still leaves the value unchanged. A remote `set` sent with `editor.send({type: 'apply', patches})` on a path through a missing field, such as a field inside a markDef, now creates the field too.

- [#3800](https://github.com/portabletext/editor/pull/3800) [`a3ac734`](https://github.com/portabletext/editor/commit/a3ac7340e01c7e293644bf777fe684be77ca3bb4) Thanks [@christianhg](https://github.com/christianhg)! - fix: apply remote `inc` and `dec` patches
  
  A collaborator's `inc` or `dec` on a number field, such as a counter on a block object, now updates the editor's value. Previously the patch was ignored, so the editor kept showing the old number, and the next local edit to that object could write the old number back. Like Sanity, an `inc` or `dec` on a field that is absent or not a number changes nothing.

- [#3974](https://github.com/portabletext/editor/pull/3974) [`12991a3`](https://github.com/portabletext/editor/commit/12991a3df9867e07ac24c571b8400c33906d49de) Thanks [@christianhg](https://github.com/christianhg)! - fix: edits a Behavior makes to a node it just inserted are no longer lost or applied to the wrong node
  
  When a Behavior inserted a block or span without a `_key`, or a span without `text`, and a later action in the same group acted on it, the editor still saw the unrepaired node. A `set` at the new node's path found nothing, an `insert.text` into the new span was dropped, and a key that collided with a sibling's pointed at the sibling. The editor now gives such a node its key, type, children or text before the next action runs.

- [#3941](https://github.com/portabletext/editor/pull/3941) [`235012a`](https://github.com/portabletext/editor/commit/235012a56496e9e9a1f29a5f8008ddff14a5fe0f) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep the props `block.set` gives an inline object in a renamed text block inside a container
  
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

- [#3914](https://github.com/portabletext/editor/pull/3914) [`c38f990`](https://github.com/portabletext/editor/commit/c38f990709772a782c715742a5dcb8de0133317b) Thanks [@christianhg](https://github.com/christianhg)! - fix: canonicalize text blocks by the name their container field gives them
  
  A container field can accept text blocks under its own name with an `of` member such as `{type: 'block', name: 'paragraph'}`. An edit inside one of those blocks now tidies it the way it tidies a root `block`: a missing `style` gets the field's default style and a missing `markDefs` gets `[]`, adjacent spans carrying the same marks merge, empty spans drop their annotations, and duplicate or unused `markDefs` are pruned.

- [#3655](https://github.com/portabletext/editor/pull/3655) [`216fb52`](https://github.com/portabletext/editor/commit/216fb5210eec66f79e6c070b218be1e23aa05f59) Thanks [@christianhg](https://github.com/christianhg)! - fix: render large block lists in chunks at every depth
  
  Typing in large documents is faster. At 20,000 root blocks, a keystroke improves from about 180ms to 81ms. Typing 20 keys in a 2,000-block callout improves from about 930ms to 660ms. Splitting a block with Enter at 8,000 root blocks improves from about 104ms to 51ms. This applies to block lists at the editor root and inside registered containers. The rendered DOM is unchanged, existing blocks keep their DOM nodes when other blocks are inserted or removed, and the caret, selection and IME composition are unaffected.

- [#3922](https://github.com/portabletext/editor/pull/3922) [`8f6e3e2`](https://github.com/portabletext/editor/commit/8f6e3e239b5161aa01935929327f4c1ef29e96a9) Thanks [@christianhg](https://github.com/christianhg)! - fix: stop a container-surface click from inserting beside a text block its field renames
  
  Clicking a container's surface next to a field-renamed text block added an empty one each time.
  
  - Click the container surface above the first or below the last `paragraph` in a `{type: 'block', name: 'paragraph'}` field: added an empty `paragraph` each click, now inserts nothing.

- [#3608](https://github.com/portabletext/editor/pull/3608) [`91d91a4`](https://github.com/portabletext/editor/commit/91d91a4af5e4a4c7f97eb340981a84afe43770c8) Thanks [@christianhg](https://github.com/christianhg)! - fix: resolve paths with one walk and drop operations that address nothing
  
  A path with two node segments and no field name between them, such as `[{_key: 'b1'}, {_key: 's1'}]` or `[0, 0]`, now addresses nothing at any depth: at the root, inside a container, inside a container inside a container, and inside a block object's own Portable Text field. A Behavior event, a remote patch, a `select` or a range decoration at such a path changes nothing, emits no `change`, and logs nothing. The other patches in the same `apply` event still apply. A `select` at such a path keeps the current selection, and a range decoration with such an endpoint is never listed, rendered or mapped.
  
  An edit at a well-formed path whose key is not in the document also changes nothing and emits nothing. Previously a `set`, `unset` or `insert` at a missing key still emitted a patch, and an `unset` or `insert` at a missing span key logged `Cannot apply an "unset" (node removal) operation at path ... because the node was not found`. The event still reaches Behaviors, and a `select` at a missing key behaves as before.
  
  ```ts
  // Previously edited the first span's text, emitted a patch and a change
  editor.send({type: 'set', at: [{_key: 'b1'}, {_key: 's1'}, 'text'], value: 'baz'})
  // Previously logged console.error "... because the node was not found"
  editor.send({type: 'apply', patches: [{type: 'unset', path: [{_key: 'b1'}, 'children', {_key: 'gone'}], origin: 'remote'}]})
  ```

- [#3831](https://github.com/portabletext/editor/pull/3831) [`785e32b`](https://github.com/portabletext/editor/commit/785e32bee94a7e52b43887908814c979dcdf8d7f) Thanks [@christianhg](https://github.com/christianhg)! - fix: return no children from `getContainerChildren` for a container with missing content
  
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

- [#3844](https://github.com/portabletext/editor/pull/3844) [`83ef2f0`](https://github.com/portabletext/editor/commit/83ef2f0676605a2b46b9620e5e126fc128eab77f) Thanks [@christianhg](https://github.com/christianhg)! - fix: warn and skip a container's `of` entry whose type is not in the schema
  
  A `defineBlockObject` or `defineTextBlock` entry in a container's `of` now warns and is skipped when its type isn't in the schema, the same way a nested `defineContainer` with an unknown type already is. The container and its other `of` entries are kept. Previously an unknown block object was kept without a warning and showed up in the container's `of` in `context.containers`.
  
  ```tsx
  const schemaDefinition = defineSchema({
    blockObjects: [
      {
        name: 'callout',
        fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
      },
    ],
  })
  
  <NodePlugin
    nodes={[
      defineContainer({
        type: 'callout',
        arrayField: 'content',
        of: [defineBlockObject({type: 'imgae'})],
      }),
    ]}
  />
  // Now warns: registerNode: type "imgae" not found in the schema (nested inside "callout"). Registration skipped.
  ```

- [#3849](https://github.com/portabletext/editor/pull/3849) [`a7434ea`](https://github.com/portabletext/editor/commit/a7434ea6471a54699390e6c52026986ff0b44072) Thanks [@christianhg](https://github.com/christianhg)! - fix: apply edits at paths into nested arrays in a node's data
  
  A remote patch, or a `set` or `unset` event, at a path that goes into an array inside an array in a node's data now changes that data, the way Sanity applies it. Previously the editor dropped it. Lookups in `@portabletext/editor/traversal`, such as `getNode`, also resolve such a path to the node that owns the data, where they returned nothing before.
  
  With an editor whose value is `[{_type: 'image', _key: 'i0', data: {matrix: [[{text: 'foo'}]]}}]`:
  
  ```ts
  editor.send({
    type: 'set',
    at: [{_key: 'i0'}, 'data', 'matrix', 0, 0, 'text'],
    value: 'bar',
  })
  // Now: data is {matrix: [[{text: 'bar'}]]}
  // Previously: nothing changed
  ```

- [#4006](https://github.com/portabletext/editor/pull/4006) [`63ec683`](https://github.com/portabletext/editor/commit/63ec683ddbc15371efb1ae4307cba83617f6e1d9) Thanks [@christianhg](https://github.com/christianhg)! - fix: only call `onMapped` and `onMoved` when a decoration moves or its content changes
  
  An edit that leaves a range decoration where it was, such as deleting text that starts right at its end, no longer calls `registerDecorations`' `onMapped` or a `rangeDecorations` entry's `onMoved` with an unchanged range.

- [#3822](https://github.com/portabletext/editor/pull/3822) [`d77bca2`](https://github.com/portabletext/editor/commit/d77bca264b9623a6113546d50d99336e5d78c8b4) Thanks [@christianhg](https://github.com/christianhg)! - fix: ignore field changes on the block that holds a range decoration's edge
  
  Changing a field such as `style` or `markDefs` on the block that holds a range decoration's start or end span no longer reports `contentTouched: true` to `registerDecorations`' `onMapped`. Previously the same edit could count on one end of the range and not the other. Changing the text or a span's marks inside the range, or any field on a block between the range's ends or on a block that is itself an end of the range, still counts.

- [#3945](https://github.com/portabletext/editor/pull/3945) [`6ea5c0a`](https://github.com/portabletext/editor/commit/6ea5c0a139ea7c1a8ad1be8997e92380e355135d) Thanks [@christianhg](https://github.com/christianhg)! - fix: export `@portabletext/traversal`'s `isKeyedSegment` from `@portabletext/editor/utils`
  
  `isKeyedSegment` from `@portabletext/editor/utils` is now the same function `@portabletext/traversal` exports, not a copy. It answers the same way and narrows to `@portabletext/patches`' `KeyedSegment`, which has the same `{_key: string}` shape.

- [#3850](https://github.com/portabletext/editor/pull/3850) [`ab74d34`](https://github.com/portabletext/editor/commit/ab74d34d82ba598d8e75987ac3002dc449ef3f10) Thanks [@christianhg](https://github.com/christianhg)! - fix: require a string `_key` in a keyed path segment
  
  A path segment whose `_key` is not a string, such as `{_key: undefined}` or `{_key: 1}`, now names nothing, wherever it sits in the path. `getNode` from `@portabletext/editor/traversal` returns `undefined` for such a path, a remote patch at such a path changes nothing, and `isKeyedSegment` from `@portabletext/editor/utils` returns `false` for such a segment:
  
  ```ts
  getNode(snapshot, [{_key: undefined}, 'children', {_key: undefined}])
  // Previously the first span of the first block without a `_key`, now `undefined`
  
  isKeyedSegment({_key: undefined})
  // Previously `true`, now `false`
  ```

- [#3662](https://github.com/portabletext/editor/pull/3662) [`a8e5f6b`](https://github.com/portabletext/editor/commit/a8e5f6bef83793ed7885d5f61221eead8d79e90a) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove non-object entries at any depth
  
  A `null`, string, number, boolean or array entry that a collaborator's patch puts in the value is now removed, at the root, in a text block's children and annotations, and in container fields at any depth. Such entries in a start value are removed too. Each removal emits an `unset` patch that addresses the entry by index, so the host's copy stays equal to the editor's. Before, these entries could crash the editor or stay in the host's copy.
  
  Node lookups such as `getNode` now return nothing for a non-object entry, and traversal skips it.

- [#3910](https://github.com/portabletext/editor/pull/3910) [`d27a376`](https://github.com/portabletext/editor/commit/d27a376f031f274052556840c8d05fceea9445cb) Thanks [@christianhg](https://github.com/christianhg)! - fix: render a root-named block as a block object inside a field that renames the text block
  
  In a container field with `of: [{type: 'block', name: 'paragraph'}]`, only `paragraph` is a text block. A node there that still carries the root `block` name now renders as a block object instead of as editable text, matching the field's schema. Fields with a plain `{type: 'block'}`, and the document root, are unchanged.

- [#3874](https://github.com/portabletext/editor/pull/3874) [`3c015c2`](https://github.com/portabletext/editor/commit/3c015c2159a8dee7f60b457c6467672bbf06d6cd) Thanks [@christianhg](https://github.com/christianhg)! - fix: use `@portabletext/traversal` for the editor's traversal lookups
  
  `@portabletext/editor` now depends on `@portabletext/traversal`, and the lookups exported from `@portabletext/editor/traversal` (`getNode`, `getParent`, `getSibling`, `comparePoints` and the rest) are the ones from `@portabletext/traversal`. Their snapshot parameter is `@portabletext/traversal`'s `TraversalSnapshot`, where `indexMap` is optional, so a snapshot built without an `indexMap` now type-checks.

- [#3869](https://github.com/portabletext/editor/pull/3869) [`e8ff5ae`](https://github.com/portabletext/editor/commit/e8ff5ae3823747b9e549354c4c3e579d4f70aaaa) Thanks [@christianhg](https://github.com/christianhg)! - fix: leave no field when redo or load empties the document
  
  Deleting the only paragraph or block object, undoing, and redoing now leaves the host's field absent. Redoing a whole-field removal or a replacement with an empty array does the same. The editor continues to show an empty paragraph for typing.
  
  When the editor removes every entry of the initial value because none is a valid block, its correction patches now also remove the field (`unset []`).

- [#3993](https://github.com/portabletext/editor/pull/3993) [`da255f4`](https://github.com/portabletext/editor/commit/da255f42ec0c59bfc405ad46e5f2b1933c38630c) Thanks [@christianhg](https://github.com/christianhg)! - fix: clear the list and leave the container on Enter in empty text blocks in a field that renames its text block
  
  In a container field that declares its text block under another name (`{type: 'block', name: 'paragraph'}`), Enter in an empty list item now clears the list, and Enter on an empty last line after another empty line now leaves the container, as they already did for text blocks that keep the default name.

- [#3938](https://github.com/portabletext/editor/pull/3938) [`f6f0b4a`](https://github.com/portabletext/editor/commit/f6f0b4aee1788b6b894e5a146a60bb8376a7422c) Thanks [@christianhg](https://github.com/christianhg)! - fix: place and focus the caret in an empty field
  
  Clicking into an empty editor or an empty container field now places the caret there, focusing the editor puts the caret there, and `editor.dom.getSelectionRect` returns its rect.

- [#3946](https://github.com/portabletext/editor/pull/3946) [`2a773fa`](https://github.com/portabletext/editor/commit/2a773fa3ec398d763cd2af9367aa87d136951e9e) Thanks [@christianhg](https://github.com/christianhg)! - fix: treat a caret in an empty field as a position when moving and deleting
  
  Arrow keys and Backspace in an empty editor no longer throw, and leave the empty editor and its caret alone. In an empty container field, such as a callout whose `content` is `[]`, the arrow keys now step to the start of the block after it and the end of the block before it instead of landing one character inside them, and Delete no longer removes the block that follows the container.

- [#3843](https://github.com/portabletext/editor/pull/3843) [`fb6e494`](https://github.com/portabletext/editor/commit/fb6e4941952717742e5606e21578b1286f01956d) Thanks [@christianhg](https://github.com/christianhg)! - fix: find an annotation by its index in `markDefs` with `getAnnotation`
  
  `getAnnotation` from `@portabletext/editor/traversal` now resolves a path that names the annotation by its index in the text block's `markDefs`, like it does a path that names it by key. A negative index counts from the end. An index outside `markDefs` names nothing. The returned `path` names the annotation by its key, or by its index when an earlier annotation in the block has the same key.
  
  With a text block `b1` whose `markDefs` hold links `l1` and `l2`:
  
  ```ts
  import {getAnnotation} from '@portabletext/editor/traversal'
  
  getAnnotation(editor.getSnapshot(), [{_key: 'b1'}, 'markDefs', -1])
  // Now: {node: l2, path: [{_key: 'b1'}, 'markDefs', {_key: 'l2'}]}
  // Previously: undefined
  ```

- [#3801](https://github.com/portabletext/editor/pull/3801) [`5c5f64f`](https://github.com/portabletext/editor/commit/5c5f64f0cbfe358085bab8c5de9e30742761a590) Thanks [@christianhg](https://github.com/christianhg)! - fix: return a container addressed by index from `getContainer`
  
  `getContainer` from `@portabletext/editor/traversal` now finds a registered container that has no `_key` and is addressed by its index, matching `getNode` and `getChildren`:
  
  ```ts
  // value: [{_type: 'callout', content: [...]}], with `callout` registered as a container
  getContainer(snapshot, [0])
  // {node: {_type: 'callout', content: [...]}, path: [0]}
  // Previously: undefined
  ```
  
  A node without a `_key` inside a keyed container, such as `[{_key: 'c0'}, 'content', 0]`, is also no longer reported as a container because its parent is one.

- [#3835](https://github.com/portabletext/editor/pull/3835) [`e0921e8`](https://github.com/portabletext/editor/commit/e0921e878643fdd7177c1e78ec90fe91b982e3cb) Thanks [@christianhg](https://github.com/christianhg)! - fix: include every node in a range when a node in it repeats a sibling's key
  
  Adding and removing decorators and annotations over a range, and the `getSelectedBlocks`, `getSelectedChildren` and `getSelectedTextBlocks` selectors, now reach every node between the range's start and end when one of them shares its `_key` with an earlier sibling. Such a value exists until the editor normalizes it, for example between the actions of one behavior. Previously the node with the repeated key, and its children, were skipped:
  
  ```tsx
  // Text blocks z, a, b and c, each with one span (a1 in a, c1 in c)
  defineBehavior({
    on: 'custom.rename and bold',
    actions: [
      () => [
        // block b takes block z's key
        execute({type: 'block.set', at: [{_key: 'b'}], props: {_key: 'z'}}),
        execute({
          type: 'decorator.add',
          decorator: 'strong',
          at: {
            anchor: {path: [{_key: 'a'}, 'children', {_key: 'a1'}], offset: 0},
            focus: {path: [{_key: 'c'}, 'children', {_key: 'c1'}], offset: 1},
          },
        }),
      ],
    ],
  })
  // Previously: a and c were bold, b was not
  ```

- [#3802](https://github.com/portabletext/editor/pull/3802) [`ccf9b52`](https://github.com/portabletext/editor/commit/ccf9b52b2151a2d3b1280aa6b86a5836e840b562) Thanks [@christianhg](https://github.com/christianhg)! - fix: resolve `getNodes` range bounds to the node they name
  
  Selectors that walk the nodes between the selection's start and end, such as `getSelectedBlocks`, now treat each selection point as the node it names. A negative index counts once from the end of its array, a point whose index is outside the array or whose key is missing names nothing, so the walk between the two points yields nothing, and a point inside a text block's `markDefs` stands for the text block that owns the annotation.
  
  Against a document of three text blocks `b0`, `b1` and `b2`, each with one span `s0`, `s1` and `s2`:
  
  ```ts
  const snapshot = editor.getSnapshot()
  
  getSelectedBlocks({
    ...snapshot,
    context: {
      ...snapshot.context,
      selection: {
        anchor: {path: [-3, 'children', 0], offset: 0},
        focus: {path: [-2, 'children', 0], offset: 0},
      },
    },
  })
  // Now: `b0` and `b1`. Previously: no blocks.
  
  getSelectedBlocks({
    ...snapshot,
    context: {
      ...snapshot.context,
      selection: {
        anchor: {path: [{_key: 'missing'}, 'children', {_key: 's0'}], offset: 0},
        focus: {path: [{_key: 'b2'}, 'children', {_key: 's2'}], offset: 0},
      },
    },
  })
  // Now: no blocks. Previously: `b0`, `b1` and `b2`.
  ```
  
  A range bounded by an annotation path no longer starts or ends at a span in the same block that shares the annotation's `_key`, which dropped the spans before it from the start of a range and added the spans up to it at the end.

- [#3813](https://github.com/portabletext/editor/pull/3813) [`95e8b35`](https://github.com/portabletext/editor/commit/95e8b3580c8fef682bbd8badcfeb40e5906eae0e) Thanks [@christianhg](https://github.com/christianhg)! - fix: order `getNodes` range siblings by the value when `blockIndexMap` is stale

- [#3923](https://github.com/portabletext/editor/pull/3923) [`ac6121d`](https://github.com/portabletext/editor/commit/ac6121d21c5373a11dfaa1bcda6c1131a2ade56e) Thanks [@christianhg](https://github.com/christianhg)! - fix: require an `insert` to name an item that is there
  
  An `insert` whose `at` ended in an index with no item could change the editor without the change reaching the stored document, and a remote `insert` of several items without `_key` could drop or reorder items.
  
  - `insert` at `[3]` on three blocks, `position: 'before'`: was appending the block with a patch that addresses nothing, now changes nothing. The same applies inside a container field, such as `[{_key: 'c1'}, 'content', 3]`.
  - `insert` at `[3]` on three blocks, `position: 'after'`: was logging a console error, now changes nothing.
  - `insert` at `[2]` on three blocks, `position: 'after'`, or at `[0]`, `position: 'before'`, into an empty array: unchanged, still inserts.
  - Remote `insert` of `[8, 9]` without `_key` at `[0, 'matrix', 0, 1]`: was keeping only `8`, now inserts both.
  - Remote `insert` of several items without `_key` at a negative or keyed anchor: was putting them out of order, now keeps their order.

- [#3855](https://github.com/portabletext/editor/pull/3855) [`718d2be`](https://github.com/portabletext/editor/commit/718d2be010375ba9dd23d70a536530aae5f8dd9e) Thanks [@christianhg](https://github.com/christianhg)! - fix: stop repeating the text before the insert point when `insert.blocks` with `placement: 'auto'` gets a numeric `at`
  
  Inserting blocks in the middle of a text block with `placement: 'auto'` and an `at` that uses numeric path segments now moves only the text after the insert point behind the inserted blocks. Previously the whole text of the block was copied there. Starting from a text block `foo`:
  
  ```ts
  const point = {path: [0, 'children', 0], offset: 1}
  
  editor.send({
    type: 'insert.blocks',
    placement: 'auto',
    at: {anchor: point, focus: point},
    blocks: ['x1', 'x2'].map((text) => ({
      _type: 'block',
      children: [{_type: 'span', text}],
    })),
  })
  // Now: fx1, x2oo
  // Previously: fx1, x2foo
  ```

- [#4009](https://github.com/portabletext/editor/pull/4009) [`7208a1b`](https://github.com/portabletext/editor/commit/7208a1bc56ca59049b8c7cda99f77128933beb3d) Thanks [@christianhg](https://github.com/christianhg)! - fix: insert blocks into the empty container field the selection is on
  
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

- [#3807](https://github.com/portabletext/editor/pull/3807) [`8937a8d`](https://github.com/portabletext/editor/commit/8937a8d69e426a4a3f3f284873a529bc2202ea76) Thanks [@christianhg](https://github.com/christianhg)! - fix: leave the zero-width character out of empty lines on iOS
  
  Typing into an empty block on iOS now gets the keyboard's automatic first-word capitalisation. Previously the keyboard turned Shift off, so typing "hello" into an empty block gave "hello".

- [#3799](https://github.com/portabletext/editor/pull/3799) [`7bcc1e8`](https://github.com/portabletext/editor/commit/7bcc1e8d1c1ef581b13986b01531f9dc351a2655) Thanks [@christianhg](https://github.com/christianhg)! - fix: return `false` from `isBlock` and `isInline` when the path names no node
  
  `isBlock` and `isInline` from `@portabletext/editor/traversal` now return `false` for any path where `hasNode` is `false`, matching the empty value every other lookup returns there. Previously `isBlock` answered `true` for a key that isn't in the document, a missing node inside a container, the empty path, and a path into a block object's own data. `isInline` answered `true` for a missing span or a missing annotation key on a text block.
  
  With a document holding a text block `b1` (with a link annotation `link1`) and an image `image1`:
  
  ```ts
  const snapshot = editor.getSnapshot()
  
  // Each previously returned `true`
  isBlock(snapshot, [{_key: 'missing'}])
  isBlock(snapshot, [])
  isBlock(snapshot, [{_key: 'image1'}, 'caption', 0])
  isInline(snapshot, [{_key: 'b1'}, 'children', {_key: 'missing'}])
  isInline(snapshot, [{_key: 'b1'}, 'markDefs', {_key: 'missing'}])
  ```
  
  A path to an annotation that does exist, such as `[{_key: 'b1'}, 'markDefs', {_key: 'link1'}]`, also makes `isInline` return `false` now instead of `true`, matching `getNode` and `hasNode`, which find no node there. Use `getAnnotation` to look up the annotation itself.

- [#3602](https://github.com/portabletext/editor/pull/3602) [`be03281`](https://github.com/portabletext/editor/commit/be03281252910647eb369d18092bcfaa164cdea7) Thanks [@pepahlavacek](https://github.com/pepahlavacek)! - fix: keep the caret after pasted blocks inserted mid-block

- [#3928](https://github.com/portabletext/editor/pull/3928) [`79f5fd4`](https://github.com/portabletext/editor/commit/79f5fd4498af0274ee3deff5e007e4857bff0cfa) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep a selection placed at an empty field
  
  Selecting an empty root (`{path: [], offset: 0}`) or an empty container field (`{path: [{_key: 'c1'}, 'content'], offset: 0}`) now keeps that selection instead of clearing it or normalizing a block into the field. Moving selection out of or into a root field point, undoing or redoing a history step that carries one, and reading `PortableTextEditor.focusBlock` there no longer throw.

- [#3847](https://github.com/portabletext/editor/pull/3847) [`c952baa`](https://github.com/portabletext/editor/commit/c952baa0442be646eb1ed877a0f9908a7a8666cb) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep a key pointing at the first block that has it after a later block takes it
  
  When a block takes an earlier sibling's `_key`, a path with that key still names the earlier block, the first one that has it. Such a value exists until the editor normalizes it, for example between the actions of one behavior. Previously the path moved to the block that had just taken the key, so a following action addressed the wrong block:
  
  ```tsx
  // Text blocks a, b and c, each with one span (a1 in a, c1 in c)
  defineBehavior({
    on: 'custom.rename and bold',
    actions: [
      () => [
        // block b takes block a's key
        execute({type: 'block.set', at: [{_key: 'b'}], props: {_key: 'a'}}),
        execute({
          type: 'decorator.add',
          decorator: 'strong',
          at: {
            anchor: {path: [{_key: 'a'}, 'children', {_key: 'a1'}], offset: 0},
            focus: {path: [{_key: 'c'}, 'children', {_key: 'c1'}], offset: 3},
          },
        }),
      ],
    ],
  })
  // Previously: b and c were bold, a was not
  ```
  
  Paths also keep naming the first block with a key when a block with a repeated key is inserted, removed, given a new key or has its content replaced.

- [#3832](https://github.com/portabletext/editor/pull/3832) [`4d885d6`](https://github.com/portabletext/editor/commit/4d885d643a6985a5b98473ade6c6fefa166cfc54) Thanks [@christianhg](https://github.com/christianhg)! - fix: key every keyless node that a remote batch inserts
  
  When a remote batch inserts several blocks without a `_key` (for example one `insert` patch with three keyless text blocks, each holding a keyless span), every block and every span now gets a `_key`. Missing keys among siblings are assigned from the first sibling to the last, before the siblings' own children are keyed. Previously only some of them were keyed (in the three-block case, two blocks and one span). A large batch, such as 100 keyless blocks, now keys every block and span too, where it previously left blocks without keys.

- [#3988](https://github.com/portabletext/editor/pull/3988) [`8eb0f78`](https://github.com/portabletext/editor/commit/8eb0f78e9b73efe306cc825981cd2f1c2bc37393) Thanks [@christianhg](https://github.com/christianhg)! - fix: merge text blocks when deleting across them in a field that renames its text block
  
  Deleting a selection that spans two text blocks in an array field whose text block has its own `name` now joins them into one block, as it already did without `name`.
  
  - Backspace from offset 1 in `foo` to offset 1 in `bar`: was two blocks `f` and `ar`, now one block `far`

- [#3720](https://github.com/portabletext/editor/pull/3720) [`9758101`](https://github.com/portabletext/editor/commit/97581019a8024c583ea12e4ee4f998ec2aff2197) Thanks [@christianhg](https://github.com/christianhg)! - fix: draw a misplaced span or text block as an object
  
  A span where a block belongs, or a text block inside another text block's `children`, is now drawn as an object box, not as editable text. The editor keeps these nodes as received and sends no correction patches for them. A collaborator's misplaced span no longer crashes the editable. Backspace just after a misplaced text block removes it and joins the text around it.
  
  The traversal functions in `@portabletext/editor/traversal` treat these nodes as objects. `getSpan` and `getTextBlock` return nothing for them. `getBlock` and `isLeafObject` treat a misplaced span as a block object. `getChildren`, `getNode` and `getNodes` do not go into a text block inside another text block's `children`, and `getAnnotation` does not read its `markDefs`.
  
  `getFocusChild` and `getAnchorChild` return a text block inside a text block's `children` as an inline object. The editor can add an empty span beside it, as it does beside any inline object.

- [#3962](https://github.com/portabletext/editor/pull/3962) [`3698843`](https://github.com/portabletext/editor/commit/36988435d55fed7d79bcfa8bebc81403ac4989cc) Thanks [@christianhg](https://github.com/christianhg)! - fix: place a block moved into a container before its target
  
  Moving a block into a container now places it before the target, also when the target has the same key as one of the moved block's siblings outside the container.

- [#3809](https://github.com/portabletext/editor/pull/3809) [`c0a31eb`](https://github.com/portabletext/editor/commit/c0a31eb421e9ea84e2ef55a16c4e2d3c22be0c35) Thanks [@christianhg](https://github.com/christianhg)! - fix: let the next node registration take over when the first unmounts
  
  When two `NodePlugin`s register the same type, the first still wins, and the second now takes over once the first unmounts instead of leaving the type unregistered. Unmounting the second, skipped registration no longer removes the first one:
  
  ```tsx
  <NodePlugin nodes={[defineBlockObject({type: 'image', render: renderA})]} />
  <NodePlugin nodes={[defineBlockObject({type: 'image', render: renderB})]} />
  // Unmount the first plugin: images now render with `renderB`.
  // Previously they fell back to the default rendering.
  // Unmount the second plugin instead: images keep `renderA`.
  // Previously they fell back to the default rendering.
  ```
  
  Each `NodePlugin` mount counts as its own registration, even when several plugins share one node definition, so the takeover follows mount order. A `NodePlugin` that re-renders with a new `nodes` array keeps its place ahead of later registrations.
  
  This applies to every node kind, including a registration that was rejected because the same type was already registered as another kind, such as a block object blocked by a container: it takes over once the container unmounts.

- [#3969](https://github.com/portabletext/editor/pull/3969) [`8c33634`](https://github.com/portabletext/editor/commit/8c33634faca9f017739df1cab4a4c3fe25d06038) Thanks [@christianhg](https://github.com/christianhg)! - fix: `isActiveAnnotation` with `mode: 'partial'` finds annotations inside containers
  
  An expanded selection covering annotated text inside a container (for example a text block in a callout) now reports the annotation as active, as it already did at the top level.

- [#3702](https://github.com/portabletext/editor/pull/3702) [`c822e68`](https://github.com/portabletext/editor/commit/c822e68640ec33342bb790909193300bbc3a330a) Thanks [@christianhg](https://github.com/christianhg)! - fix: write and read editor paths in Sanity's path format
  
  A nested field named `true`, `false` or `null` is now written in its quoted form, as `@sanity/util/paths` writes it. A block inside a container field named `null` now has `data-pt-path` `[_key=="k0"]["null"][_key=="k1"]` instead of `[_key=="k0"].null[_key=="k1"]`, and its `blockIndexMap` key changes the same way. Selectors and code that read those keys need the new form. Every other `data-pt-path` value and `blockIndexMap` key is unchanged.

- [#3805](https://github.com/portabletext/editor/pull/3805) [`aa46263`](https://github.com/portabletext/editor/commit/aa462630bc374e0790b34d7186d0a7ba87558f43) Thanks [@christianhg](https://github.com/christianhg)! - fix: render the placeholder after the empty span so Android keyboards capitalise the first word
  
  Gboard on Android now capitalises the first word typed into an empty editor that uses `renderPlaceholder`. In the rendered DOM, the placeholder element now comes after the empty span instead of before it.

- [#3922](https://github.com/portabletext/editor/pull/3922) [`71c15cc`](https://github.com/portabletext/editor/commit/71c15cc81af2cbc7a0ae9b3ad500b9bd6efe4479) Thanks [@christianhg](https://github.com/christianhg)! - fix: give a container's placeholder text block the name that container's field gives it
  
  Emptying a container whose field renames its text blocks left a placeholder you could not type in.
  
  - Delete a range covering a whole container with a `{type: 'block', name: 'paragraph'}` field: left an uneditable `block`, now leaves an editable `paragraph`.

- [#3956](https://github.com/portabletext/editor/pull/3956) [`cc32bda`](https://github.com/portabletext/editor/commit/cc32bda0a6b2408741cf337ee278e09db341f8e4) Thanks [@christianhg](https://github.com/christianhg)! - fix: render a block object or text block registered in a container's `of` instead of a global container of the same type
  
  With these registrations, a `note` inside a callout rendered through the global `note` container, with its `body` editable, instead of through the callout's block-object `render`:
  
  ```tsx
  <NodePlugin
    nodes={[
      defineContainer({
        type: 'callout',
        arrayField: 'content',
        of: [defineBlockObject({type: 'note', render: renderCompactNote})],
      }),
      defineContainer({type: 'note', arrayField: 'body'}),
    ]}
  />
  ```
  
  The same applies to a `defineTextBlock({type: 'note'})` entry for a field that renames its text block to `note`: it now renders as that text block. A `'*'` block-object entry in `of` still leaves the global container in place.

- [#3982](https://github.com/portabletext/editor/pull/3982) [`40b8126`](https://github.com/portabletext/editor/commit/40b812660ced56d878947debb2cda8694d507760) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep a container registered only inside its parent when a delete covers exactly its content
  
  Deleting a range from the start to the end of such a container now clears it and leaves an empty text block, as it already did for a container registered at the top level. Before, the container was removed.

- [#3959](https://github.com/portabletext/editor/pull/3959) [`19856ca`](https://github.com/portabletext/editor/commit/19856ca446ce98cf002e5a065d158603491660dd) Thanks [@christianhg](https://github.com/christianhg)! - fix: move the caret and end range decorations when a remote patch replaces the text under them
  
  When a remote patch replaces a span's text, a whole block, or a block's children with a `set`, the editor now treats the old content as gone. The caret lands at the end of the new text for a span text `set`, on the nearest span for a replaced block, and at the start of the first new span for replaced children, instead of being clamped onto the new content. A range decoration on replaced content now reports `newSelection: null` to `onMoved` (and `newRange: null` to `onMapped` for registered decorations), even when the new text happens to equal the old. A remote patch that renames a block's `_key` now keeps the caret and decorations in the renamed block. Deleting all the text a range decoration covers now reports it as gone (`newSelection: null`) instead of moving it to a collapsed range.

- [#4010](https://github.com/portabletext/editor/pull/4010) [`0a36e0d`](https://github.com/portabletext/editor/commit/0a36e0d6c0148e77c7bf89049daf76b4b6bde172) Thanks [@christianhg](https://github.com/christianhg)! - fix: typing after a custom event that raises an edit undoes the same way as after one that executes it
  
  After a custom event whose Behavior raises or forwards an edit, text typed right after that edit once the event has finished now undoes together with it, as it already did when the Behavior executes the edit. For example, `foo`, then a custom event that inserts `bar`, then typing `baz`: one undo now gives `foo`, where before it gave `foobar`.
  Input sent in the same synchronous call stack as the event now gets its own undo step instead of joining the event's.

- [#3861](https://github.com/portabletext/editor/pull/3861) [`0cd334d`](https://github.com/portabletext/editor/commit/0cd334d8d963b2645a76bfc3d4eee04fe1e25aff) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep `rangeDecorations` moving with the text on a read-only editor
  
  Decorations passed through `PortableTextEditable`'s `rangeDecorations` prop now follow the text they decorate when a read-only editor receives remote patches, and their `onMoved` callbacks fire, just like decorations added with `editor.registerDecorations`. Previously they stayed at their old offsets, so a remote insert before a decorated word left the decoration over the wrong text.

- [#3922](https://github.com/portabletext/editor/pull/3922) [`85fd677`](https://github.com/portabletext/editor/commit/85fd6775b49996596dc53d98be21f82f004aefcb) Thanks [@christianhg](https://github.com/christianhg)! - fix: reject a text block registration a container field does not name
  
  `defineContainer` registered a `defineTextBlock` in `of` whose `type` the field does not use.
  
  - `defineTextBlock({type: 'block'})` on `{type: 'block', name: 'paragraph'}`: was registered, now warns (`block` not found) and is skipped.
  - `defineTextBlock({type: 'block'})` on `{type: 'block'}` with root block `text`: was registered, now warns and is skipped.
  - `defineTextBlock` using the field's text block name: unchanged.

- [#3792](https://github.com/portabletext/editor/pull/3792) [`8c8bc18`](https://github.com/portabletext/editor/commit/8c8bc18a8ab948c7fd551bf69aa11177240d73ea) Thanks [@christianhg](https://github.com/christianhg)! - fix: replace the anchor item on a remote `insert` with position `replace`
  
  A remote `insert` patch with position `replace` now removes the item it addresses and puts the inserted items in its place, at the root, inside a container and among a block's spans, and for paths that address the item by key, by index or by a negative index. Previously the editor inserted the items before the addressed item and kept it, so the editor's value ended up with an extra block or span that the document no longer had.

- [#3762](https://github.com/portabletext/editor/pull/3762) [`b560b03`](https://github.com/portabletext/editor/commit/b560b031bd8549d254f1c200518df22447646546) Thanks [@christianhg](https://github.com/christianhg)! - fix: rebase undo and redo only against remote patches that changed the value
  
  Undo after a remote patch that changed nothing, such as a stale `diffMatchPatch` whose hunks don't match the current text, now undoes the local edit. Previously the edit could stay in place:
  
  ```ts
  // The span reads 'foobar', and the user types 'x' at the end
  editor.send({
    type: 'apply',
    patches: [diffMatchPatch('bazbazbaz', 'qbazbazbaz', textPath)],
  })
  editor.send({type: 'history.undo'})
  // Previously the span still read 'foobarx'. It now reads 'foobar'
  ```
  
  A remote whole-value `unset` still clears the undo and redo stacks.

- [#3616](https://github.com/portabletext/editor/pull/3616) [`e4e4d1b`](https://github.com/portabletext/editor/commit/e4e4d1bc8cff842e5e4176979479a4bafc5061a8) Thanks [@christianhg](https://github.com/christianhg)! - fix: address the item counted from the end when its key is empty or shared with a sibling
  
  A remote patch at a negative index now changes the item counted from the end of the array, like Sanity, even when that item's key is empty or shared with a sibling. Before, such a patch could land on another item with the same key.

- [#3607](https://github.com/portabletext/editor/pull/3607) [`0bab687`](https://github.com/portabletext/editor/commit/0bab6879efdd0443bb5d9295130927e64799190c) Thanks [@christianhg](https://github.com/christianhg)! - fix: resolve negative indexes in remote patch paths from the end of the array
  
  Remote `set`, `unset` and single-item `insert` patches with negative indexes now resolve from the end of the array at any depth, like Sanity. A negative index that falls before the start of the array changes nothing, except that an insert at `-1` into an empty array still inserts.

- [#3756](https://github.com/portabletext/editor/pull/3756) [`5824234`](https://github.com/portabletext/editor/commit/5824234bd36536248d2ef9082b6eb7cee65ad0dc) Thanks [@christianhg](https://github.com/christianhg)! - fix: emit no operation for a remote patch that cannot change a field
  
  A remote `diffMatchPatch` on a string outside span text, such as a block's `style`, no longer emits an `operation` event when the resulting string is identical to the current one. That covers a stale diff whose hunks all miss and a diff that leaves the string as it is. Previously both emitted a `set` operation writing the current string back. A diff whose hunks match only in part still emits a `set` when the hunks that match change the string.
  
  A remote range `unset` on a field that isn't an array no longer emits an `operation` event either. Previously it emitted an operation at the range path, though the field was unchanged:
  
  ```ts
  editor.send({
    type: 'apply',
    patches: [
      {type: 'unset', path: [{_key: 'b1'}, 'style', [0, '']], origin: 'remote'},
    ],
  })
  // Previously emitted an `operation` event for this `unset`, though `style` was unchanged
  ```

- [#3901](https://github.com/portabletext/editor/pull/3901) [`e8ab5c0`](https://github.com/portabletext/editor/commit/e8ab5c01fa6e8d844664e650c1dd4761655c7687) Thanks [@christianhg](https://github.com/christianhg)! - fix: apply remote `set` and `insert` patches at an index range
  
  A remote `set` or `insert` whose path holds an index range, such as `[[1, 3]]` or `[[1, '']]`, now changes each item the range covers. Previously the editor dropped such a patch at the top level, and inside a block object's array field a `set` replaced the whole array while an `insert` logged an error and changed nothing.
  
  A remote `unset` at a reversed range such as `[[3, 1]]` now copies the items between the bounds back in at the start bound, and the editor renames the copies that would otherwise share a `_key` with their original.

- [#3960](https://github.com/portabletext/editor/pull/3960) [`c18aa28`](https://github.com/portabletext/editor/commit/c18aa2803ede7589a54ec66a8acdb8b640d399aa) Thanks [@christianhg](https://github.com/christianhg)! - fix: apply a remote `setIfMissing` to a field holding `null`
  
  A collaborator's `setIfMissing` now writes its value when the field it targets, or a field on its path, holds `null`. A field holding any other value, `[]` and `{}` included, is still left alone.
  
  - `setIfMissing` of `'A cat'` at `[{_key: 'b1'}, 'alt']` where `alt` is `null`: was `null`, now `'A cat'`
  - `setIfMissing` of `'done'` at `[{_key: 'b1'}, 'target', 'status']` where `target` is `null`: was `null`, now `{status: 'done'}`

- [#3634](https://github.com/portabletext/editor/pull/3634) [`b3125b6`](https://github.com/portabletext/editor/commit/b3125b657a0b1d186b0a22f9224cea3db93c385c) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove a block or span when `set` gives it a non-object value
  
  A `set` of a block or span to a value that is not an object, such as `null` or a string, now removes it. Before, the block stayed on screen while the host received `set null`, so anything typed in it afterwards was lost.

- [#3915](https://github.com/portabletext/editor/pull/3915) [`5fa709c`](https://github.com/portabletext/editor/commit/5fa709c1e76c0eb6ef44aec4445b854e0babd8d5) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove non-object entries in a text block a container field renames
  
  A `null` or other non-object entry in the `children` or `markDefs` of a text block renamed by a container field's `of` (for example `{type: 'block', name: 'paragraph'}`) is now removed with an `unset` patch, as it already is for text blocks at the root.

- [#3806](https://github.com/portabletext/editor/pull/3806) [`6e05c5c`](https://github.com/portabletext/editor/commit/6e05c5ca76c7986d998d0fc1ad1940ed1ebc75f6) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove the placeholder by key when a remote `insert` fills an empty editor
  
  A collaborator's blocks that `replace` the first index of a field that is empty on your screen now all appear, and the editor removes its own empty paragraph. Before, one of their blocks was dropped and the empty paragraph stayed.

- [#3944](https://github.com/portabletext/editor/pull/3944) [`74e75b7`](https://github.com/portabletext/editor/commit/74e75b7495211e515e6fc976818da8d32b40b762) Thanks [@christianhg](https://github.com/christianhg)! - fix: edit a text block a container field renames with the keyboard and the block events
  
  A text block a field renames with `{type: 'block', name: 'paragraph'}` could be read but not edited: arrow keys left the caret where it was, Backspace and Delete left the text alone, Backspace at the start of a `paragraph` and Delete at the end of one did not merge it with its neighbour, and `style.toggle` and `list item.toggle` set nothing. All of those now work there as they do in a root `block`. A merge keeps the annotations of the block it folds in, Delete in an empty renamed list item merges the next block into it and keeps the bullet, and Delete in an empty `paragraph` removes it and puts the caret at the start of the next one.

- [#3913](https://github.com/portabletext/editor/pull/3913) [`5163c58`](https://github.com/portabletext/editor/commit/5163c5868836243f8376118f6b221c20a173f431) Thanks [@christianhg](https://github.com/christianhg)! - fix: stop a renamed text block from activating a container of the same name
  
  When a field renames its text block (`of: [{type: 'block', name: 'paragraph'}]`) and you also register `defineContainer({type: 'paragraph', ...})`, the editor treated those text blocks as containers and added `_key`s to their data field on load, emitting patches with no user edit. Inside such a field a `paragraph` is now a text block, and the registration applies only where `paragraph` is a block object.
  
  A node below an object that isn't a registered container also no longer activates its own container registration.

- [#3902](https://github.com/portabletext/editor/pull/3902) [`ebe9076`](https://github.com/portabletext/editor/commit/ebe9076329e65a7713a8b89337a3724a69448e56) Thanks [@christianhg](https://github.com/christianhg)! - fix: edit text blocks that a container field renames
  
  A container field can accept text blocks under its own name with an `of` member such as `{type: 'block', name: 'paragraph'}`. Those blocks now render and edit as text blocks: typing, `insert.text`, select-all delete and a remote `diffMatchPatch` on their spans change them, and they get the empty span a caret needs after a trailing inline object or in place of emptied children. Previously they rendered as block objects and these edits did nothing. Splitting, merging, `insert.block`, pasting, decorators, annotations and the text-block selectors don't support them yet.

- [#4004](https://github.com/portabletext/editor/pull/4004) [`9f30c5e`](https://github.com/portabletext/editor/commit/9f30c5e370c906fcaa3231124b7ff73e15588d8f) Thanks [@christianhg](https://github.com/christianhg)! - fix: list items in a field that renames its text block behave as lists
  
  In a container field such as `{type: 'block', name: 'paragraph', lists: [...]}`, list items were treated as plain text blocks.
  
  - Tab / Shift+Tab on a list item: was nothing, now changes its level.
  - Backspace at the start of a block after an empty list item: was nothing, now merges into that list item.
  - Delete from the start of one list item into another: was the second item's list type and level kept, now the first item's.
  - Inserting list blocks after a list item: was they kept their own level and list type, now they take the list item's level offset (keeping their relative levels), and the list type of the list item at their level when it isn't empty.
  - `PortableTextEditor.hasListStyle` on a list item: was `false`, now `true`.

- [#3955](https://github.com/portabletext/editor/pull/3955) [`7c30121`](https://github.com/portabletext/editor/commit/7c30121b3fb4041a01dfea27602e9bb1a06b2c4c) Thanks [@christianhg](https://github.com/christianhg)! - fix: render a renamed text block as text when a container has the same name
  
  A text block that a container field renames, such as `of: [{type: 'block', name: 'note'}]`, now renders as a text block even when a `note` container is registered with `defineContainer`. Before, it rendered through the `note` container's `render` while editing still treated it as text.

- [#3927](https://github.com/portabletext/editor/pull/3927) [`3d295cc`](https://github.com/portabletext/editor/commit/3d295ccec1b7f7477d1bf7a9a475b34652d0869b) Thanks [@christianhg](https://github.com/christianhg)! - fix: classify text blocks a container field renames in the selection selectors
  
  The selection selectors treated a field-renamed text block (`{type: 'block', name: 'paragraph'}`) as a block object instead of a text block.
  
  - Caret in a `paragraph`: was `undefined`/`[]` and a block object, now a text block
  - Expanded range over a partial link in it: was active, now inactive
  - Toggling off its style or list: was no change, now removed
  - A `block` in that field: was a text block, now a block object

- [#3791](https://github.com/portabletext/editor/pull/3791) [`52acd4b`](https://github.com/portabletext/editor/commit/52acd4b6ea3ee184c41408b98678c70e9ffa5d75) Thanks [@christianhg](https://github.com/christianhg)! - fix: scan siblings when `blockIndexMap` has no entry in `getNodes` and insert key checks
  
  Range walks over a snapshot whose `blockIndexMap` has no entry for the nodes being compared no longer treat different siblings as the same position, so they no longer return nodes that lie outside the range. Inserting blocks whose `_key` already exists in the document now gives them fresh keys even when the snapshot's `blockIndexMap` has no entry for that key, instead of keeping the duplicate.

- [#3970](https://github.com/portabletext/editor/pull/3970) [`23b0aec`](https://github.com/portabletext/editor/commit/23b0aec551c25d7f7c624ab511301fe270b5b41a) Thanks [@christianhg](https://github.com/christianhg)! - fix: `getSelectedChildren` and `getSelectedSpans` tell apart spans that share a key in different blocks
  
  A selection across blocks whose children reuse the same `_key` now returns every child it touches. Before, the span it ended in or the span it started in could be dropped.

- [#3927](https://github.com/portabletext/editor/pull/3927) [`65f223b`](https://github.com/portabletext/editor/commit/65f223ba0dd9eb937c0d83485975d2bb5c4679da) Thanks [@christianhg](https://github.com/christianhg)! - fix: return all selected text blocks when containers reuse a block key
  
  `getSelectedTextBlocks` returned only the first block when a selection started and ended in blocks from different containers that shared a `_key`.
  
  - Selection from `c1.content[p1]` to `c2.content[p1]`: was only the first block, now both blocks

- [#3957](https://github.com/portabletext/editor/pull/3957) [`788b0e7`](https://github.com/portabletext/editor/commit/788b0e744176aafc5a40d91f21c3ab6389cf6c48) Thanks [@christianhg](https://github.com/christianhg)! - fix: `getSelectedValue` slices renamed text blocks inside containers
  
  When a container field renames its text block (`{type: 'block', name: 'paragraph'}` in its `of`), a selection inside that block now returns only the selected text, as it does for a root text block. Before, the whole block was returned.

- [#4005](https://github.com/portabletext/editor/pull/4005) [`3844071`](https://github.com/portabletext/editor/commit/38440711f355ecebb1bd7e89df8894d956d585e3) Thanks [@christianhg](https://github.com/christianhg)! - fix: read the text of text blocks that a container field renames
  
  `getSelectionText`, `getBlockTextBefore` and `getBlockTextAfter` ignored the text inside a text block that its container field renames, for example `{type: 'block', name: 'paragraph'}`, so they returned an empty string there. They now return the text, the same as for a field that doesn't rename the text block.
  
  - `getSelectionText` in a renamed text block: was `''`, now the selected text
  - `getBlockTextBefore` / `getBlockTextAfter` in a renamed text block: was `''`, now the text before / after the caret

- [#3884](https://github.com/portabletext/editor/pull/3884) [`323b638`](https://github.com/portabletext/editor/commit/323b6381f2c6c429a0324c2338f6839e01a2d1c6) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep custom fields on spans when the editor joins spans with the same marks
  
  When an edit left two spans with the same marks next to each other, the editor joined them and dropped the second span's custom fields. Now it only joins them when their custom fields match, so spans with different custom fields stay separate.

- [#3987](https://github.com/portabletext/editor/pull/3987) [`61fe0c3`](https://github.com/portabletext/editor/commit/61fe0c316718739688ba432d0cd7e4ee35c3c17b) Thanks [@christianhg](https://github.com/christianhg)! - fix: split and break text blocks in a field that renames its text block
  
  In a container field declared as `{type: 'block', name: 'paragraph'}`, Enter did not behave as it does in a field that keeps the default name.
  
  - Enter at the end, at the start, or at the end of a list item: was nothing, now adds a `paragraph` after or before it, keeping the list item and level.
  - Enter after the `f` of `foo`: was `oo` and `oo`, now `f` and `oo`.
  - Enter then Backspace: was `oooo`, now `foo`.
  - Enter over a selected `bar` in `foobarbaz`: was `foobaz`, now `foo` and `baz`.

- [#3793](https://github.com/portabletext/editor/pull/3793) [`9273d10`](https://github.com/portabletext/editor/commit/9273d108a014943f51b965b1c61f6fe04ff7f8e2) Thanks [@christianhg](https://github.com/christianhg)! - fix: track the editor's own placeholder by key when sending the first edit
  
  Typing into an empty paragraph that a collaborator added to an empty field no longer sends that paragraph to the host a second time, and an edit that leaves the editor's own empty paragraph unchanged, such as setting its `style` to `normal`, now sends the paragraph before the edit.

- [#3836](https://github.com/portabletext/editor/pull/3836) [`b77354f`](https://github.com/portabletext/editor/commit/b77354f1c912c9f929e61cf341af4f7007f54c48) Thanks [@christianhg](https://github.com/christianhg)! - fix: return paths that name the node they came from in traversal lookups
  
  When siblings share a `_key`, a keyed path segment names the first of them. The node lookups in `@portabletext/editor/traversal` (`getNode`, `getChildren`, `getSibling`, `getParent`, `getAncestors` and the other lookups built on them that return a node and its path) now give a later sibling with the same key its index in the path they return. Given a `blockIndexMap` built from the snapshot's value, passing that path back to `getNode` returns the same node. The first sibling with the key keeps its keyed segment. `getAnnotation` is not one of these lookups: it returns a `markDefs` path, which `getNode` resolves to the block that owns the annotation.
  
  ```ts
  // value: [{_type: 'image', _key: 'd'}, {_type: 'box', _key: 'd'}]
  getNode(snapshot, [1])
  // Now: {node: box, path: [1]}
  // Previously: {node: box, path: [{_key: 'd'}]}, a path that names the image
  ```

- [#3798](https://github.com/portabletext/editor/pull/3798) [`f89f6be`](https://github.com/portabletext/editor/commit/f89f6be3ce1552704bc1803f807a92417d9f25a9) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep a collaborator's replaced content when undoing a local edit
  
  Undoing a local edit no longer changes content a collaborator replaced it with. If you typed at the end of a span and a collaborator then replaced that span (an `insert` patch with `position: 'replace'`), undo removed characters from the collaborator's text. Undo now skips edits to content a collaborator has replaced.

- [#3825](https://github.com/portabletext/editor/pull/3825) [`4e29a19`](https://github.com/portabletext/editor/commit/4e29a1923a5cfaf5ddd76acbd3bd73513c39ab2d) Thanks [@christianhg](https://github.com/christianhg)! - fix: record remote patches with keyed paths for undo and redo
  
  Undoing a local edit no longer changes a block a collaborator put in place of the edited one. If you typed in a block and a collaborator then removed it by index (`{type: 'unset', path: [1]}`) and inserted a new block with the same `_key`, undo removed characters from the collaborator's new text. Undo now skips edits to blocks a collaborator removed, whether the patch names the block by key or by a non-negative index.

- [#3838](https://github.com/portabletext/editor/pull/3838) [`b8148b3`](https://github.com/portabletext/editor/commit/b8148b3e503930276ca1c53621ca3a6928d4e86f) Thanks [@christianhg](https://github.com/christianhg)! - fix: make path lookups faster
  
  Lookups in `@portabletext/editor/traversal`, and the editing, selection and rendering work in the editor that uses them, are faster. Resolving every span in a document of 1,000 text blocks with `getNode` takes about 0.93ms instead of 2.4ms, and getting every block's children with `getChildren` takes about 0.86ms instead of 1.6ms. Lookups inside containers improve by the same ratio. Return values are unchanged.
- Updated dependencies [[`c0a8b5e`](https://github.com/portabletext/editor/commit/c0a8b5e4e5751047c3d7e77ba6d19d1813e0b028), [`5fa8cd4`](https://github.com/portabletext/editor/commit/5fa8cd4801cde6026d727e9873206b42b5792904), [`8c00802`](https://github.com/portabletext/editor/commit/8c00802706dca649f243217631231df393e58013), [`a79f6c6`](https://github.com/portabletext/editor/commit/a79f6c6d71a1053f2107545d2aba11366b5f7f27), [`9ed497f`](https://github.com/portabletext/editor/commit/9ed497fa83b9f55a22486d39db515dcdb4176886), [`172940c`](https://github.com/portabletext/editor/commit/172940c15bfd5ab050e49812607a9ce17fa2abb9), [`0de18e6`](https://github.com/portabletext/editor/commit/0de18e669c64ce4c2106aaf8d25a44c0e4da0b55), [`01972c0`](https://github.com/portabletext/editor/commit/01972c070a13bfeeb7c79818b011a90d9026aac5), [`9b432f7`](https://github.com/portabletext/editor/commit/9b432f73f98c295d3946bc223ed383c02ecff785), [`28b16ee`](https://github.com/portabletext/editor/commit/28b16eebb14eec3d42ce2cbfa38f66758ac2b950), [`1dde58b`](https://github.com/portabletext/editor/commit/1dde58bae9333e3838dbcc2e113ac7302ae04439), [`9dee8aa`](https://github.com/portabletext/editor/commit/9dee8aa36e4cc3095853cf54fea825e0d3732ad5), [`52621af`](https://github.com/portabletext/editor/commit/52621afef9f60fea2a9dc63d5f1cade06fe28995), [`f8004c3`](https://github.com/portabletext/editor/commit/f8004c33a48e730e074c1508ae1cb6dc693a26bb), [`6245b7a`](https://github.com/portabletext/editor/commit/6245b7aa4bd6342d691d8cc11e25857efcd6cb7f), [`ce7f880`](https://github.com/portabletext/editor/commit/ce7f880cf2e0bb98849dce73cf259175348c9353)]:
  - @portabletext/patches@4.0.1-next.0
  - @portabletext/traversal@1.2.0-next.0
  - @portabletext/html@2.0.5-next.0
  - @portabletext/repair@2.0.0-next.0
  - @portabletext/schema@3.2.0-next.0

## 8.3.0

### Minor Changes

- [#3795](https://github.com/portabletext/editor/pull/3795) [`c894c8f`](https://github.com/portabletext/editor/commit/c894c8f5703bfccd9a44e97792e8cc7c734a4832) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `indexMap` to the editor snapshot and deprecate `blockIndexMap`
  
  `EditorSnapshot.indexMap` maps the serialized path of every keyed node, at any depth, to that node's index among its siblings. `blockIndexMap` holds the same map under a name that suggests it only covers blocks. It is now deprecated, and the editor fills both fields with the same `Map` instance, so code reading `blockIndexMap` keeps working. Switch reads to `indexMap`:
  
  ```ts
  const index = snapshot.indexMap.get('[_key=="b0"].children[_key=="s0"]')
  ```
  
  Code that builds `EditorSnapshot` objects by hand (for example in tests) needs to set `indexMap` as well.

### Patch Changes

- [#3791](https://github.com/portabletext/editor/pull/3791) [`52acd4b`](https://github.com/portabletext/editor/commit/52acd4b6ea3ee184c41408b98678c70e9ffa5d75) Thanks [@christianhg](https://github.com/christianhg)! - fix: scan siblings when `blockIndexMap` has no entry in `getNodes` and insert key checks
  
  Range walks over a snapshot whose `blockIndexMap` has no entry for the nodes being compared no longer treat different siblings as the same position, so they no longer return nodes that lie outside the range. Inserting blocks whose `_key` already exists in the document now gives them fresh keys even when the snapshot's `blockIndexMap` has no entry for that key, instead of keeping the duplicate.

## 8.2.17

### Patch Changes

- Updated dependencies [[`fe227d2`](https://github.com/portabletext/editor/commit/fe227d2fc048822f02543cae1201a05e2fe3a568)]:
  - @portabletext/patches@4.0.0
  - @portabletext/repair@1.0.6

## 8.2.16

### Patch Changes

- [#3754](https://github.com/portabletext/editor/pull/3754) [`becba06`](https://github.com/portabletext/editor/commit/becba065ccbea1602a6de4495398d5a8c9e1d4be) Thanks [@christianhg](https://github.com/christianhg)! - fix: drop a dragged block onto another block object
  
  Since 8.0.0, releasing a dragged block over another block object has done nothing. It now lands next to that block again.
- Updated dependencies [[`6d007ac`](https://github.com/portabletext/editor/commit/6d007acbe2429d462f2f031b4e1b6879fd266f48), [`f5ac5a0`](https://github.com/portabletext/editor/commit/f5ac5a0cc8ad6ce18f54147a90e7be898868aa5e), [`99979cf`](https://github.com/portabletext/editor/commit/99979cf5dc3c124ae210625363849418cce0ad8e), [`0e4c76b`](https://github.com/portabletext/editor/commit/0e4c76bd8fb9065755b6cf2d641134642afd436c), [`10d944b`](https://github.com/portabletext/editor/commit/10d944b9aca118ba71423a4fb990b5cf58513b7a)]:
  - @portabletext/html@2.0.4
  - @portabletext/keyboard-shortcuts@3.0.2
  - @portabletext/patches@3.0.7
  - @portabletext/repair@1.0.5
  - @portabletext/schema@3.1.2

## 8.2.15

### Patch Changes

- [#3714](https://github.com/portabletext/editor/pull/3714) [`ecf31e8`](https://github.com/portabletext/editor/commit/ecf31e8a9914cab9bdf742723800c85fe01fd3fd) Thanks [@christianhg](https://github.com/christianhg)! - fix(editor): point the npm homepage to www.portabletext.org
  
  The package's npm page now links to https://www.portabletext.org.
- Updated dependencies [[`93ec1cc`](https://github.com/portabletext/editor/commit/93ec1cc4c71968611345b3ee3847e2ad30df463c), [`20bea8f`](https://github.com/portabletext/editor/commit/20bea8fc2afe8fe3a00405dc3bada443211034b7), [`20bfea0`](https://github.com/portabletext/editor/commit/20bfea025c45480b2046f7d6ae4ffc7c64945f03), [`93825ce`](https://github.com/portabletext/editor/commit/93825cee0216dd5d85a39ac20a0b9a7d68ef600e), [`4b15514`](https://github.com/portabletext/editor/commit/4b155140891f0b93ce56ae6b4f4eec0274d94dd7)]:
  - @portabletext/html@2.0.3
  - @portabletext/keyboard-shortcuts@3.0.1
  - @portabletext/patches@3.0.6
  - @portabletext/repair@1.0.4
  - @portabletext/schema@3.1.1

## 8.2.14

### Patch Changes

- [#3631](https://github.com/portabletext/editor/pull/3631) [`7163a03`](https://github.com/portabletext/editor/commit/7163a034acb6ff4171f2c2b618ba463a3020c8e0) Thanks [@christianhg](https://github.com/christianhg)! - fix: emit patches for span `_key`s the editor adds when it takes in a value
  
  A block whose spans arrived without a `_key` (through `initialValue` or the first `update value`) got keys in the editor that were never emitted as patches, so patches for text typed into those spans had paths matching nothing in the document. The editor now sends each of those keys as a `set` patch on the span `_key` once it is editable, before any patch that depends on it.
  
  Three changes follow from this:
  
  - An editable editor whose first value comes from `update value` sends the repair at once.
  - A read-only editor sends the repair when it becomes editable.
  - Loading a value logs one `console.warn` per repaired root block, read-only included.

- [#3680](https://github.com/portabletext/editor/pull/3680) [`f9c2ce2`](https://github.com/portabletext/editor/commit/f9c2ce2ac87480ee91e56dbba27aa0368b8dbfbc) Thanks [@christianhg](https://github.com/christianhg)! - fix: name the entry's real index in invalid-value resolutions
  
  Resolutions for non-object blocks and blocks missing a `_key` now target the entry's actual position in the value. Accepting a resolution for an entry after the first removes or repairs that entry without overwriting or deleting the first block.

- [#3653](https://github.com/portabletext/editor/pull/3653) [`c9d9e33`](https://github.com/portabletext/editor/commit/c9d9e338c7febbbaabe55a21b7536c81de16cd7b) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep the `children` field of block objects
  
  A block object with its own `children` field lost it when the editor took the block in. Moving the block, or deleting it and undoing, emitted patches without the field, and inserting or pasting such a block did the same. A container registered with `arrayField: 'children'` rendered empty, and its first edit emitted a patch that replaced its blocks with one empty block. Block objects now keep every field, and these containers render their blocks and follow `value` updates.

- [#3695](https://github.com/portabletext/editor/pull/3695) [`57b3dc7`](https://github.com/portabletext/editor/commit/57b3dc7f28d2c6affe4c9606c2190b34d2c7e633) Thanks [@christianhg](https://github.com/christianhg)! - fix: report `children: null` on a text block as invalid value
  
  A text block with `children: null` no longer crashes validation. The editor emits an `invalid value` event that offers to reset `children` to an empty array. It does not apply the proposed patches.

- [#3695](https://github.com/portabletext/editor/pull/3695) [`f36ee57`](https://github.com/portabletext/editor/commit/f36ee57ef8cd7bfb6a521cedb61e9251ae4828f7) Thanks [@christianhg](https://github.com/christianhg)! - fix: draw a span where a block belongs as a block object
  
  A span where a block belongs no longer crashes the editor. This covers a span inside an editable container and a span a collaborator inserts at the root. The editor draws the span as a block object. Its text is hidden. It emits no correction patches for the span except to rename a duplicate `_key`. Missing and empty `_key` values stay as received. Backspace deletes the selected span with one `unset` patch.

## 8.2.13

### Patch Changes

- [#3606](https://github.com/portabletext/editor/pull/3606) [`f21cacd`](https://github.com/portabletext/editor/commit/f21cacd644160e6748e1872afc295f65c1c73c52) Thanks [@christianhg](https://github.com/christianhg)! - fix: deprecate the `hotkeys`, `onCopy`, `onCut`, and `onPaste` props
  
  The `hotkeys`, `onCopy`, `onCut`, and `onPaste` props on `PortableTextEditable` are deprecated in favor of `keyboard.keydown`, `clipboard.copy`, `clipboard.cut`, and `clipboard.paste` Behaviors, respectively. The props keep working.

- [#3620](https://github.com/portabletext/editor/pull/3620) [`5d069dc`](https://github.com/portabletext/editor/commit/5d069dcf1f918a271e0064e1923d511e9680e75a) Thanks [@christianhg](https://github.com/christianhg)! - fix: deprecate the `onBeforeInput` prop
  
  The `onBeforeInput` prop on `PortableTextEditable` is deprecated in favor of a Behavior on the event to intercept, or a `beforeinput` listener on a parent element. The prop keeps working.

- [#3613](https://github.com/portabletext/editor/pull/3613) [`262ff32`](https://github.com/portabletext/editor/commit/262ff329d1d1311776b444db6f9f160ec4fae8ca) Thanks [@christianhg](https://github.com/christianhg)! - fix: deprecate the `selection` prop
  
  The `selection` prop on `PortableTextEditable` is deprecated in favor of sending a `select` event when the editor emits `ready`. The prop keeps working.

- [#3621](https://github.com/portabletext/editor/pull/3621) [`5502ad2`](https://github.com/portabletext/editor/commit/5502ad2253dfa367477f32010905f4c4272835d0) Thanks [@christianhg](https://github.com/christianhg)! - fix: preserve arrays in deep unsets and expand tuple ranges
  
  A remote unset whose path continues past an array with a property name, such as `marks` followed by `"1:"`, turned the array into an object, and the editor crashed when it rendered the span. The array is now left unchanged. A remote unset whose last segment is an index range, such as `[1, '']`, removes the items it covers the way Content Lake does.
- Updated dependencies [[`ee00bd0`](https://github.com/portabletext/editor/commit/ee00bd04df1b2b00af581a2a48ad029cff505e48)]:
  - @portabletext/patches@3.0.5
  - @portabletext/repair@1.0.3

## 8.2.12

### Patch Changes

- [#3589](https://github.com/portabletext/editor/pull/3589) [`4b5d159`](https://github.com/portabletext/editor/commit/4b5d159b58fdd6172aeb3efc7c3c7eb6e3e364dc) Thanks [@christianhg](https://github.com/christianhg)! - fix: clamp the caret to a span's new length when a children replacement shrinks it

- [#3589](https://github.com/portabletext/editor/pull/3589) [`694a6c8`](https://github.com/portabletext/editor/commit/694a6c813a26446fe67f382a4ccea767ecd5867e) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep a pending caret after its pending edit when the span shrinks
- Updated dependencies [[`3729248`](https://github.com/portabletext/editor/commit/3729248acac220c3a5327ad9b85b6faf69aeda4d)]:
  - @portabletext/patches@3.0.4
  - @portabletext/repair@1.0.2

## 8.2.11

### Patch Changes

- [#3571](https://github.com/portabletext/editor/pull/3571) [`930ade7`](https://github.com/portabletext/editor/commit/930ade729dae0f3ea6c2961ad252f3a8602bdd74) Thanks [@christianhg](https://github.com/christianhg)! - fix: disconnect the editable's `MutationObserver` when its element detaches
  
  Callback refs passed to `PortableTextEditable` now run their returned cleanup when the element detaches, instead of receiving `null`.

- [#3573](https://github.com/portabletext/editor/pull/3573) [`e847a96`](https://github.com/portabletext/editor/commit/e847a9695fa1273dbb54fe9140af90db2e65e66f) Thanks [@christianhg](https://github.com/christianhg)! - fix: drop dead handler forwarding between the editable layers

- [#3572](https://github.com/portabletext/editor/pull/3572) [`f9a21fc`](https://github.com/portabletext/editor/commit/f9a21fcfd7dd6474a69dc0238a83ada8c4947328) Thanks [@christianhg](https://github.com/christianhg)! - fix: drop the dead invalid-value hide from `PortableTextEditable`

- [#3581](https://github.com/portabletext/editor/pull/3581) [`e369537`](https://github.com/portabletext/editor/commit/e3695373c474b0f4e976e8f10a9e2c7661c16067) Thanks [@christianhg](https://github.com/christianhg)! - fix: emit the editor value at flush time as `mutation.value`, so remote changes applied before the flush are included

- [#3578](https://github.com/portabletext/editor/pull/3578) [`29a0a14`](https://github.com/portabletext/editor/commit/29a0a14d58fe13c7c662c58a4299ee1d50e84b28) Thanks [@christianhg](https://github.com/christianhg)! - fix: read arrow key text direction from the focused block inside containers
  
  Arrow keys inside a container now follow the direction of the block holding the caret, instead of the first strong character of the outermost container's text. A selected block object inside a container now moves the same way as one at the root.

- [#3531](https://github.com/portabletext/editor/pull/3531) [`944de88`](https://github.com/portabletext/editor/commit/944de886b75a0f1371a2652306fc8a3093ead746) Thanks [@christianhg](https://github.com/christianhg)! - fix: raise `select` on line moves and on word moves at the document edge
  
  Extending the selection by line (Option+Shift+ArrowUp/ArrowDown), moving an expanded selection by line at the start or end of the document (Option+ArrowUp/ArrowDown), and moving by word at the end or start of the document (Ctrl+ArrowRight/ArrowLeft, Option+ArrowRight/ArrowLeft on Apple) now raise a `select` event when they change the selection, so Behaviors on `select` see these changes and can override or prevent them. Before, these moves bypassed `select`, and a word move could land a selection that a Behavior had just prevented.

- [#3579](https://github.com/portabletext/editor/pull/3579) [`17b82cb`](https://github.com/portabletext/editor/commit/17b82cbeb424c43313d0ddd2732d7e5476d57853) Thanks [@christianhg](https://github.com/christianhg)! - fix: resolve bare type references to the nearest enclosing declaration at any depth
  
  A bare type reference in a container's `of` now resolves to the nearest enclosing declaration of that type, then to the schema's root block object of that name. A recursive container declared inline keeps its fields when it's inserted below its first level:
  
  ```tsx
  import {
    defineContainer,
    defineSchema,
    EditorProvider,
    type Editor,
  } from '@portabletext/editor'
  import {EditorRefPlugin, NodePlugin} from '@portabletext/editor/plugins'
  import {createRef} from 'react'
  import {createRoot} from 'react-dom/client'
  
  const schemaDefinition = defineSchema({
    blockObjects: [
      {
        name: 'section',
        fields: [
          {
            name: 'content',
            type: 'array',
            of: [
              {type: 'block'},
              {
                type: 'object',
                name: 'subsection',
                fields: [
                  {name: 'title', type: 'string'},
                  {
                    name: 'content',
                    type: 'array',
                    of: [{type: 'block'}, {type: 'subsection'}],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  })
  
  const initialValue = [
    {
      _type: 'section',
      _key: 's1',
      content: [
        {
          _type: 'subsection',
          _key: 'ss1',
          content: [
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 'sp1', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
    },
  ]
  
  const editorRef = createRef<Editor>()
  
  createRoot(document.getElementById('root')!).render(
    <EditorProvider initialConfig={{schemaDefinition, initialValue}}>
      <EditorRefPlugin ref={editorRef} />
      <NodePlugin
        nodes={[
          defineContainer({
            type: 'section',
            arrayField: 'content',
            render: ({children}) => <>{children}</>,
          }),
          defineContainer({
            type: 'subsection',
            arrayField: 'content',
            render: ({children}) => <>{children}</>,
          }),
        ]}
      />
    </EditorProvider>,
  )
  
  // Once the editor has mounted:
  const editor = editorRef.current!
  const caret = {
    path: [
      {_key: 's1'},
      'content',
      {_key: 'ss1'},
      'content',
      {_key: 'b1'},
      'children',
      {_key: 'sp1'},
    ],
    offset: 3,
  }
  editor.send({type: 'select', at: {anchor: caret, focus: caret}})
  editor.send({
    type: 'insert.block',
    block: {_type: 'subsection', _key: 'ss2', title: 'Details', content: []},
    placement: 'after',
  })
  // Inserts {_type: 'subsection', _key: 'ss2', title: 'Details', content: [<empty text block>]}
  // Previously inserted: {_type: 'subsection', _key: 'ss2'}
  ```
  
  When the same type name is declared at two depths, a reference resolves to the nearer declaration. `block.set` on a nested block declared this way now keeps the props its declaration lists instead of dropping them all, and an empty child array on such a block gets an empty text block during normalization.

- [#3568](https://github.com/portabletext/editor/pull/3568) [`0d95229`](https://github.com/portabletext/editor/commit/0d95229a5760f5eafa67b0c7fd1a9b2ed9cbe2e9) Thanks [@christianhg](https://github.com/christianhg)! - fix: leave the selection alone on `insert.text` at an explicit position

- [#3574](https://github.com/portabletext/editor/pull/3574) [`7662ed6`](https://github.com/portabletext/editor/commit/7662ed66e939a0435fda3158bb81803fed646b5f) Thanks [@christianhg](https://github.com/christianhg)! - fix: reconcile `update value` blocks by key
  
  Reordering blocks in the value passed to `update value`, for example swapping two blocks, no longer gives a moved block a new `_key`. Previously the next local edit sent a `set` patch renaming that block, and a host that already held the reordered value renamed the wrong block, so the host and the editor diverged. A block that moves now keeps its key and its content, and the sync emits no patches of its own.
  
  The `operation` event for a reorder now shows each moved block removed and inserted at its new index, with no key renames in between. A caret or range with either end inside a moved block now keeps covering the same text in the block's new position instead of jumping to the start of the document. When a block later in the value fails validation, the blocks synced before it no longer include a renamed copy of a moved block. When the editor repairs a new block, for example by giving a child its missing `_key`, it now sends the repair patch for that block wherever it lands, including at the end of the value.

## 8.2.10

### Patch Changes

- [#3527](https://github.com/portabletext/editor/pull/3527) [`a8f8546`](https://github.com/portabletext/editor/commit/a8f854624d7db00dc2561709952701756ce06f22) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep the Android IME's text node when composing into an empty block
  
  On Android, composing with a Japanese IME in an empty block no longer commits the first character on its own. Typing きょう and picking 今日 now gives 今日 instead of き今日, both in an empty editor and on a new line after pressing Enter.

- [#3504](https://github.com/portabletext/editor/pull/3504) [`7585238`](https://github.com/portabletext/editor/commit/7585238cfdff20ce57803facb36c87df6c885e6f) Thanks [@christianhg](https://github.com/christianhg)! - fix: build each parsed span and padded child list once

- [#3504](https://github.com/portabletext/editor/pull/3504) [`c69b53a`](https://github.com/portabletext/editor/commit/c69b53a6936cee69efc81019967ee1261fd902ce) Thanks [@christianhg](https://github.com/christianhg)! - fix: classify Hangul syllables with one range check

- [#3506](https://github.com/portabletext/editor/pull/3506) [`1d600f8`](https://github.com/portabletext/editor/commit/1d600f8334afab00fc4fca9680cf29b85d6a2c31) Thanks [@christianhg](https://github.com/christianhg)! - fix: share one sibling walker across range delete steps

- [#3517](https://github.com/portabletext/editor/pull/3517) [`023e0cb`](https://github.com/portabletext/editor/commit/023e0cb71b565c74ed1d696ce2ea02132a33c035) Thanks [@christianhg](https://github.com/christianhg)! - fix: build the drag ghost through one path for blocks and inline content

- [#3504](https://github.com/portabletext/editor/pull/3504) [`4d3a848`](https://github.com/portabletext/editor/commit/4d3a8484860edf49b90d8a00b915249f4b73ce12) Thanks [@christianhg](https://github.com/christianhg)! - fix: drop dead `doneSyncing` checks and merge the child insert paths in value sync

- [#3504](https://github.com/portabletext/editor/pull/3504) [`12bad2d`](https://github.com/portabletext/editor/commit/12bad2d9becbdf5ae93cde2dd8555bfcbeecca42) Thanks [@christianhg](https://github.com/christianhg)! - fix: drop `MutationObserver` options that repeat the DOM defaults

- [#3498](https://github.com/portabletext/editor/pull/3498) [`849e589`](https://github.com/portabletext/editor/commit/849e5893ddf4f01b83f2f3e3137bfb4884a84915) Thanks [@christianhg](https://github.com/christianhg)! - fix: drop internal code no caller reaches

- [#3513](https://github.com/portabletext/editor/pull/3513) [`0b342eb`](https://github.com/portabletext/editor/commit/0b342eb908503d23c818df4ffc8ac720b337f0ff) Thanks [@christianhg](https://github.com/christianhg)! - fix: delete to the line or paragraph edge on line delete input
  
  Deleting to the start or end of a paragraph (the `deleteHardLineBackward` and `deleteHardLineForward` input types) now deletes from the caret to the paragraph edge instead of removing the whole block, and merges with the neighbouring block when the caret is already at that edge. Deleting forward to the end of a line (`deleteSoftLineForward`) now deletes to the end of the visual line instead of a single character. Deleting the entire line (`deleteEntireSoftLine`) on a line with content now deletes only that visual line, and never deletes an explicit `\n` before or after it. Deleting to the start or end of a paragraph from inside it now raises a `delete` event with a range instead of `delete.backward` or `delete.forward`. Deleting an entire line that has content does the same. Behaviors that intercept those keys should listen for `delete`. Deleting an empty line still raises `delete.backward` and `delete.forward`, as before, which can join it with the lines around it. A forward line delete can stop before an inline object at the end of the line and leave it behind, when the object is taller than the text, and in Safari when the line wraps.

- [#3504](https://github.com/portabletext/editor/pull/3504) [`08d8506`](https://github.com/portabletext/editor/commit/08d8506da4220d250ab0bca46c8172c2db5e463b) Thanks [@christianhg](https://github.com/christianhg)! - fix: pass the editor context to schema guards in `insert.block`

- [#3504](https://github.com/portabletext/editor/pull/3504) [`283f9a1`](https://github.com/portabletext/editor/commit/283f9a107d12d1c730d1c8d8bc1da3bc7b8dc9f6) Thanks [@christianhg](https://github.com/christianhg)! - fix: pass the structural context to every normalization rule

- [#3522](https://github.com/portabletext/editor/pull/3522) [`d4636fc`](https://github.com/portabletext/editor/commit/d4636fc2304036a8d6bbf7a046caa0716de68006) Thanks [@christianhg](https://github.com/christianhg)! - fix: show keyed paths in `insert` and `unset` operation errors

- [#3508](https://github.com/portabletext/editor/pull/3508) [`b04fd7f`](https://github.com/portabletext/editor/commit/b04fd7fefc474dc97b6d12b1d32ca200dcd51439) Thanks [@christianhg](https://github.com/christianhg)! - fix: drag the whole block when it contains `data-pt-drag-ghost-element`
  
  A block with an element marked `data-pt-drag-ghost-element` used to replace the drag image with that element, but the image was placed far away from the pointer and never showed. The attribute is no longer read, so these blocks get the same drag image as any other block.

- [#3514](https://github.com/portabletext/editor/pull/3514) [`eaa7571`](https://github.com/portabletext/editor/commit/eaa757136cddcd2d0b735cb93d28eaab8bdddcda) Thanks [@christianhg](https://github.com/christianhg)! - fix: raise `delete` without a direction when cut, drag or composition replaces a selection

- [#3504](https://github.com/portabletext/editor/pull/3504) [`0dae947`](https://github.com/portabletext/editor/commit/0dae947b435d82adcbb5f26839e7f15c3a3ca99c) Thanks [@christianhg](https://github.com/christianhg)! - fix: share the sequential `insert.block` loop between `insert.blocks` placements

- [#3504](https://github.com/portabletext/editor/pull/3504) [`5a59670`](https://github.com/portabletext/editor/commit/5a596701e488e53c82be209d7c87d468c1e7925c) Thanks [@christianhg](https://github.com/christianhg)! - fix: pass `editor.on` listeners to the relay without a type switch

- [#3510](https://github.com/portabletext/editor/pull/3510) [`3e87ae4`](https://github.com/portabletext/editor/commit/3e87ae498ce1795a7ed4481c11c5b6b2b49d453b) Thanks [@christianhg](https://github.com/christianhg)! - fix: reinsert the rest of a backspaced Indic cluster where it was removed
  
  Backspacing at the start of a span that follows an Indic conjunct cluster in the previous span no longer moves the rest of the cluster into the caret's span. With bold "fक्त" followed by plain "b" and the caret before "b", Backspace now leaves bold "fक्" and plain "b". Previously the editor produced bold "f" and plain "क्b", so the remaining characters lost their formatting.

## 8.2.9

### Patch Changes

- [#3471](https://github.com/portabletext/editor/pull/3471) [`4a8c44c`](https://github.com/portabletext/editor/commit/4a8c44ca0366b5b98677c6d9539b82be3ecc5510) Thanks [@christianhg](https://github.com/christianhg)! - fix: classify Hangul syllables with a range check instead of lookup regexes
  
  The editor's grapheme segmentation now tells Hangul LV and LVT syllables apart with the Unicode composition formula instead of two lookup tables listing all 11,172 syllables. Cursor movement and deletion over Korean text behave exactly as before, and the main `@portabletext/editor` entry ships 3,468 fewer bytes of gzipped JavaScript.

## 8.2.8

### Patch Changes

- Updated dependencies [[`91e6bcb`](https://github.com/portabletext/editor/commit/91e6bcbe8871bd2af96de15ca6b279895dbdf2ea), [`59d4ee0`](https://github.com/portabletext/editor/commit/59d4ee0cf130ca791a3d4f7474d175b53c7a40a6)]:
  - @portabletext/patches@3.0.3
  - @portabletext/repair@1.0.1

## 8.2.7

### Patch Changes

- [#3402](https://github.com/portabletext/editor/pull/3402) [`cc47d6b`](https://github.com/portabletext/editor/commit/cc47d6ba2977740a7c1aa8270fe6638a9a0014f9) Thanks [@christianhg](https://github.com/christianhg)! - fix: don't warn when copying only block objects leaves `text/html` empty
  
  Copying, cutting or dragging a selection that holds only block objects (an image, a table) no longer logs `Serialization of text/html failed with reason "Serialized HTML is empty"` to the console. Block objects have no HTML form, so an empty `text/html` entry is expected, and the clipboard still carries the selection as Portable Text, JSON and plain text. Other serialization failures still warn.

- [#3395](https://github.com/portabletext/editor/pull/3395) [`401334d`](https://github.com/portabletext/editor/commit/401334d2f204c06dec282af677ce7326d7c25548) Thanks [@christianhg](https://github.com/christianhg)! - fix: use `@portabletext/repair`

## 8.2.6

### Patch Changes

- [#3260](https://github.com/portabletext/editor/pull/3260) [`dabaea4`](https://github.com/portabletext/editor/commit/dabaea4a182054032a83324799a1d480cd2b7c9e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react to ^19.3.1

- [#3397](https://github.com/portabletext/editor/pull/3397) [`365f336`](https://github.com/portabletext/editor/commit/365f33697ddcd222acf428e45194e43c9dbeb986) Thanks [@christianhg](https://github.com/christianhg)! - fix: use `isTextBlockNode` and `isSpanNode` from `@portabletext/schema`
- Updated dependencies [[`a2c9bb2`](https://github.com/portabletext/editor/commit/a2c9bb2d59f87d50387526314e9578c030d5a5ee), [`329cd2e`](https://github.com/portabletext/editor/commit/329cd2e27dc27f81ff4577e9d02c95471a56c846)]:
  - @portabletext/patches@3.0.2
  - @portabletext/schema@3.1.0
  - @portabletext/html@2.0.2

## 8.2.5

### Patch Changes

- [#3388](https://github.com/portabletext/editor/pull/3388) [`65f476d`](https://github.com/portabletext/editor/commit/65f476de44a83589133b6791569183cb7d19e3f8) Thanks [@christianhg](https://github.com/christianhg)! - fix: look up a block object's schema type in the sub-schema at its path
  
  A block object that the schema declares only inside a container's array field, and not at the top level, no longer logs `Unable to find Block Object "<type>" in Schema` when it renders.

- [#3377](https://github.com/portabletext/editor/pull/3377) [`393967f`](https://github.com/portabletext/editor/commit/393967f597bd210d11445ab860efda0946f9cbff) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove the container when `delete.block` targets a container
  
  Sending `delete.block` with the path of a container now removes the container and everything in it. Previously it removed the blocks inside the container and left the empty container in the document:
  
  ```ts
  editor.send({type: 'delete.block', at: [{_key: 'code1'}]})
  // Previously left {_type: 'code-block', _key: 'code1', lines: []}
  ```

- [#3369](https://github.com/portabletext/editor/pull/3369) [`9ff953a`](https://github.com/portabletext/editor/commit/9ff953a877296722044ce84568b2e1a3d66563da) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep the selection where it was when `move.block` moves a block within its parent
  
  Sending `move.block` for a block that holds the selection now keeps the selection exactly where it was inside the moved block when the block moves among its siblings. Previously the caret ended at the start of the moved block.

- [#3383](https://github.com/portabletext/editor/pull/3383) [`3715a78`](https://github.com/portabletext/editor/commit/3715a78d2dfb0a043648e4488bef04ed8af6a3cd) Thanks [@christianhg](https://github.com/christianhg)! - fix: re-key every repeat of a duplicate sibling `_key` that arrives in patches
  
  When patches sent to the editor repeat a `_key` among blocks, or among the spans and inline objects of one block, every repeat after the first now gets a new key. This is how remote changes reach the editor. Previously only the second copy was re-keyed, so a third copy kept the duplicate key and React warned about two children with the same key:
  
  ```ts
  editor.send({
    type: 'patches',
    patches: [
      {
        type: 'set',
        path: [],
        value: [
          {_type: 'block', _key: 'b1', children: [{_type: 'span', _key: 's1', text: 'one'}]},
          {_type: 'block', _key: 'b1', children: [{_type: 'span', _key: 's2', text: 'two'}]},
          {_type: 'block', _key: 'b1', children: [{_type: 'span', _key: 's3', text: 'three'}]},
        ],
      },
    ],
    snapshot: undefined,
  })
  // Previously the block keys ended as 'b1', <new key>, 'b1'
  ```
  
  Values passed as `initialValue` or through `update value`, and the children of containers, were already re-keyed in full.

- [#3386](https://github.com/portabletext/editor/pull/3386) [`869dbea`](https://github.com/portabletext/editor/commit/869dbeac7a4503da793fa586edcc94b775146789) Thanks [@christianhg](https://github.com/christianhg)! - fix: run every structural repair before tidying
  
  When a local edit leaves a node that needs both a structural repair (a missing `_key`, `_type`, `children` or span `text`, or an inline object without a span on either side) and tidying (merging adjacent spans, dropping empty spans, default `style` or `markDefs`), the editor now emits the repair patches first. Previously the two were interleaved. The patches themselves and the resulting value are unchanged, so only code that asserts on the exact order of emitted patches sees a difference. Patches from remote edits are unaffected.

- [#3392](https://github.com/portabletext/editor/pull/3392) [`4403833`](https://github.com/portabletext/editor/commit/44038333ec49217c70f9d847f5697f52d658d6c7) Thanks [@christianhg](https://github.com/christianhg)! - fix: restore the replaced value when undoing a structural correction
  
  Undoing a local edit that the editor had to correct now puts back exactly what was there before the correction. A span whose `text` wasn't a string, or a node whose `_key` was an empty string, previously had that property removed on undo. The editor then corrects the restored value again, as before, so the content you see is unchanged and only the patches emitted on undo differ.

- [#3369](https://github.com/portabletext/editor/pull/3369) [`f0afabc`](https://github.com/portabletext/editor/commit/f0afabc1e15d2e089b6ae4ee55b84eb6a61eebf1) Thanks [@christianhg](https://github.com/christianhg)! - fix: move the selection out of a node removed by an index path
  
  An `unset` patch that addresses a node by index, such as `[{_key: 'b1'}, 'children', 1]`, now moves the selection out of the removed node the same way a keyed path does. Previously the selection kept pointing at the removed node, so the next keystroke was lost.

- [#3369](https://github.com/portabletext/editor/pull/3369) [`bf6292a`](https://github.com/portabletext/editor/commit/bf6292af7bc61d2042558475ce10776e5b3088f6) Thanks [@christianhg](https://github.com/christianhg)! - fix: move the selection out of a removed node to the nearest remaining span
  
  When a block or other node that holds the selection is removed, for example by a remote patch that deletes the block with the caret or by `delete.block`, the selection now moves to the start of the next block, or to the end of the previous block when nothing follows. Previously it could stay on the removed block, pointing at content that no longer exists. Inside a container such as a table cell, the selection stays in the same container when it can.

## 8.2.4

### Patch Changes

- [#3366](https://github.com/portabletext/editor/pull/3366) [`5225c37`](https://github.com/portabletext/editor/commit/5225c371cc428b6ec0839c4c451d44871b5b8645) Thanks [@christianhg](https://github.com/christianhg)! - fix: skip `collapseToEnd` during composition when the DOM selection has no ranges
  
  The editor no longer crashes when the browser selection is cleared in the middle of an IME composition, for example when focus briefly moves away or a browser extension clears the selection while a Japanese, Chinese, or Korean input method is composing. The editor's next render previously threw `InvalidStateError: Failed to execute 'collapseToEnd' on 'Selection': there is no selection.` and unmounted the editor. It now skips moving the DOM selection when there is none to move.

- [#3352](https://github.com/portabletext/editor/pull/3352) [`978a442`](https://github.com/portabletext/editor/commit/978a44220cdae1bbfb8cb1a4ffe239fa417cd013) Thanks [@christianhg](https://github.com/christianhg)! - fix: address nodes by `_key` in emitted patch paths
  
  Operations raised with numeric path segments now emit patches that address blocks and children by `_key` instead of by array index. For example, removing an inline object by index:
  
  ```ts
  editor.send({type: 'unset', at: [0, 'children', 1]})
  ```
  
  This previously emitted `{type: 'unset', path: [0, 'children', 1]}` and now emits:
  
  ```ts
  {type: 'unset', path: [{_key: 'b1'}, 'children', {_key: 'io1'}]}
  ```
  
  Keyed paths keep pointing at the intended node when concurrent edits shift array positions. This applies to `set`, `unset`, `insert`, `insert.text` and `remove.text`. An index is kept when the array element has no unique, non-empty `_key` or when the array holds non-object items, such as a span's `marks`.
- Updated dependencies [[`e81e09e`](https://github.com/portabletext/editor/commit/e81e09e5885039fd3891ae0b091d9ae0d487f293)]:
  - @portabletext/schema@3.0.1
  - @portabletext/html@2.0.1

## 8.2.3

### Patch Changes

- [#3336](https://github.com/portabletext/editor/pull/3336) [`963c242`](https://github.com/portabletext/editor/commit/963c242b963bfce64606b9f8618d5e960055001f) Thanks [@christianhg](https://github.com/christianhg)! - fix: never apply a text operation with empty text
  
  The editor no longer applies `insert.text` or `remove.text` operations with empty text, so `operation` listeners no longer receive operations that change nothing. This also fixes a case where one undo reverted two edits.
  
  One additional change: a `remove.text` event with empty text no longer normalizes the block it targets.

- [#3340](https://github.com/portabletext/editor/pull/3340) [`4d2dfff`](https://github.com/portabletext/editor/commit/4d2dffffb6ebaddbde026a1de44dede6dff98d24) Thanks [@christianhg](https://github.com/christianhg)! - fix: select the split result only after a split's operations are applied
  
  Undo and redo now restore the right selection after an edit that splits a span, like making part of a span bold. Undo returns to the selection from before the edit, and redo to the selection after it. Removing a decorator from part of a selection made left to right also no longer marks the selection as backward.

- [#3329](https://github.com/portabletext/editor/pull/3329) [`0da58e0`](https://github.com/portabletext/editor/commit/0da58e01b6e3545e1f88a203e4735070fa03fa49) Thanks [@christianhg](https://github.com/christianhg)! - fix: emit `unset([])` when an edit removes the last block
  
  Edits that leave the editor without content now end with `unset([])`, so a host applying the emitted patches holds no value, the same as when the user deletes the text of the last block.
  
  This matters because the editor decides what to send on the next keystroke from what it believes the host holds. After these edits, the editor believed the host held nothing, while the host still held an empty array or an empty block. In the worst case the next keystroke sent a block the host already had, and the host ended up with two blocks with the same `_key`, which Studio shows as a "Non-unique keys" error in place of the input. Ending these edits with `unset([])` keeps the host and the editor in agreement.
  
  Deleting a lone block object. Say the editor holds a single image and the user deletes it. The editor removed the image and showed its placeholder, but never told the host that the field was now empty, so the host held an empty array. The document kept that empty array, and queries that check whether the field is set, like GROQ's `defined()`, still found a value where the user had deleted everything. Now the deletion ends with `unset([])` and the host holds no value:
  
  ```ts
  editor.send({type: 'delete.block', at: [{_key: 'image'}]})
  
  // Emitted patches
  unset([{_key: 'image'}])
  unset([]) // new
  ```
  
  Deleting the placeholder with `delete.block`. Say the editor has no value, so it shows its placeholder, and a behavior deletes that placeholder. The editor first sent the placeholder to the host so it could delete it there, which left the host holding an empty array, with the same effect on queries. Now the deletion ends with `unset([])` and the host holds no value:
  
  ```ts
  editor.send({type: 'delete.block', at: [{_key: 'placeholder'}]})
  
  // Emitted patches
  setIfMissing([], [])
  insert([placeholder], 'before', [0])
  unset([{_key: 'placeholder'}])
  unset([]) // new
  ```
  
  Clearing the only block with `block.unset`. Say the editor holds one heading, and a behavior unsets its `children` and `style`. The editor repairs the block right away with an empty span and the default style, and sends the patches for all of it, so the host now holds an empty paragraph. That paragraph looks exactly like the placeholder the editor shows when there is no value, and the editor took it for one. When the user then typed, the editor sent the paragraph again as if the host had nothing, and the host ended up with two blocks with the same `_key`. Now the repair ends with `unset([])`. The host holds no value, which matches what the editor shows, and the first keystroke creates the block once:
  
  ```ts
  editor.send({
    type: 'block.unset',
    at: [{_key: 'block'}],
    props: ['children', 'style'],
  })
  
  // Emitted patches
  unset([{_key: 'block'}, 'children'])
  unset([{_key: 'block'}, 'style'])
  set('normal', [{_key: 'block'}, 'style'])
  set([], [{_key: 'block'}, 'children'])
  setIfMissing([], [{_key: 'block'}, 'children'])
  insert([span], 'before', [{_key: 'block'}, 'children', 0])
  unset([]) // new
  ```
  
  If the repaired block isn't an empty paragraph, for example because only the text was removed and it's still a heading, it stays stored and typing edits it as usual.
  
  Pasting over a selection of only block objects. Say the editor holds two images, the user selects both and pastes text. The editor removes both images before inserting the pasted text, so for a moment it has no content. Nothing went wrong here before, and the host still ends up with the pasted text. The patches change because the editor now clears the field whenever it runs out of content, and rebuilds it for the pasted text:
  
  ```ts
  const dataTransfer = new DataTransfer()
  dataTransfer.setData('text/plain', 'foo')
  
  editor.send({
    type: 'clipboard.paste',
    originEvent: {dataTransfer},
    position: {selection: bothImagesSelection},
  })
  
  // Emitted patches
  unset([{_key: 'imageB'}])
  unset([{_key: 'imageA'}])
  unset([]) // new
  setIfMissing([], [])
  // ...the inserts of the pasted text
  ```

## 8.2.2

### Patch Changes

- [#3328](https://github.com/portabletext/editor/pull/3328) [`34fc8c7`](https://github.com/portabletext/editor/commit/34fc8c7a438cffa9b59877f5d215a6046c138ee8) Thanks [@bjoerge](https://github.com/bjoerge)! - fix: record a pristine block inserted into an empty field as persisted, so the next edit does not insert it again
  
  Undoing the deletion of the only block, then typing, no longer emits a second `insert` of the restored block. Before, the editor took the restored block for its local placeholder and inserted it again on the next edit, so a host applying the emitted patches ended up with two blocks sharing the same `_key`.

- [#3318](https://github.com/portabletext/editor/pull/3318) [`2657861`](https://github.com/portabletext/editor/commit/265786175ba5e62300508cdd2e5c3611a5f72f2c) Thanks [@christianhg](https://github.com/christianhg)! - fix: walk nested container registrations in `getUnionSchema`
  
  `getUnionSchema` now includes the members declared by containers registered in another container's `of`, at any depth, such as the cells of a table registered with `defineTable`. Decorators, annotations, lists, styles, inline objects, and block objects that only a table cell declares now show up in `useToolbarSchema` from `@portabletext/toolbar`, and the built-in decorator shortcuts (for example `code`) now toggle those decorators inside the cell.
  
  ```ts
  // The root allows `strong`, table cells allow `strong` and `code`
  defineSchema({
    decorators: [{name: 'strong'}],
    blockObjects: [
      {
        name: 'table',
        // rows > cells > content:
        //   [{type: 'block', decorators: [{name: 'strong'}, {name: 'code'}]}]
      },
    ],
  })
  
  // With `table.Plugin` mounted
  getUnionSchema(snapshot.context.schema, snapshot.context.containers)
    .decorators.map((decorator) => decorator.name)
  // Before: ['strong']
  // After: ['strong', 'code']
  ```

## 8.2.1

### Patch Changes

- [#3314](https://github.com/portabletext/editor/pull/3314) [`75a44a1`](https://github.com/portabletext/editor/commit/75a44a18a4eb44793c406abeee70ef6dbc1df0b6) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep a decoration's live position when a resupplied range differs only in extra selection keys
  
  `registerDecorations`' `update()` no longer treats a range differing only in extra keys (like `backward` on a captured selection) as a re-anchor, so the decoration keeps its live, edit-adjusted position.

## 8.2.0

### Minor Changes

- [#3301](https://github.com/portabletext/editor/pull/3301) [`8abd6b4`](https://github.com/portabletext/editor/commit/8abd6b4a378563166eeaeffc57d079967ec3fbbd) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `editor.registerDecorations`, a registration channel for decoration layers
  
  `editor.registerDecorations({decorations, onMapped?})` registers a set of decorations independent of any `PortableTextEditable`'s `rangeDecorations` prop, and returns a `DecorationRegistration`: `update(decorations)`, `unregister()`, and `getDecorations()`, a fresh `Array<{id, range}>` of the live, edit-adjusted positions at call time (empty before the editor's `ready` event). Registered decorations keep transforming and delivering `onMapped` mappings while the editor is read-only, so a read-only viewer wired to a live document (remote edits still applying) sees them track correctly. The `rangeDecorations` prop keeps its existing read-only behavior.
  
  Each decoration is `{id, type: 'range', range, render}`: `id` is the identity `update()` reconciles by (duplicates throw, and a throwing `update()` leaves the registration unchanged), `type` discriminates the decoration's anchor shape (only `'range'` exists today), `range` is a non-nullable editor selection, and `render` is a plain-called factory receiving `{children, isFirst, isLast}` (`isFirst`/`isLast` mark the fragments carrying the decoration's start/end point, both `true` when collapsed). The same `id` registered through two different `registerDecorations` calls addresses two independent decorations: unregistering one leaves the other's alone.
  
  Decorations from every source render in this order:
  
  - Each `PortableTextEditable`'s own `rangeDecorations` prop, outermost
  - Then each `registerDecorations` call, in the order it was made
  - Within one source, array order nests first-outermost
  
  `onMapped` receives one `DecorationMapping` per engine operation that moved, touched, or destroyed one of the registration's decorations, one entry per affected decoration: `{id, previousRange, newRange, contentTouched, origin}`. `newRange` is `null` when the operation destroyed the decoration (deleting exactly the decorated text counts: an expanded decoration collapsed to zero length by an edit is destroyed, while a decoration that is collapsed by configuration, like a presence caret, never dies from staying collapsed), and carries over the same object reference as `previousRange` when the operation didn't move it. `contentTouched` reflects whether the operation actually changed content inside the decoration's range, including for a destroying operation. `onMapped` fires synchronously, mid-apply (do not dispatch editor events from it), is fixed at registration, and never fires before the editor's `ready` event or from `update()`'s own reconciliation. Undo does not revive a decoration once it has died: reviving it takes a fresh `update()` with a different range, or dropping and re-adding its `id`.
  
  ```ts
  const registration = editor.registerDecorations({
    decorations: [defineDecoration({id: 'match-1', type: 'range', range, render: MatchHighlight})],
    onMapped: (mappings) => {
      // {id: 'match-1', previousRange, newRange, contentTouched, origin}
    },
  })
  
  registration.update([{id: 'match-1', type: 'range', range: nextRange, render: MatchHighlight}])
  registration.getDecorations() // [{id: 'match-1', range: nextRange}]
  registration.unregister()
  ```
  
  `Decoration`, `DecorationRenderProps`, `DecorationMapping`, `DecorationPosition`, and `DecorationRegistration` are the new exported types, and `defineDecoration` is an identity helper in the `defineSchema` tradition: it gives a `Decoration` literal contextual typing and autocomplete without a type annotation, and accepts every member of the union. It is unrelated to `defineDecorator`, which defines a schema mark like `strong`.
  
  One additional change: two `PortableTextEditable`s under one `EditorProvider` previously fed one shared source, so the second editable's prop replaced the first's outright. Each editable's prop is now its own composed source: both coexist, and unmounting an editable removes only its own contribution.

## 8.1.8

### Patch Changes

- [#3303](https://github.com/portabletext/editor/pull/3303) [`47adf66`](https://github.com/portabletext/editor/commit/47adf660f2d92b03c4f31af247e64bacaa6beb99) Thanks [@christianhg](https://github.com/christianhg)! - fix(deps): replace `debug` with `obug`
  
  Both packages now pull in `obug`, an actively maintained ESM/TypeScript fork of `debug`, instead of `debug` itself. Debug output is unchanged: the same namespaces (`pte:*`, `pte:plugin-sdk-value:*`) are still enabled the same way, via the `DEBUG` environment variable in Node.js or `localStorage.debug` in browsers. `@types/debug` is no longer installed alongside it, since `obug` ships its own types.

## 8.1.7

### Patch Changes

- [#3297](https://github.com/portabletext/editor/pull/3297) [`221a2e5`](https://github.com/portabletext/editor/commit/221a2e56cd34fb71c84ba0fdbe5f9912c28b7841) Thanks [@christianhg](https://github.com/christianhg)! - fix: declare `@sanity/diff-match-patch` as a runtime dependency instead of inlining it
  
  The package now declares `@sanity/diff-match-patch` as a regular dependency instead of bundling a private copy into its build output. `@portabletext/patches`, which the editor already depends on, installs the same package, so this removes a second, potentially different, copy of the library that used to ship inside the editor's own bundle.

## 8.1.6

### Patch Changes

- [#3290](https://github.com/portabletext/editor/pull/3290) [`0f95709`](https://github.com/portabletext/editor/commit/0f95709d8038a4fc6768758ae11fae6e246c0be0) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @sanity/diff-match-patch to ^3.2.1

- Updated dependencies [[`0f95709`](https://github.com/portabletext/editor/commit/0f95709d8038a4fc6768758ae11fae6e246c0be0)]:
  - @portabletext/patches@3.0.1

## 8.1.5

### Patch Changes

- [#3271](https://github.com/portabletext/editor/pull/3271) [`c53b2db`](https://github.com/portabletext/editor/commit/c53b2dbcbd208367721290652a21c6e04062933b) Thanks [@christianhg](https://github.com/christianhg)! - fix: restore `data-slate-editor` on the editable element so Grammarly recognizes it

  Accepting a Grammarly correction persists again. Grammarly fingerprints editors by DOM attributes: with `data-slate-editor` present it applies corrections through synthetic `beforeinput` events, which the editor handles. Since v8.0.0 removed the Slate-era `data-slate-*` aliases, Grammarly fell back to a DOM-mutation channel the editor cannot observe, so corrections looked applied but never reached the document and reverted.

  The attribute is a temporary workaround, not public API: it will be removed again, without warning, once the editor handles that fallback channel without it. Do not style or query against it.

## 8.1.4

### Patch Changes

- [#3257](https://github.com/portabletext/editor/pull/3257) [`df4b4ac`](https://github.com/portabletext/editor/commit/df4b4aca74bda080f21a7b0272d1cb024d24a495) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove the local placeholder on a remote root `insert` after a self-emitted `unset`

  After clearing the field under a value-mirroring host, a collaborator's block arriving through `patches` no longer leaves an extra empty block in the editor; the editor shows only the collaborator's content. One additional change: an empty block that a host genuinely persisted in the window after the editor's own `unset` is now removed from the editor when a remote root `insert` arrives, until the next value sync restores it; distinguishing it from the editor's own placeholder takes provenance metadata, which is follow-up work.

- [#3253](https://github.com/portabletext/editor/pull/3253) [`a4bea35`](https://github.com/portabletext/editor/commit/a4bea35a8f0c668b83502c0fd0da0cf9f8e2693e) Thanks [@christianhg](https://github.com/christianhg)! - fix: re-materialize the field before patches emitted while it is unset

  A behavior replacing the whole value in one action set (a root `unset` followed by an `insert`) previously emitted a patch stream that patch-applying stores could not apply: an `insert` into a field the preceding `unset` had removed. Consumers saw `Cannot apply deep operations on primitive values`.

  One narrow behavioral fix rides along: clearing the editor through a behavior-raised root `unset` now re-materializes the field on the next edit under a value-mirroring host, the same way clearing it with the keyboard already did.

## 8.1.3

### Patch Changes

- [#3236](https://github.com/portabletext/editor/pull/3236) [`adb3e46`](https://github.com/portabletext/editor/commit/adb3e464f6def0e56ac2e65c7df9349d7030c025) Thanks [@christianhg](https://github.com/christianhg)! - fix: emit reliable patches after clearing the editor

  Deleting all content makes the editor emit an `unset` patch that removes the entire value. Typing again then emitted patches that assumed the value still existed. Applying those patches dropped the typed text, or threw `Cannot apply deep operations on primitive values`.

  The editor now first emits patches that create the value again: `setIfMissing`, an `insert` of the block, then the text changes. Deleting all content again emits `unset` again.

- [#3245](https://github.com/portabletext/editor/pull/3245) [`85fc2d7`](https://github.com/portabletext/editor/commit/85fc2d798e205abafff3ef511b3e2cc40090ee78) Thanks [@christianhg](https://github.com/christianhg)! - fix: match the inserted list block by identity when inheriting list properties

  Inserting keyless blocks into a list via an `insert.blocks` event now inherits the surrounding list's `level` and `listItem` as intended. Previously the inserted list block kept whatever `level` and `listItem` it arrived with, and with more than one keyless block in the event the insertion could abort entirely after hitting the event-chain depth limit.

- [#3235](https://github.com/portabletext/editor/pull/3235) [`53f24a9`](https://github.com/portabletext/editor/commit/53f24a9256dfa6a48adde302e67213afe03b5cfb) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep numeric path segments for keyless nodes in resolved paths

  Paths returned by `getNode`, `getChildren`, and `getAncestors` now carry the numeric sibling index for a node without a usable `_key`, instead of a fabricated `{_key: undefined}` segment that cannot distinguish keyless siblings. Repairs and edits addressing keyless nodes now always target the right node, including keyless children nested under keyless parents, and the patches they emit address the same numeric position.

- [#3232](https://github.com/portabletext/editor/pull/3232) [`73dd0e3`](https://github.com/portabletext/editor/commit/73dd0e3f5b97b06ea95aa77be914e908d8504a75) Thanks [@christianhg](https://github.com/christianhg)! - fix: mint keys for empty-string and non-string `_key` values, not just `undefined`

  A child carrying `_key: ''` or a non-string `_key` now gets a fresh key minted by normalization, the same repair a child with no `_key` at all already received. Previously such keys were kept as-is, leaving nodes the editor could not reliably address. When several keyless siblings arrive at once, each now receives its own distinct key instead of the first sibling absorbing every mint.

- [#3245](https://github.com/portabletext/editor/pull/3245) [`81a6f77`](https://github.com/portabletext/editor/commit/81a6f77e87862c5e5c6500d7a93b783111be7af4) Thanks [@christianhg](https://github.com/christianhg)! - fix: pass blocks returned from `onPaste` unparsed to the `insert.blocks` event

  Blocks returned from a custom `onPaste` (the `insert` result) now reach the `insert.blocks` behavior event exactly as returned: keys are no longer generated, unused `markDefs` no longer stripped, and unknown block types no longer dropped before behaviors see them. The blocks are still validated against the schema when inserted, so nothing invalid reaches the document.

  One narrow behavioral delta rides along: when the returned array puts an unknown-type block before a text block, the text block now inserts as its own block instead of merging into the block at the cursor, matching what a direct `insert.blocks` event already did.

- [#3232](https://github.com/portabletext/editor/pull/3232) [`f80ab9f`](https://github.com/portabletext/editor/commit/f80ab9fe59c817b8b54e2d54478056e52c24cdfd) Thanks [@christianhg](https://github.com/christianhg)! - fix: schedule keyless children from a wholesale set for key-mint normalization

  Blocks or children that arrive without a `_key` through a whole-array `set` patch are now repaired: normalization mints a key for every keyless child and emits the corresponding `set` patches. Previously such children were skipped when collecting normalization work, so they stayed keyless in the editor and any edit addressing them could not target the document.

## 8.1.2

### Patch Changes

- [#3216](https://github.com/portabletext/editor/pull/3216) [`bfda552`](https://github.com/portabletext/editor/commit/bfda552c3519ce492a2fe4f416d4226295581900) Thanks [@christianhg](https://github.com/christianhg)! - fix: guard `drag` and `dragleave` handlers without resolving an event position

  The editor no longer runs a caret hit-test and block rect reads for every `drag` and `dragleave` event during a drag. Both events forward to behaviors without a position, so the resolution was pure per-pointer-move cost; the handlers now only check that the event target belongs to the editor. In rare cases where position resolution would have failed (for example while the editor is tearing down mid-drag), the `drag.drag` and `drag.dragleave` behavior events now still fire.

## 8.1.1

### Patch Changes

- [#3195](https://github.com/portabletext/editor/pull/3195) [`bb2f507`](https://github.com/portabletext/editor/commit/bb2f50745a11c8652cd286412e3c2af75ba31c48) Thanks [@christianhg](https://github.com/christianhg)! - fix: dedupe identical same-key markDefs on every block merge

  Splitting a block through the middle of an annotation and merging it back together rejoins the annotation into a single definition, instead of leaving two identical definitions under different keys. Backspace and forward delete at a block boundary get the same treatment: an annotation definition arriving in a block that already holds an identical one under the same `_key` keeps its key instead of being renamed, so anything tracking the annotation keeps following it.

- [#3195](https://github.com/portabletext/editor/pull/3195) [`9afa4fc`](https://github.com/portabletext/editor/commit/9afa4fcc14c32e5842009c79b32037aa93915229) Thanks [@christianhg](https://github.com/christianhg)! - fix: treat identical same-key markDefs as non-conflicts when inserting text block fragments

  Inserting a text block into another (pasting into a block, for example) no longer renames an annotation definition when the destination already carries an identical one under the same `_key`. The definition keeps its key, so anything tracking the annotation (comments, decorations) keeps following it.

## 8.1.0

### Minor Changes

- [#3197](https://github.com/portabletext/editor/pull/3197) [`f8f0c86`](https://github.com/portabletext/editor/commit/f8f0c86ea277234e4d9fcd5871d8b521632f597c) Thanks [@christianhg](https://github.com/christianhg)! - feat: report the origin on the `operation` event

  Every `operation` event now carries an `origin` telling you where the change that produced it came from:

  ```ts
  editor.on('operation', (event) => {
    console.log(event.operation, event.origin)
  })
  ```

  `origin` is `'local'` for changes made in this editor (edits, undo/redo) and `'remote'` for changes a collaborator applied through `patches` or `update value`. A normalization fix (a repaired key, a merged span) reports the origin of the change that triggered it: a local edit's fallout reports `'local'`, a remote patch's fallout reports `'remote'`.

  The field is required on the event object: code that constructs `operation` event values or asserts them wholesale (for example with `toEqual`) must add `origin` when upgrading.

### Patch Changes

- [#3170](https://github.com/portabletext/editor/pull/3170) [`ced8c32`](https://github.com/portabletext/editor/commit/ced8c3289f956798ec04352a588047a8d74230a4) Thanks [@christianhg](https://github.com/christianhg)! - fix: render every overlapping range decoration instead of only the last

  Overlapping range decorations now all render, nested in array order with the first outermost. Previously only the last decoration in the array rendered on the text where they overlapped.

  One consequence rides along: a decoration that overlaps others renders one wrapper per overlap segment, so its component can mount multiple times for one decoration. Components with per-mount side effects or seam-sensitive CSS (borders, rounded corners) should expect fragmentation.

- [#3187](https://github.com/portabletext/editor/pull/3187) [`8c9b1a4`](https://github.com/portabletext/editor/commit/8c9b1a4c63b2c93aa37b771c389ff665685d42a2) Thanks [@christianhg](https://github.com/christianhg)! - fix: rename colliding keys before a range delete merges sibling blocks

  A range delete spanning two sibling text blocks with a colliding child `_key` or `markDefs` key could reorder the merged text, replace the start block's markDef with the end block's def of the same key, and re-mint colliding keys silently, so receivers applying the resulting patches saw those children destroyed and recreated instead of moved. Colliding keys are now renamed before the merge, with `set` patches on the wire ahead of the merge's `unset`, so both markDefs survive and the merged text keeps its original order.

- [#3189](https://github.com/portabletext/editor/pull/3189) [`9bdc56e`](https://github.com/portabletext/editor/commit/9bdc56e092cf6db79a48b87da8ce1dd502b0ba06) Thanks [@christianhg](https://github.com/christianhg)! - fix: scroll the caret into view when a local edit moves content around an unchanged selection

  Pressing Enter at the start of a block inserts a new empty block above it without moving the caret's own selection points. Repeating this pushed the caret's block further and further below the fold without the editor ever scrolling it back into view. The caret's block now scrolls back into view whenever a local edit, undo, or redo moves content around a selection that stayed put.

## 8.0.3

### Patch Changes

- [#3182](https://github.com/portabletext/editor/pull/3182) [`ec6191e`](https://github.com/portabletext/editor/commit/ec6191eb024b3f9846a01fc9d391d54cc51c0178) Thanks [@christianhg](https://github.com/christianhg)! - fix: locate a renamed node by its new key when undoing a `_key` change

  Undoing an edit that renamed a node's own `_key` (a collision-avoiding rename ahead of a block merge, for example) left the node stuck under its new key instead of restoring the old one: the undo step tried to find the node by the key it had before the rename, which no longer resolved to anything once the rename had applied. Undoing now locates the node by its current key first, so a rename reverts cleanly along with everything else in the same undo step.

- [#3182](https://github.com/portabletext/editor/pull/3182) [`f910394`](https://github.com/portabletext/editor/commit/f910394080cc184aee5bb5b2af74448f7641e6d3) Thanks [@christianhg](https://github.com/christianhg)! - fix: re-point positions only at the renamed node's own path when a `_key` changes

  Renaming a node's `_key` no longer drags carets, selections, or tracked ranges sitting on an unrelated node that happens to carry the same key (keys are only unique among siblings, so twins across blocks are legal). Positions on the renamed node itself follow the rename as before; everything else stays put.

- [#3182](https://github.com/portabletext/editor/pull/3182) [`e653db5`](https://github.com/portabletext/editor/commit/e653db53b87e9c6791a7320c11f23cffb9e69d24) Thanks [@christianhg](https://github.com/christianhg)! - fix: rename colliding keys before a text block merge deletes the merging block

  Merging a text block into its neighbor (backspace at its start, or forward delete at the end of the block before it) could silently mint fresh `_key`s for any child span or annotation whose key collided with one already in the destination block. On the wire this read as those nodes being destroyed and re-created rather than moved, so a collaborator applying the same patches lost their caret through the merge instead of following it. The merge now renames the colliding keys first, so the emitted patches express the rename followed by the move instead of a destroy-and-create.

## 8.0.2

### Patch Changes

- [#3161](https://github.com/portabletext/editor/pull/3161) [`b5739d5`](https://github.com/portabletext/editor/commit/b5739d55389ed2b47546cb5309a237c353d8335c) Thanks [@christianhg](https://github.com/christianhg)! - fix: report `remote` origin in `onMoved` when remote operations move a range decoration

  A range decoration's `onMoved` callback now reports `origin: 'remote'` when the edit that moved or removed the decoration came from a remote patch, matching the documented `RangeDecorationOnMovedDetails.origin` type. Previously `onMoved` always reported `'local'`, even for remote edits.

## 8.0.1

### Patch Changes

- [#3157](https://github.com/portabletext/editor/pull/3157) [`34717cf`](https://github.com/portabletext/editor/commit/34717cf511de9485b265ce53eec57be5eaf07d95) Thanks [@tillschweneker](https://github.com/tillschweneker)! - fix: identify shadow roots by node type instead of a `host` property

  The shadow DOM-aware DOM traversals treated any parent node carrying a `host` property as a shadow root. A `<form>` exposes its own controls as named properties, so `'host' in form` is true for any form containing an element with `id="host"` or `name="host"` — the form was mistaken for a shadow root and the upward walk stepped from the form to that control and back forever, hanging the tab.

  This surfaced in editors rendered inside a form that has a field named `host`: moving the selection between two editors locked the browser, because rewriting the DOM selection runs one of these traversals from a layout effect. Shadow roots are document fragments, so the node type now separates them from a form.

## 8.0.0

### Major Changes

- [#3110](https://github.com/portabletext/editor/pull/3110) [`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb) Thanks [@christianhg](https://github.com/christianhg)! - feat!: drop the legacy `main` and `module` fields

  Every package now declares its entry points through the `exports` map only. Node, all maintained bundlers, and TypeScript (`moduleResolution: 'bundler'`, 'node16', or 'nodenext') resolve through `exports`; only tooling that predates `exports` support read `main` or `module` and can no longer resolve these packages.

- [#3108](https://github.com/portabletext/editor/pull/3108) [`bf3373a`](https://github.com/portabletext/editor/commit/bf3373ae78698ab0dd69f2705bde864732d03e18) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove the `data-slate-*` DOM attribute aliases

  The editor DOM no longer carries the Slate-era `data-slate-*` attributes; it speaks `data-pt-*` only. CSS selectors and DOM queries keyed on the old attributes must migrate:

  - `data-slate-editor` → `data-pt-editor`
  - `data-slate-node="element"` → `data-pt-path` (every rendered node carries it; blocks also carry `data-pt-block`)
  - `data-slate-node="text"` → `data-pt-inline="span"`
  - `data-slate-leaf` → `data-pt-marks`
  - `data-slate-string` → `data-pt-text`
  - `data-slate-zero-width` → `data-pt-zero-width` (line-break variant: `data-pt-line-break`)
  - `data-slate-void` → `data-pt-block="object"` / `data-pt-inline="object"`
  - `data-slate-spacer` → `data-pt-spacer`

  One behavioral consequence rides along: an inline object or span registered via `registerNode` (for example `defineInlineObject` or `defineSpan`) could receive `data-slate-*` attributes mixed into the `attributes` prop passed to its `render` function when its parent text block was not registered. Every registered inline render now receives the same clean `data-pt-*` attributes regardless of whether the parent text block is registered.

- [#3109](https://github.com/portabletext/editor/pull/3109) [`59d71ca`](https://github.com/portabletext/editor/commit/59d71ca58eeb1289f0cef65b8fde3841bbcb99e0) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove the `loading`, `done loading`, and `error` editor events

  The deprecated `loading`, `done loading`, and `error` members are removed from `EditorEmittedEvent`. The `error` event was never emitted; `loading` and `done loading` fired only around an async `onPaste` resolution and no longer do. Exhaustive switches over `event.type` lose three cases; listeners for these events can be deleted.

- [#3116](https://github.com/portabletext/editor/pull/3116) [`7892af2`](https://github.com/portabletext/editor/commit/7892af22d1144f2ebe32fb6f857c671330c6ab6a) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove the `renderBlock` and `renderChild` render props

  `renderBlock`, `renderChild`, and their `RenderBlockFunction`, `RenderChildFunction`, `BlockRenderProps`, and `BlockChildRenderProps` types are removed. Text blocks, block objects, inline objects, and spans render through node registrations instead: `defineTextBlock`, `defineBlockObject`, `defineInlineObject`, and `defineSpan`, mounted through `NodePlugin`. The [migration guide](https://www.portabletext.org/editor/guides/migrate-render-props/) walks through the replacement for each prop.

  `renderPlaceholder` and `rangeDecorations` are unaffected.

- [#3123](https://github.com/portabletext/editor/pull/3123) [`2db496d`](https://github.com/portabletext/editor/commit/2db496dc53c22b7961d1121009032145429b9653) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove the `renderDecorator` and `renderAnnotation` render props

  `renderDecorator`, `renderAnnotation`, and their `RenderDecoratorFunction`, `RenderAnnotationFunction`, `BlockDecoratorRenderProps`, and `BlockAnnotationRenderProps` types are removed. Marks render through node registrations instead: `defineDecorator` and `defineAnnotation`, mounted through `NodePlugin`, either globally or scoped to a position with `of`, matched by exact decorator name/annotation `_type` or by a `'*'` catch-all.

  ```tsx
  // Before
  <PortableTextEditable
    renderDecorator={(props) =>
      props.value === 'strong' ? <strong>{props.children}</strong> : props.children
    }
  />

  // After
  const strong = defineDecorator({
    type: 'strong',
    render: ({children}) => <strong>{children}</strong>,
  })
  <NodePlugin nodes={[strong]} />
  ```

  The legacy props carried `editorElementRef`, a ref to the engine-owned leaf DOM anchor. No registration exposes it: a decorator's `render` owns the markup outright, while an annotation's `render` composes inside the engine's own anchor rather than owning it. Either way, put a ref on your own rendered element instead; that reaches the same position in the DOM for both kinds. The [migration guide](https://www.portabletext.org/editor/guides/migrate-render-props/) walks through the rest of the replacement.

  `renderPlaceholder` and `rangeDecorations` are unaffected.

- [#3111](https://github.com/portabletext/editor/pull/3111) [`e2d081e`](https://github.com/portabletext/editor/commit/e2d081e5b9a257ec09299d8e2f9f0b9389fdc7a6) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `renderListItem` and the core list-index machinery

  The `renderListItem` render prop on `<PortableTextEditable>` is removed, along with its `RenderListItemFunction` and `BlockListItemRenderProps` types and the `data-list-index` attribute on legacy-rendered text blocks. Core no longer computes list-item indices at all.

  List rendering migrates to a `defineTextBlock` registration (see the migrate-render-props guide), and list numbering comes from `@portabletext/plugin-list-index`: wrap the editor in `ListIndexProvider` and read `useListIndex(path)` inside the registered render to re-emit `data-list-index` (or use the index directly).

- [#3114](https://github.com/portabletext/editor/pull/3114) [`09c5741`](https://github.com/portabletext/editor/commit/09c5741b4a8186f64fa5523e5324b751c051d1ad) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove the `renderStyle` render prop

  The `renderStyle` render prop on `<PortableTextEditable>` is removed, along with its `RenderStyleFunction` and `BlockStyleRenderProps` types. Text-block styles render through a `defineTextBlock` registration instead: the registered `render` callback receives the block as `props.node` and owns the wrapper element.

  ```tsx
  import {defineTextBlock} from '@portabletext/editor'
  import {NodePlugin} from '@portabletext/editor/plugins'

  const textBlock = defineTextBlock({
    type: 'block',
    render: (props) =>
      props.node.style === 'h1' ? (
        <h1 {...props.attributes}>{props.children}</h1>
      ) : (
        <div {...props.attributes}>{props.children}</div>
      ),
  })

  // Inside `EditorProvider`:
  // <NodePlugin nodes={[textBlock]} />
  ```

- [#3144](https://github.com/portabletext/editor/pull/3144) [`83a0438`](https://github.com/portabletext/editor/commit/83a04382ed4f79bec3b4cf8e741e4478c68b7f6f) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove the built-in `text/markdown` converter

  Copying no longer writes a `text/markdown` entry to the clipboard alongside `text/html` and `text/plain`, and pasting `text/markdown` data no longer auto-parses it into Portable Text blocks; the paste falls back to `text/html` or `text/plain` instead. Every editor stops bundling `markdown-it` (~145KB minified, dependencies included), whether or not it used Markdown paste. The built-in converter was also unconfigurable, no seam for renderers or type mappings, so it served default schemas only; consumers with real schemas had to wire `@portabletext/markdown` themselves regardless. This includes `@portabletext/plugin-table`: its rectangle copies delegated the `text/markdown` entry to the removed converter, so they lose it too. Copying and pasting between two Portable Text Editors is unaffected: it round-trips through `application/x-portable-text`, which stays.

  `text/markdown` stays in the paste priority ahead of `text/html` and `text/plain`; with no converter or Behavior to answer it, the paste falls through to the next available format instead of dead-ending.

  To keep markdown interop, add [`@portabletext/markdown`](https://www.npmjs.com/package/@portabletext/markdown) as your own dependency and register two Behaviors (via `BehaviorPlugin` or `editor.registerBehavior`). Both sides are a faithful restore: `text/markdown` goes back on the clipboard on copy, and `deserialize.data` for `text/markdown` parses it back into Portable Text blocks on paste. Since markdown usually arrives as `text/plain`, most consumers will want to widen the guard to accept that too.

  ```tsx
  import {defineBehavior, raise} from '@portabletext/editor/behaviors'
  import {getFragment} from '@portabletext/editor/selectors'
  import {
    markdownToPortableText,
    portableTextToMarkdown,
  } from '@portabletext/markdown'

  const deserializeMarkdown = defineBehavior({
    on: 'deserialize.data',
    guard: ({snapshot, event}) => {
      if (event.mimeType !== 'text/markdown') {
        return false
      }
      const blocks = markdownToPortableText(event.data, {
        schema: snapshot.context.schema,
        keyGenerator: snapshot.context.keyGenerator,
      })
      return blocks.length > 0 ? {blocks} : false
    },
    actions: [
      ({event}, {blocks}) => [
        raise({...event, type: 'deserialization.success', data: blocks}),
      ],
    ],
  })

  const serializeMarkdown = defineBehavior({
    on: 'serialize.data',
    guard: ({event}) => event.mimeType === 'text/markdown',
    actions: [
      ({snapshot, event}) => [
        raise({
          type: 'serialization.success',
          mimeType: 'text/markdown',
          data: portableTextToMarkdown(
            getFragment(snapshot).map((entry) => entry.node),
          ),
          originEvent: event.originEvent,
        }),
      ],
    ],
  })
  ```

  The [v8 migration guide](https://www.portabletext.org/editor/guides/migrate-from-v7/#restore-the-textmarkdown-clipboard-behavior) carries the same recipe.

- [#3106](https://github.com/portabletext/editor/pull/3106) [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655) Thanks [@christianhg](https://github.com/christianhg)! - feat!: require node 22.12 or later

  Node.js 22.12 or later is now required. The previous range also allowed Node.js 20.19 and later; Node.js 20 reached end of life in April 2026 and is no longer supported. `@portabletext/editor` and `@portabletext/markdown` also move to `@portabletext/to-html` v6 and `@portabletext/toolkit` v6, which carry the same Node.js requirement.

- [#3131](https://github.com/portabletext/editor/pull/3131) [`6fde634`](https://github.com/portabletext/editor/commit/6fde634789e87f97d42d428d823e1cbc4f060367) Thanks [@christianhg](https://github.com/christianhg)! - feat!: unexport `resolveContainerAt`

  The positional container resolver, an `@alpha` API from the container redesign, is no longer part of the public API. `getContainerChildren` from `@portabletext/editor/traversal` stays and covers per-node descent; code that needs the full path walk can build it from that primitive.

- [#3138](https://github.com/portabletext/editor/pull/3138) [`fe7de91`](https://github.com/portabletext/editor/commit/fe7de913129d807c0e05464c0df33dc6a189e0e2) Thanks [@christianhg](https://github.com/christianhg)! - feat!: emit one default DOM, dropping the legacy classes and data attributes

  Unregistered nodes (text blocks, block objects, inline objects, and spans rendered outside any `defineTextBlock`/`defineBlockObject`/`defineInlineObject`/`defineSpan` registration) now render through the same engine defaults as a registered node whose registration omits `render`. The DOM the engine emits for a node no longer depends on whether that node's type happens to be registered.

  Removed from the engine's DOM entirely:

  - Classes: `pt-block`, `pt-text-block`, `pt-text-block-style-*`, `pt-list-item`, `pt-list-item-*`, `pt-list-item-level-*`, `pt-object-block`, `pt-inline-object`
  - Data attributes: `data-block-key`, `data-block-name`, `data-block-type`, `data-child-key`, `data-child-name`, `data-child-type`, `data-style`, `data-list-item`, `data-level`
  - The `pt-editable` class on the root editable (a consumer-passed `className` still applies; there is no more engine-supplied default)

  `data-pt-*` attributes are unaffected: `data-pt-editor`, `data-pt-path`, `data-pt-block`, `data-pt-inline`, `data-pt-marks`, `data-pt-text`, `data-pt-spacer`, `data-pt-zero-width`, and `data-pt-line-break` keep working exactly as before, as does `data-read-only` on the root.

  The engine also no longer draws its own drop indicator during block drags. Where a dragged block would land is pointer-driven UI; [`@portabletext/plugin-dnd`](https://github.com/portabletext/editor/tree/main/packages/plugin-dnd) tracks the drop position from the editor's public `drag.*` events, the same store the engine's own indicator used to read from.

  To migrate: style or query content on the `data-pt-*` attributes instead of the removed classes and data attributes, and replace any styling that leaned on the built-in drop indicator with your own render reading `@portabletext/plugin-dnd`'s drop position. Registering the node with a `defineTextBlock`/`defineBlockObject`/`defineInlineObject`/`defineSpan` render remains the way to emit your own attributes and hooks in their place.

### Minor Changes

- [#3140](https://github.com/portabletext/editor/pull/3140) [`73cf0e1`](https://github.com/portabletext/editor/commit/73cf0e1b48d35dbfc348d8556154a61a7890dde3) Thanks [@christianhg](https://github.com/christianhg)! - feat: split text blocks when a block is dropped inside them

  Dropping a block object mid-paragraph now splits the paragraph at the caret, matching what paste and external drops already did. Drops at block edges, on voids, and with unresolved caret positions keep snapping before/after.

### Patch Changes

- [#3136](https://github.com/portabletext/editor/pull/3136) [`7718cf0`](https://github.com/portabletext/editor/commit/7718cf049b96fd8d3461211bc1dabc7bbcbb81f8) Thanks [@christianhg](https://github.com/christianhg)! - fix: treat Indic conjunct clusters as a single grapheme

  Caret movement and character positions over Indic conjunct clusters (for example Devanagari क्ष, a consonant + virama + consonant sequence) now step over the whole cluster instead of landing inside it, matching how browsers render these sequences. Grapheme boundaries follow Unicode [UAX #29](https://unicode.org/reports/tr29/) rule GB9c, covering Devanagari, Bengali, Gujarati, Oriya, Telugu, Malayalam, and the other scripts with conjunct linkers.

  Forward delete (the Delete key) at the start of a conjunct cluster now removes the whole cluster instead of only the leading consonant and virama. Backspace is unchanged: it still removes one code unit at a time, matching how native inputs handle these scripts. The exception is the few supplementary-plane scripts with conjunct linkers (Kharoshthi, Chakma, Tulu-Tigalari, Dives Akuru, Zanabazar Square, Soyombo, Kawi), where backspace removes the whole cluster.

- Updated dependencies [[`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb), [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655)]:
  - @portabletext/html@2.0.0
  - @portabletext/keyboard-shortcuts@3.0.0
  - @portabletext/patches@3.0.0
  - @portabletext/schema@3.0.0

## 7.12.0

### Minor Changes

- [#3099](https://github.com/portabletext/editor/pull/3099) [`e6a55a9`](https://github.com/portabletext/editor/commit/e6a55a9918e7ca78c5d3e9a2ef95854ec2df2e66) Thanks [@christianhg](https://github.com/christianhg)! - feat: accept `Decorator` and `Annotation` entries in `defineTextBlock`'s `of`

  `defineTextBlock`'s `of` array, previously `Span | InlineObject` only,
  now also takes `Decorator` and `Annotation` entries, giving decorators
  and annotations the same positional scoping spans and inline objects
  already had:

  ```ts
  defineDecorator({
    type: 'strong',
    render: ({children}) => <strong>{children}</strong>,
  })

  defineTextBlock({
    type: 'block',
    of: [
      defineDecorator({
        type: 'strong',
        render: ({children}) => <mark>{children}</mark>,
      }),
    ],
  })
  ```

  With both registered, `strong` renders as `<mark>` inside these text
  blocks and as `<strong>` everywhere else. Remove the positional
  entry's `render` and `strong` renders as `<strong>` everywhere: an
  entry without a `render` defers to the global registration instead of
  silencing it. `'*'` entries work at both levels and lose to an exact
  `type` match at the same level. The legacy `renderDecorator`/
  `renderAnnotation` render props fire only for types with no
  registration at all.

- [#3097](https://github.com/portabletext/editor/pull/3097) [`51e4bfe`](https://github.com/portabletext/editor/commit/51e4bfe39f7e25fd1d36305a95b5816ae02e7126) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `defineDecorator`/`defineAnnotation` node registrations

  Decorators and annotations join the node registration API:
  `defineDecorator` and `defineAnnotation`, mounted through `NodePlugin`,
  alongside `Decorator`/`DecoratorRender`/`DecoratorRenderProps` and
  `Annotation`/`AnnotationRender`/`AnnotationRenderProps`. `type` is the
  decorator name (`defineDecorator`) or the annotation markDef
  `_type` (`defineAnnotation`) declared in the schema, or `'*'` to match
  every decorator or annotation:

  ```ts
  defineDecorator({
    type: 'strong',
    render: ({children}) => <strong>{children}</strong>,
  })

  defineAnnotation({
    type: 'link',
    render: ({annotation, children}) => (
      <a href={(annotation as {href?: string}).href}>{children}</a>
    ),
  })
  ```

  A registration for a decorator or annotation type wins over the legacy
  `renderDecorator`/`renderAnnotation` render props on
  `<PortableTextEditable>`; those props still fire for any decorator or
  annotation type without a matching registration. `renderDecorator` and
  `renderAnnotation` (and their `RenderDecoratorFunction`/
  `RenderAnnotationFunction`/`BlockDecoratorRenderProps`/
  `BlockAnnotationRenderProps` types) are now deprecated in favor of the
  node registration API. The migration guide walks through each prop:
  https://www.portabletext.org/editor/guides/migrate-render-props/

## 7.11.0

### Minor Changes

- [#3087](https://github.com/portabletext/editor/pull/3087) [`2f5c148`](https://github.com/portabletext/editor/commit/2f5c148b42a0f1dc5c1efb535ca4afd680e831b0) Thanks [@christianhg](https://github.com/christianhg)! - feat: promote the Behavior API from beta to public

  The Behavior API is no longer beta. `defineBehavior`, the action creators (`execute`, `forward`, `raise`, `effect`), `editor.registerBehavior`, and `BehaviorPlugin` are stable. Their types are stable too: `Behavior`, `BehaviorAction`, `BehaviorActionSet`, `BehaviorEvent`, `SyntheticBehaviorEvent`, `NativeBehaviorEvent`, `CustomBehaviorEvent`, `BehaviorGuard`, and `InsertPlacement`.

  ```tsx
  import {defineBehavior, raise} from '@portabletext/editor/behaviors'
  import {getFocusTextBlock} from '@portabletext/editor/selectors'

  const noBreakInTitles = defineBehavior({
    on: 'insert.break',
    guard: ({snapshot}) =>
      snapshot.context.selection !== null &&
      getFocusTextBlock(snapshot)?.node.style === 'title',
    actions: [() => [raise({type: 'insert.soft break'})]],
  })
  ```

  The alpha primitive event forms stay alpha: `insert`, `remove.text`, `set`, `unset`, and the explicit `at`/`offset` form of `insert.text`.

- [#3084](https://github.com/portabletext/editor/pull/3084) [`e7df9b8`](https://github.com/portabletext/editor/commit/e7df9b8ffcf51f984bb14439dbeaaa9a348b9b45) Thanks [@christianhg](https://github.com/christianhg)! - feat: promote the `containers` introspection map from alpha to public

  `snapshot.context.containers` is no longer alpha. Its types are stable too: `Containers`, `RegisteredContainer`, `RegisteredSpan`, `RegisteredBlockObject`, `RegisteredInlineObject`, and `RegisteredPositional`. `OfDefinition` is now re-exported from the package root; it appears in `RegisteredContainer['field']`, whose shape is named via indexed access rather than a dedicated export.

  The map is the read side of node registration: entries keyed by container `_type`, each carrying the array field that holds the container's editable children and any position-scoped child registrations.

  ```tsx
  import {useEditorSelector} from '@portabletext/editor'

  const tableRegistration = useEditorSelector(editor, (snapshot) =>
    snapshot.context.containers.get('table'),
  )
  ```

- [#3081](https://github.com/portabletext/editor/pull/3081) [`eb8cb6c`](https://github.com/portabletext/editor/commit/eb8cb6cff6c793e107cc1d5f4c85b78ba565b74b) Thanks [@christianhg](https://github.com/christianhg)! - feat: promote node registration from alpha to public

  `defineContainer`, `defineTextBlock`, `defineSpan`, `defineBlockObject`, `defineInlineObject`, `editor.registerNode`, and `NodePlugin` are no longer alpha. Their types are stable too: `Container`, `TextBlock`, `Span`, `BlockObject`, `InlineObject`, `RegistrableNode`, and the `ContainerRender`/`ContainerRenderProps`, `SpanRender`/`SpanRenderProps`, `BlockObjectRender`/`BlockObjectRenderProps`, `InlineObjectRender`/`InlineObjectRenderProps`, and `TextBlockRender`/`TextBlockRenderProps` pairs.

  This is the supported replacement for the deprecated `renderBlock`, `renderChild`, `renderStyle`, and `renderListItem` render props:

  ```tsx
  import {defineTextBlock} from '@portabletext/editor'
  import {NodePlugin} from '@portabletext/editor/plugins'

  const textBlock = defineTextBlock({
    type: 'block',
    render: ({attributes, children}) => <div {...attributes}>{children}</div>,
  })

  function App() {
    return (
      <EditorProvider initialConfig={{schemaDefinition}}>
        <NodePlugin nodes={[textBlock]} />
        <PortableTextEditable />
      </EditorProvider>
    )
  }
  ```

- [#3091](https://github.com/portabletext/editor/pull/3091) [`75d2dc4`](https://github.com/portabletext/editor/commit/75d2dc4ddfd5ae7f6be0630339d5fb34f6e0a750) Thanks [@christianhg](https://github.com/christianhg)! - feat: promote the surviving render-prop types from beta to public

  `RenderPlaceholderFunction`, `RenderEditableFunction`, and `ScrollSelectionIntoViewFunction` are now `@public`: editor-chrome hooks with no replacement on the horizon.

  The content-rendering props stay `@beta`: `RenderAnnotationFunction`, `RenderDecoratorFunction`, and their prop types alongside the already-deprecated `RenderBlockFunction`, `RenderChildFunction`, `RenderStyleFunction`, and `RenderListItemFunction`.

- [#3090](https://github.com/portabletext/editor/pull/3090) [`45fd070`](https://github.com/portabletext/editor/commit/45fd0706b72b92e5a663bdc019e1e464972eafb5) Thanks [@christianhg](https://github.com/christianhg)! - feat: promote the config, offset, and editor-ref surface from beta to public

  `EditorConfig.keyGenerator`, `InvalidValueResolution`, `BlockOffset`, and `EditorRefPlugin` move from `@beta` to `@public`. Their shapes and behavior are unchanged; they now follow the package's normal semver guarantees.

- [#3089](https://github.com/portabletext/editor/pull/3089) [`bfd7058`](https://github.com/portabletext/editor/commit/bfd7058700754ba7ac5af35aae99b2bc8ce70dfb) Thanks [@christianhg](https://github.com/christianhg)! - feat: promote the applicable-schema and mark-state selectors from beta to public

  `ApplicableSchema`, `getApplicableSchema`, `compareApplicableSchema`, `MarkState`, and `getMarkState` are now stable, public API. Their behavior is unchanged; only the stability guarantee changes.

  ```ts
  import {useEditorSelector} from '@portabletext/editor'
  import {
    getApplicableSchema,
    compareApplicableSchema,
  } from '@portabletext/editor/selectors'

  const applicableSchema = useEditorSelector(
    editor,
    getApplicableSchema,
    compareApplicableSchema,
  )
  ```

- [#3088](https://github.com/portabletext/editor/pull/3088) [`8c72f76`](https://github.com/portabletext/editor/commit/8c72f7622108f406d7930a9905f9c517a2e9c181) Thanks [@christianhg](https://github.com/christianhg)! - feat: promote the traversal utils from beta to public

  The traversal utilities are no longer beta: `getNode`, `getChildren`, `getParent`, `getSibling`, `getAncestor`, `getAncestors`, `getContainer`, `getFirstChild`, `getLastChild`, `getLeaf`, `getSpan`, `getText`, `getTextBlock`, `getAnnotation`, `getEnclosingBlock`, `getPathSubSchema`, `getUnionSchema`, `getBlock`, `isBlock`, `isInline`, `isLeafObject`, `isObject`, `hasNode`, `comparePoints`, `pathContains`, and `rangeIntersects` are all `@public` now and follow the package's normal semver guarantees.

  ```ts
  import {getEnclosingBlock, getNode} from '@portabletext/editor/traversal'

  const entry = getNode(snapshot, selection.anchor.path)
  const block = entry ? getEnclosingBlock(snapshot, entry.path) : undefined
  ```

  `getContainerChildren` stays `@beta`.

- [#3082](https://github.com/portabletext/editor/pull/3082) [`db10bb7`](https://github.com/portabletext/editor/commit/db10bb7a3659f02d11b8aca5cc2424e62314faec) Thanks [@christianhg](https://github.com/christianhg)! - feat: promote `RangeDecoration` and `RangeDecorationOnMovedDetails` to public API

  `RangeDecoration` and `RangeDecorationOnMovedDetails` are no longer alpha. The `rangeDecorations` prop on `PortableTextEditable` was already public; the types it takes are now stable too:

  ```tsx
  <PortableTextEditable
    rangeDecorations={[
      {
        component: (props) => <SearchResultHighlight {...props} />,
        selection: {
          anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 0},
          focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3},
        },
        onMoved: (details) => {
          rememberSelection(details.newSelection)
        },
      },
    ]}
  />
  ```

### Patch Changes

- [#3092](https://github.com/portabletext/editor/pull/3092) [`5c61867`](https://github.com/portabletext/editor/commit/5c618674c28627ad742f326076d9e27d4a09ddf1) Thanks [@christianhg](https://github.com/christianhg)! - fix: deprecate `EditableAPIDeleteOptions` in favor of behavior events

  `EditableAPIDeleteOptions` is deprecated together with the `PortableTextEditor.delete` static it serves. Send a `delete` behavior event (with an optional `unit`) or a `delete.block` event via `editor.send` instead.

- [#3075](https://github.com/portabletext/editor/pull/3075) [`9e3b7be`](https://github.com/portabletext/editor/commit/9e3b7be9cf95772a32724acea69cee233f0d9f9f) Thanks [@christianhg](https://github.com/christianhg)! - fix: deprecate the block-level render props on `<PortableTextEditable>`

  `renderBlock`, `renderChild`, `renderStyle`, and `renderListItem` are deprecated, along with their function types. They keep working, but node registrations (`defineTextBlock`, `defineBlockObject`, `defineInlineObject`, `defineSpan` mounted through `NodePlugin`) are the supported way to render nodes, and list numbering comes from `@portabletext/plugin-list-index`. The migration guide walks through each prop: https://www.portabletext.org/editor/guides/migrate-render-props/

  The span-level props (`renderDecorator`, `renderAnnotation`, `renderPlaceholder`) and `rangeDecorations` are not deprecated.

- [#3093](https://github.com/portabletext/editor/pull/3093) [`fbb9a98`](https://github.com/portabletext/editor/commit/fbb9a9824dcea07aad66a4c69bb33db6c3fe0be8) Thanks [@christianhg](https://github.com/christianhg)! - fix: deprecate the legacy render-prop payload types

  `BlockRenderProps`, `BlockChildRenderProps`, `BlockStyleRenderProps`, and `BlockListItemRenderProps` are deprecated together with the render props they serve (`renderBlock`, `renderChild`, `renderStyle`, `renderListItem`). Type against the node registration API instead: `BlockObjectRenderProps` / `TextBlockRenderProps` for blocks, `InlineObjectRenderProps` / `SpanRenderProps` for children, and `defineTextBlock` render props for styles and list items. See the migration guide: https://www.portabletext.org/editor/guides/migrate-render-props/

- [#3086](https://github.com/portabletext/editor/pull/3086) [`2c97777`](https://github.com/portabletext/editor/commit/2c97777c56746a418b582258268b452b6168a32b) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep the drag source when a drop fits no blocks

  Dropping blocks that the destination rejects entirely (a table cell whose schema accepts none of them, for example) deleted the drag source with nothing inserted. That drop is now a no-op.

- Updated dependencies [[`b7610ec`](https://github.com/portabletext/editor/commit/b7610ecf5a8a1edf59c9b18099fac36bfd4014a1), [`b7050a7`](https://github.com/portabletext/editor/commit/b7050a78d3f6b4b1da8eb05f5c16dfcfe4eef608), [`0e3505b`](https://github.com/portabletext/editor/commit/0e3505b6412781d237ae4b39b67f2fe730c0c7f7), [`8ed2d1f`](https://github.com/portabletext/editor/commit/8ed2d1f58d431c3d87cf0ec502a6c4b74bd7a22e)]:
  - @portabletext/html@1.2.0
  - @portabletext/markdown@1.5.0

## 7.10.19

### Patch Changes

- Updated dependencies [[`da0503e`](https://github.com/portabletext/editor/commit/da0503e4697339c740c787d14de3b12f7a7d4a90)]:
  - @portabletext/markdown@1.4.7

## 7.10.18

### Patch Changes

- [#3012](https://github.com/portabletext/editor/pull/3012) [`94b4106`](https://github.com/portabletext/editor/commit/94b4106a22fd44096fd8b8bcc594ebf8918ff60d) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react to ^19.2.8

- [#3060](https://github.com/portabletext/editor/pull/3060) [`5f073b5`](https://github.com/portabletext/editor/commit/5f073b53ae184606e52cb52567f688c7805a7515) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.32.5

- Updated dependencies [[`1418967`](https://github.com/portabletext/editor/commit/14189673ba8cabeae7e9347d5d269341201d2541)]:
  - @portabletext/markdown@1.4.6

## 7.10.17

### Patch Changes

- [#3054](https://github.com/portabletext/editor/pull/3054) [`7e1bc11`](https://github.com/portabletext/editor/commit/7e1bc11554247318356aef8f36151763674c6dcb) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/to-html to ^5.0.3

- [#3042](https://github.com/portabletext/editor/pull/3042) [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c) Thanks [@stipsan](https://github.com/stipsan)! - fix: remove the `./test` and `./test/vitest` export subpaths

  Neither has ever resolved from the published package: both pointed at `src`
  files the tarball does not contain. They are internal test helpers for this
  monorepo, so they are no longer declared as exports at all. Nothing that
  resolved before stops resolving.

- [#3042](https://github.com/portabletext/editor/pull/3042) [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c) Thanks [@stipsan](https://github.com/stipsan)! - fix: add a `module` entry point

  Every package now declares `module` alongside `main`, pointing at the ESM build.
  Bundlers that predate `exports` use it to pick the ESM output instead of falling
  back to `main`.

- [#3050](https://github.com/portabletext/editor/pull/3050) [`46c019c`](https://github.com/portabletext/editor/commit/46c019cc3ae1112c1027059b06d80432fd2ca1d7) Thanks [@christianhg](https://github.com/christianhg)! - fix: treat a pristine block from value sync as persisted content

  Typing into an empty-looking block that arrived through an `update value` event no longer re-emits `setIfMissing` and an `insert` for that block. Previously the block was mistaken for the editor's own local placeholder, and the first edit inserted a copy of it into a document that already contained its `_key`, producing duplicate-key content that breaks keyed patch addressing from then on. This could occur when another client stored an empty Portable Text field as a single empty block instead of unsetting it.

  The same misjudgment affected incoming patches: a remote root-level `insert` arriving next to such a block removed it locally, leaving the editor briefly missing a block the document still has until the next value sync repaired it. The block now survives the insert.

  One narrow behavioral delta rides along: deleting all content back down to exactly such a synced-in empty block no longer emits `unset` for the field; the document keeps the empty block it already had.

- Updated dependencies [[`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c)]:
  - @portabletext/html@1.1.2
  - @portabletext/keyboard-shortcuts@2.1.4
  - @portabletext/markdown@1.4.5
  - @portabletext/patches@2.0.6
  - @portabletext/schema@2.2.4

## 7.10.16

### Patch Changes

- [#3046](https://github.com/portabletext/editor/pull/3046) [`b18469f`](https://github.com/portabletext/editor/commit/b18469f7c73ef036c633142f3864ed16a70fa93c) Thanks [@christianhg](https://github.com/christianhg)! - fix: treat `undefined` and `[]` as equal empty values in value sync

  An `update value` event carrying an empty array no longer clears text the user has typed when the editor's last synced value was `undefined`. Both shapes mean "empty", so the update is now a no-op instead of counting as a remote change that wipes local content. This could surface as typed text suddenly disappearing in Sanity Studio when a stale document snapshot presented an empty field as `[]` after a dropped listener connection.

  A genuine remote clear, where the previously synced value was non-empty, still empties the editor as before.

## 7.10.15

### Patch Changes

- [`520e1be`](https://github.com/portabletext/editor/commit/520e1bebae3aa6853262b66775f9e941217c7eaf) Thanks [@christianhg](https://github.com/christianhg)! - fix: run `markDef` and empty-span-annotation cleanup only as fallout of local edits

  Unused and duplicate `markDefs`, and annotations on empty spans, are no longer cleaned up while adopting outside content or applying a collaborator's patches: adopted blocks keep those shapes exactly as the document has them. A local edit touching the block still cleans them up, emitted as part of that edit. Note that unused `markDefs` arriving via `initialValue` or `update value` are still pruned at ingress by value validation.

- [#3030](https://github.com/portabletext/editor/pull/3030) [`ff7e095`](https://github.com/portabletext/editor/commit/ff7e095f681967031bd84d586a7a0f0f7a27e671) Thanks [@christianhg](https://github.com/christianhg)! - fix: report the sub-schema default style from `getActiveStyle` for blocks missing `style`

  `getActiveStyle` now reports the block's sub-schema default style (its first declared style) when the block carries no `style` field, instead of `undefined`. Observable for values adopted without the field; toolbar style selectors stay populated on such blocks. A sub-schema declaring no styles still reports `undefined`.

- [#3016](https://github.com/portabletext/editor/pull/3016) [`03a0aaa`](https://github.com/portabletext/editor/commit/03a0aaa8861debda4d1ba81f8af3b3e73409588d) Thanks [@christianhg](https://github.com/christianhg)! - fix: normalize optional-field defaults only when a local edit touches the block

  Loading a document (`initialValue`) or receiving an `update value` no longer fills in missing `style`, `marks`, or `markDefs` fields: adopted blocks stay exactly as the document has them, in the editor's value too, and no patches are held back for them. When a local edit touches such a block, its defaults are filled in and emitted as part of that edit.

  Consumers reading `editor.getSnapshot().context.value` will see adopted blocks without these optional fields until the user edits them (renderers already default the fields at read time). The first edit after opening no longer flushes a document-wide wave of default writes; each block's defaults ride the edit that touches it. Validity-critical repairs (missing `_key`/`_type`/`text`, duplicate keys, empty blocks) still run on every path.

## 7.10.14

### Patch Changes

- [#3027](https://github.com/portabletext/editor/pull/3027) [`04bc38e`](https://github.com/portabletext/editor/commit/04bc38ebc01a7dad7824bf1654306186475364af) Thanks [@voidhrithik](https://github.com/voidhrithik)! - fix: prevent the native event when a matched Behavior's actions return nothing

## 7.10.13

### Patch Changes

- [#3013](https://github.com/portabletext/editor/pull/3013) [`68b5d17`](https://github.com/portabletext/editor/commit/68b5d174f5be776c4e9304ba53af0ef95e60ee3b) Thanks [@christianhg](https://github.com/christianhg)! - fix: run cosmetic span normalization only as fallout of local edits

  Loading a document (`initialValue`) or receiving an `update value` no longer merges adjacent same-mark spans or removes empty sibling spans: adopted span structure is kept as the document has it, on every path, and canonicalizes when a local edit next touches its block.

  Consumers with fragmented documents (for example CMS-migrated content with split spans) will no longer see a wave of span-merge mutations ride out with the first keystroke after opening. Structural repairs (missing keys, missing required fields, empty blocks) and `markDefs` housekeeping are unaffected.

## 7.10.12

### Patch Changes

- [#2968](https://github.com/portabletext/editor/pull/2968) [`5ddcc5b`](https://github.com/portabletext/editor/commit/5ddcc5b42ec2560cde1650489d9219212c5d67b1) Thanks [@christianhg](https://github.com/christianhg)! - fix: apply value-sync auto-resolutions to the block the engine receives

  When an `update value` carried a block the editor could repair
  automatically (a child missing its `_key`, an empty `children` array,
  unused `markDefs`), the repair was emitted as patches while the raw,
  un-repaired block proceeded into the editor. The editor then held an
  invalid shape that diverged from the document: the emitted patch minted
  one key, internal normalization minted another. The repair is now
  applied to the block before it enters the editor, so the emitted patch
  and the editor state agree, and the editor never holds the un-repaired
  shape.

- [#3008](https://github.com/portabletext/editor/pull/3008) [`c600e92`](https://github.com/portabletext/editor/commit/c600e92bb94ec52762f63983bbd48f7b64654bfb) Thanks [@christianhg](https://github.com/christianhg)! - fix: require a collapsed selection for the forward-delete empty-block hop

  Selecting a range that ends in an empty block (highlighting empty lines, for example) and pressing Delete now deletes the whole range. Previously the forward-delete rule that hops a caret past an empty block also matched expanded selections, so only the block at the focus edge was affected and the covered empty lines remained. Backspace was unaffected.

## 7.10.11

### Patch Changes

- [#3001](https://github.com/portabletext/editor/pull/3001) [`86bf426`](https://github.com/portabletext/editor/commit/86bf426af85f54c3acab61bffa3e3bfa8d976d5b) Thanks [@christianhg](https://github.com/christianhg)! - fix: skip cosmetic normalization while applying remote patches

  Adjacent same-mark spans and empty sibling spans arriving through remote patches are now kept as-is instead of being merged away by the receiving editor. Those merges were emitted and pushed back at the originator, so two people editing the same block concurrently could see formatting silently revert and the tail of the block duplicate. The unmerged structure renders identically and is canonicalized on the block's next local edit; `update value` still normalizes loaded documents, and structural repairs (missing keys, types, required fields) still run on every path.

## 7.10.10

### Patch Changes

- [#2933](https://github.com/portabletext/editor/pull/2933) [`1aea458`](https://github.com/portabletext/editor/commit/1aea458849ecbb2ee5c88e97bfba1fc0ab6adbc7) Thanks [@christianhg](https://github.com/christianhg)! - fix: preserve selections through remote children replacements that keep the text

  When a remote change replaces a block's children with re-keyed spans
  (a collaborator toggling a mark that splits spans), the local cursor
  and any other tracked selection no longer jump to the start of the
  block. As long as the block's text is unchanged, selections keep
  their exact textual position; replacements that change the text keep
  the previous behavior.

## 7.10.9

### Patch Changes

- [#2985](https://github.com/portabletext/editor/pull/2985) [`fae7074`](https://github.com/portabletext/editor/commit/fae7074fb1617a7da35bb22a1a18e473ce1cc0b9) Thanks [@ryanbonial](https://github.com/ryanbonial)! - fix: prevent unbounded `annotation.add` raise recursion under concurrent editing

  The `preventOverlappingAnnotations` Core Behavior raises `annotation.remove` followed by the original `annotation.add` whenever its guard considers the annotation active. The guard and the `annotation.remove` operation could disagree on the effective selection: the guard read the raw `at` while the operation resolved stale points to a fallback position. When they disagreed, the remove stripped nothing, the guard kept answering "active", and the raise chain recursed until the call stack overflowed, leaving the editor blank. Concurrent remote patches routinely produce such selections by splitting or consuming the spans an in-flight `at` points to.

  The guard now resolves `at` through the same machinery as the operation before asking whether the annotation is active, so the two can no longer disagree and the chain terminates.

- [#2985](https://github.com/portabletext/editor/pull/2985) [`1676271`](https://github.com/portabletext/editor/commit/16762713632e5fe66e6a58f9214cc9ccd89e6f31) Thanks [@ryanbonial](https://github.com/ryanbonial)! - fix: depth-limit Behavior event chains so cycles fail loudly instead of overflowing the call stack

  Behaviors can `raise`/`forward`/`execute` events recursively, and a Behavior whose guard never flips false recursed until the call stack overflowed, leaving the editor blank until reload. The event chain is now depth-limited: exceeding the limit drops the event with a single console error naming the event type, and the editor stays at its last consistent state. Legitimate event chains stay far below the limit, which measures nesting, not sequential fan-out.

- [#2988](https://github.com/portabletext/editor/pull/2988) [`6592c0d`](https://github.com/portabletext/editor/commit/6592c0d82742c28bd2f4f27f78997456653bd8c8) Thanks [@christianhg](https://github.com/christianhg)! - fix: require covered text for `isActiveAnnotation`'s `'partial'` mode on expanded selections

  `isActiveAnnotation(name, {mode: 'partial'})` reported the annotation active when an expanded selection merely touched it at a zero-width boundary, selecting none of its text. It now answers true only when the selection covers at least one character of an annotated span, matching the documented "partially selected" contract.

  For collapsed selections the two modes now share the editor's canonical caret answer: active with the caret inside an annotated span, not active at its edges, matching typing semantics (annotations don't expand at their edges). Previously `'partial'` also counted a caret sitting exactly on an annotation's boundary.

  Behaviors built on the selector inherit the correction: adding an annotation with a selection that only borders an existing one no longer triggers the overlap-prevention removal cycle for that annotation.

## 7.10.8

### Patch Changes

- [#2974](https://github.com/portabletext/editor/pull/2974) [`32c622e`](https://github.com/portabletext/editor/commit/32c622eb6c377a28646195ada69e8a47d30bb690) Thanks [@ryanbonial](https://github.com/ryanbonial)! - fix: apply remote patches addressing `marks` and `markDefs` elements as data patches

  Remote patches produced by diffing tools (e.g. `@sanity/diff-patch` in
  `@portabletext/plugin-sdk-value`) can address elements of sidecar
  arrays: `span.marks[0]`, `span.marks[-1]`, `block.markDefs[_key==...]`.
  These paths end in a keyed or numeric segment just like structural node
  paths, so the engine routed them through structural child
  insertion/removal. Removals threw `Cannot apply an "unset" (node
removal) operation ... because the node was not found.` and killed the
  consumer's sync, while inserts silently wrote a bogus `children` array
  onto the span, corrupting the document once the value was pushed back
  to the datastore. In practice this broke concurrent editing whenever a
  collaborator toggled a decorator or annotation.

  The engine now detects that such a path does not target the owning
  node's structural child array and applies the operation as a plain data
  patch on the root block, matching what the datastore computed.
  `diffMatchPatch` patches on strings outside span text (e.g. a swapped
  decorator inside `marks`) are applied the same way instead of being
  ignored.

## 7.10.7

### Patch Changes

- Updated dependencies [[`dd6b40c`](https://github.com/portabletext/editor/commit/dd6b40c3a34df1added8637e4163f4cd970ac310)]:
  - @portabletext/schema@2.2.3
  - @portabletext/html@1.1.1
  - @portabletext/markdown@1.4.4

## 7.10.6

### Patch Changes

- [#2965](https://github.com/portabletext/editor/pull/2965) [`44fd221`](https://github.com/portabletext/editor/commit/44fd221b6e2e13d6debda5d443f9f4ec596dca50) Thanks [@christianhg](https://github.com/christianhg)! - fix: anchor replaced children on the incoming previous sibling during value sync

  Updating the value of an editor whose document contains two or more
  adjacent spans with identical marks (valid Portable Text, common after
  CMS migrations) could crash the internal sync with `Cannot apply an
"insert" operation ... because the sibling was not found.` The editor
  kept rendering and accepting keystrokes, but edits no longer reached the
  consumer's patch stream until reload. Value updates on such documents
  now sync correctly.

## 7.10.5

### Patch Changes

- [#2959](https://github.com/portabletext/editor/pull/2959) [`c94a206`](https://github.com/portabletext/editor/commit/c94a206be68bf35ec3db9b9b260ff82ee50ef3d9) Thanks [@christianhg](https://github.com/christianhg)! - fix: stop logging unresolvable marks and annotations

  The two render warnings introduced in 7.10.4 are removed. Reporting
  belongs to the host: the editor renders such values without effect and
  stays silent.

## 7.10.4

### Patch Changes

- [#2954](https://github.com/portabletext/editor/pull/2954) [`e3997a4`](https://github.com/portabletext/editor/commit/e3997a4f8d86304767d0ba0eafb2845be126dd9a) Thanks [@christianhg](https://github.com/christianhg)! - fix: preserve marks the schema cannot resolve

  The editor no longer removes marks it doesn't recognize: they render
  as plain text and survive the round-trip. Previously, removing a
  decorator from the schema deleted that formatting from existing
  documents and could merge spans and corrupt their text.

- [#2954](https://github.com/portabletext/editor/pull/2954) [`3e199ef`](https://github.com/portabletext/editor/commit/3e199ef38b969b5c993e16466872a561de0e6e0f) Thanks [@christianhg](https://github.com/christianhg)! - fix: warn when a mark or annotation cannot be resolved

  The warning names the value, states that it is kept but does not
  render, and says what to add to the schema to render it.

## 7.10.3

### Patch Changes

- [#2939](https://github.com/portabletext/editor/pull/2939) [`b1bb99e`](https://github.com/portabletext/editor/commit/b1bb99e06b6af10914578e86ae325addce8a0016) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.32.4

## 7.10.2

### Patch Changes

- [#2910](https://github.com/portabletext/editor/pull/2910) [`b339b25`](https://github.com/portabletext/editor/commit/b339b254444512d8de9a92eeb4773fb2777c4f96) Thanks [@christianhg](https://github.com/christianhg)! - fix: escape a container at the document edge like block objects

  When a container (a table, a callout) is the document's first or last block, the caret could get trapped inside it: arrow navigation at the container's edge was suppressed, and clicking the editable's whitespace beyond the container had no block to land in. Both now behave like they already did for block objects: a bare ArrowUp/ArrowDown at the trapped edge, or a click beyond the lonely container, inserts an empty text block outside it and moves the caret there.

- [#2935](https://github.com/portabletext/editor/pull/2935) [`2be9720`](https://github.com/portabletext/editor/commit/2be972078e0936bc7b52d4384edf723291faa47c) Thanks [@christianhg](https://github.com/christianhg)! - fix: scroll the selection to the nearest edge instead of centering

  Selecting out-of-view content now scrolls the minimal distance to bring the focus to the nearest viewport edge, matching native caret behavior. Previously any selection whose focus was even slightly out of view, including programmatic selects like a table handle click whose rectangle ends in an off-screen column, re-centered the whole editor on the focus point.

## 7.10.1

### Patch Changes

- [#2921](https://github.com/portabletext/editor/pull/2921) [`4ecfa0c`](https://github.com/portabletext/editor/commit/4ecfa0cfa97539657b61cf40b3f6d41593f0e7b7) Thanks [@christianhg](https://github.com/christianhg)! - fix: name the actual mismatch in container registration warnings

  Registering a container that doesn't match the schema still warns and skips the registration, but the warning now names what is actually wrong. A type that isn't in the schema is reported as an unknown type instead of a missing field, a field that exists but isn't an array is reported as such, and a primitive-only array field produces a single warning instead of two contradictory ones. Code that matches on the exact warning strings will see the new texts.

## 7.10.0

### Minor Changes

- [#2897](https://github.com/portabletext/editor/pull/2897) [`cbdf301`](https://github.com/portabletext/editor/commit/cbdf3017be649430a7deb0159c1af3a8c83b8704) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `editor.dom.getPointAtCoordinates`

  Pass viewport coordinates (for example a pointer event's `clientX`/`clientY`) and get back where a click at those coordinates would place the caret, as an editor selection point, or `null` when the coordinates don't hit the editor's content:

  ```ts
  const point = editor.dom.getPointAtCoordinates({
    x: event.clientX,
    y: event.clientY,
  })
  // {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3}
  ```

  It's the counterpart of `editor.dom.getSelectionRect`: that one turns a selection into pixels, this one turns pixels back into a point. Behavior guards and actions get it on their `dom` argument.

- [#2902](https://github.com/portabletext/editor/pull/2902) [`ebff16b`](https://github.com/portabletext/editor/commit/ebff16b56ca7659f806da8b49f75f890e651ff93) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `getContainer` traversal util

### Patch Changes

- [#2907](https://github.com/portabletext/editor/pull/2907) [`067d3e8`](https://github.com/portabletext/editor/commit/067d3e805b7f0b0c01c1e5dbf0c08e800363cf83) Thanks [@christianhg](https://github.com/christianhg)! - fix: push the canonical caret back when the browser parks it on an element

  Clicking the whitespace around a container (a table's gutter, the editable's padding) could leave the blinking caret rendered in that whitespace, a position the document model cannot express, even though the editor's selection pointed at real content. The selection sync now pushes the canonical DOM range back whenever the browser parks a collapsed caret on an element, so the visible caret always sits where the selection actually is.

- [#2884](https://github.com/portabletext/editor/pull/2884) [`0b82b78`](https://github.com/portabletext/editor/commit/0b82b78ec06c2e000892e1283cdca57fb37d424e) Thanks [@christianhg](https://github.com/christianhg)! - fix: scope `editor.dom.getSelectionRect` to the editor

  `editor.dom.getSelectionRect` now returns the rect of the passed snapshot's selection. Previously, when focus sat outside the editor or another Portable Text editor was mounted on the page, it could return the rect of an unrelated element.

- [#2912](https://github.com/portabletext/editor/pull/2912) [`f42372f`](https://github.com/portabletext/editor/commit/f42372f1fb8fdacb0b4f250d16a9adaeb9b42574) Thanks [@christianhg](https://github.com/christianhg)! - fix: implement editor-owned select-all

  Cmd+A/Ctrl+A previously relied on the browser's native select-all, which
  chromium silently collapses whenever a non-editable element sits at either
  content edge of the editor. Any document starting or ending with a block
  object, and any table-shaped container render with selection chrome, made
  select-all a no-op. The editor now handles the shortcut itself and selects
  the full document range, deterministically across browsers and custom
  renders. The behavior is registered alongside the other default keyboard
  shortcuts and can be overridden like any other.

- [#2894](https://github.com/portabletext/editor/pull/2894) [`ebb41dc`](https://github.com/portabletext/editor/commit/ebb41dc0536390f3d1aa2a53bee7ba606306900f) Thanks [@christianhg](https://github.com/christianhg)! - fix: resolve `getSibling` when `blockIndexMap` misses or disagrees with the tree

  `getSibling` previously returned `undefined` for siblings the tree
  plainly has when the anchor's path was absent from the block-index
  map, and could return the wrong sibling when the map was stale. It now
  verifies the mapped position against the tree and falls back to a
  linear scan, matching `getNode` and `getChildren`. Paths addressing
  the anchor by numeric index now resolve instead of returning
  `undefined`.

- [#2918](https://github.com/portabletext/editor/pull/2918) [`2f2d6e9`](https://github.com/portabletext/editor/commit/2f2d6e9ff47c2bc8dad14679939599e26610afaf) Thanks [@christianhg](https://github.com/christianhg)! - fix: sync the selection in read-only editors

  Selections made in a read-only editor never reached the editor's model:
  the selection sync bailed unless the editable was the document's active
  element, which a read-only editable never is. Consumers saw a frozen
  selection (stale selection-derived UI stuck on screen after switching to
  read-only) and copying selected content put nothing on the clipboard
  since `serialize` read an outdated selection. The model now tracks the
  selection in read-only editors, so selection-derived rendering and copy
  work; editing remains blocked as before.

- [#2914](https://github.com/portabletext/editor/pull/2914) [`98f8340`](https://github.com/portabletext/editor/commit/98f83404ec6813b294c09f3ea879a8e7a8792952) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): seek to the range's boundaries in range-bounded traversal

  Toggling a decorator or annotation no longer slows down with the
  selection's position in the document. Range-bounded node traversal
  previously walked from the document's first block to the selection;
  it now jumps directly to the blocks the range touches. Toggling bold
  on one word at the end of an 8,000-block document drops from ~10ms to
  ~3ms.

- [#2900](https://github.com/portabletext/editor/pull/2900) [`2831cd9`](https://github.com/portabletext/editor/commit/2831cd9aaa84124bcdb1bd3012bd70a56108f899) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): notify render selectors only when their inputs can have changed

  Typing and moving the caret in large documents no longer pay a cost
  proportional to the block count. Previously every editor change
  re-ran an internal selector for every rendered block and span; in a
  document with thousands of blocks this made each keystroke and caret
  move noticeably sluggish. Rendered output is unchanged.

- [#2902](https://github.com/portabletext/editor/pull/2902) [`5dc3030`](https://github.com/portabletext/editor/commit/5dc3030a570710650e838cfcc375e3f0da392b0e) Thanks [@christianhg](https://github.com/christianhg)! - fix: repair an empty container when `select` resolves onto it

  A behavior that removes every block inside an editable container child (like the table plugin's rectangle clear on a cell) and then selects it used to leave the selection parked on the container itself, since the replacement empty block only gets minted when normalization runs later. Typing in that state silently dropped the first character. The `select` operation now repairs the container the way normalization would and resolves again, so the caret lands inside the repaired container and typing works immediately.

- [#2898](https://github.com/portabletext/editor/pull/2898) [`f242007`](https://github.com/portabletext/editor/commit/f2420072a74004239502da2413b45d200c1a8022) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep equivalent DOM selections intact during selection validation

  Sweeping a text selection across table cells could log "DOM range out of sync, validating selection" and collapse the selection mid-drag. The validator now recognizes when the browser's selection is an equivalent representation of the editor's selection and leaves it alone instead of rewriting it.

- [#2893](https://github.com/portabletext/editor/pull/2893) [`70c90d1`](https://github.com/portabletext/editor/commit/70c90d1db79f3272692012ea99a8e104b736a7f0) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): resolve the `unset` selection fallback's nearest spans without a document scan

  Backspacing through empty blocks, and any other edit that removes the
  node the selection sits in, no longer slows down with document size.
  Previously each such removal scanned the document from the start to
  find the nearest span; in large documents this made deleting empty
  lines feel sluggish (~267ms per backspace at 8,000 blocks, now ~20ms).

  One narrow behavioral fix rides along: when the removed node was
  addressed by a numeric path, the fallback previously moved the
  selection to the document's first span; it now moves it to the actual
  nearest span.

- Updated dependencies [[`a570ace`](https://github.com/portabletext/editor/commit/a570ace6563c12356eb50aa5e5671c257463376e)]:
  - @portabletext/markdown@1.4.3

## 7.9.0

### Minor Changes

- [#2879](https://github.com/portabletext/editor/pull/2879) [`e8b43db`](https://github.com/portabletext/editor/commit/e8b43db6f14358904a2a328dc17a01f011010ac5) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `getAnnotation` to `@portabletext/editor/traversal`

  `getAnnotation(snapshot, path)` resolves a path of the shape
  `[..., {_key: block}, 'markDefs', {_key: annotation}, ...]` to the
  annotation node on the enclosing text block. Annotations live in
  `markDefs` alongside `children` rather than inside the value tree, so
  they aren't reachable through `getNode`. The walker is schema-aware:
  a container whose own array field happens to be named `markDefs` does
  not resolve to an annotation.

### Patch Changes

- [#2880](https://github.com/portabletext/editor/pull/2880) [`50424f9`](https://github.com/portabletext/editor/commit/50424f921d2b6d484cec190b974c28b551ebc1e8) Thanks [@christianhg](https://github.com/christianhg)! - fix: stop `getNode` at sidecar field boundaries

  `getNode(snapshot, path)` walks a path through the editor value. When the path crossed into a sidecar field that isn't the node's structural child array — e.g. `[{_key: 'block1'}, 'markDefs', {_key: 'mark1'}]` digging into an annotation on a text block — the walker kept looking up keyed segments against the wrong child list. It silently returned `undefined` only because the markDef `_key` didn't happen to collide with a span `_key`; if it did, `getNode` would have returned the unrelated span.

  The walker now consults the field name produced by each `getNodeChildren` and only descends into a string segment that matches. Paths that try to dig past the sidecar boundary return `undefined` explicitly (use `getAnnotation` to resolve an annotation node). Paths that end on a trailing field name on a valid node continue to return the node with that name stripped from `entry.path`.

  The schema decides what's structural: a text block descends into `children`, a container descends into its configured `arrayField` — including `'markDefs'` if a consumer registers a container with that name, which the previous string-name behavior couldn't distinguish from a real annotation path.

- [#2876](https://github.com/portabletext/editor/pull/2876) [`24996df`](https://github.com/portabletext/editor/commit/24996df6b0471233a7adeeefbddda4a0965a1ae7) Thanks [@christianhg](https://github.com/christianhg)! - fix: return a path that identifies the node from `getNode`

  `getNode(snapshot, path)` follows a path through the editor value and returns the deepest node it reaches. When the input path ended on a field-name string — e.g. `[{_key: 'image1'}, 'caption']` pointing into a block object's primitive field — the walker still resolved to the block but returned the input path verbatim, including the trailing field name. The contract was lying: `entry.path` didn't identify `entry.node`, and `getNode(snapshot, entry.path)` round-tripped to a different shape than the input had implied.

  The walker now strips trailing field-name segments from the returned path. `getNode` always returns a path that resolves back to the same node — `getNode(snapshot, entry.path).node === entry.node`.

## 7.8.2

### Patch Changes

- [#2850](https://github.com/portabletext/editor/pull/2850) [`1fbedd4`](https://github.com/portabletext/editor/commit/1fbedd4bf013fcb76dbcfb36b3e8d9fa3e163f39) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): resolve block-index-map child indices via the map, not a linear scan

- [#2850](https://github.com/portabletext/editor/pull/2850) [`e71e642`](https://github.com/portabletext/editor/commit/e71e642956c6b6988416a02ddf71db2dc53a9483) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): scan each sibling group for duplicate keys once instead of per node

- [#2870](https://github.com/portabletext/editor/pull/2870) [`ed1845e`](https://github.com/portabletext/editor/commit/ed1845ef9c7075b58596405c62435de14389893e) Thanks [@christianhg](https://github.com/christianhg)! - fix: delete a range that spans only empty same-parent blocks

  Selecting across several empty blocks and pressing delete (or backspace) used to leave most of them behind. With two empty blocks the deletion was a silent no-op; with three or more, one block was removed and the rest stayed put. The user's selection extent was being silently dropped before the deletion ran.

  The range-unhang step that normally pulls a trailing offset-0 focus back to the end of the previous block's content treated empty blocks as a valid anchor too, which either collapsed the range onto itself or shrank it to skip the trailing blocks. It now only anchors at non-empty content, and leaves the range alone when the walked region is fully empty so the deletion runs across every selected block.

- [#2874](https://github.com/portabletext/editor/pull/2874) [`39f9c40`](https://github.com/portabletext/editor/commit/39f9c406b371ce546df0629f9abc684941245c3c) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.32.2

- [`cd56b64`](https://github.com/portabletext/editor/commit/cd56b641480a00125d098ff09472394aba631f13) Thanks [@christianhg](https://github.com/christianhg)! - fix: select a dragged inline object at its destination instead of the caret after it

  Dragging an inline object to a new position now leaves that object selected, the same as inserting one. Previously the caret was placed on the span immediately following the dropped object.

- [#2871](https://github.com/portabletext/editor/pull/2871) [`46593d5`](https://github.com/portabletext/editor/commit/46593d537ff9d4aa1ef7f3e0ab3333266c749bbb) Thanks [@christianhg](https://github.com/christianhg)! - fix: write a `text`-named field on an inline object during value sync

  An inline object with a custom field named `text` now picks up changes to that
  field when the editor receives an updated value. Previously the change was
  dropped: the editor reconciled the field as if it were span text, so the new
  value never reached the inline object even though the incoming value carried it.

## 7.8.1

### Patch Changes

- [#2859](https://github.com/portabletext/editor/pull/2859) [`8a84ef6`](https://github.com/portabletext/editor/commit/8a84ef66b97560d00884b63e41cc4d4dd5e90ce4) Thanks [@christianhg](https://github.com/christianhg)! - fix: gate span `data-child-*` on the pipeline, not container nesting

  Spans rendered through the new pipeline (a `defineX` text-block registration, or any descendant of a container) no longer emit the legacy `data-child-key`/`data-child-name`/`data-child-type` attributes. Previously they appeared on top-level spans even when the text block was rendered through a catch-all registration, inconsistent with `data-slate-*`, which the new pipeline already omitted. Spans in the legacy pipeline (no `defineX` registration) are unchanged and still carry them.

## 7.8.0

### Minor Changes

- [#2825](https://github.com/portabletext/editor/pull/2825) [`4c41139`](https://github.com/portabletext/editor/commit/4c41139245fe2e496465a6ef46bbcd70f1ef56c9) Thanks [@christianhg](https://github.com/christianhg)! - feat: drag a container by its chrome to drop the whole container

  **Drag and copy out of a container reflect what's inside.** Selecting an image inside a table cell drags just the image. With a draggable image (or other draggable child) inside a container, selecting across multiple sibling blocks and grabbing by that image drags those blocks, not the surrounding container. A nested code block grabbed by its chrome inside a table cell drags that code block, not the whole table.

  **Grabbing a container by its chrome drags the whole container.** When the drag originates on the container itself (not on its children), the serializer carries the container intact. Drops and pastes preserve the container when the destination accepts its type, and unwrap to accepted descendants when it doesn't.

  **Internal-move source-deletion follows the destination fit.** When the destination accepts the dragged blocks whole, the source is removed at the root path. When the destination unwraps them, the source is removed per inner block. No more empty container shells left behind after a move.

  **The drag pipeline no longer mutates `snapshot.context.selection`.** During a drag, the model selection stays where it was before `dragstart`. The drag selection lives on `event.position.selection` for the duration of the gesture, and on `event.originEvent.position.selection` through the serialize/deserialize boundary. If you had a behavior reading `editor.getSnapshot().context.selection` mid-drag to learn the dragged unit, read it from the event instead.

### Patch Changes

- [#2845](https://github.com/portabletext/editor/pull/2845) [`6958b15`](https://github.com/portabletext/editor/commit/6958b15f6aba430a65630b2a6aef4db2d6eeb79e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo

- [#2847](https://github.com/portabletext/editor/pull/2847) [`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update vitest to ^4.1.9

- [#2825](https://github.com/portabletext/editor/pull/2825) [`80c6a80`](https://github.com/portabletext/editor/commit/80c6a8032c0295109c2729b4b9426fc31da59aa5) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep the selection on a block after dropping it inside the editor

  After an internal drop, `validate-selection-machine` could overwrite the engine's just-updated model selection with a stale DOM selection when `toDOMRange` ran before React had committed the post-drop DOM. The caret would jump to the top of the editor instead of staying on the dropped block. The machine now skips overwriting the model selection in this race window.

- Updated dependencies [[`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645), [`e64adc8`](https://github.com/portabletext/editor/commit/e64adc84ec77e73ef39a3c20c0aea46200fe2a02), [`e8beb17`](https://github.com/portabletext/editor/commit/e8beb1732b3e1483d787ddddd419e145d7cae51d), [`01194f7`](https://github.com/portabletext/editor/commit/01194f78252045e13a3187e0fb5d1639a93bd4e8)]:
  - @portabletext/html@1.1.0
  - @portabletext/keyboard-shortcuts@2.1.3
  - @portabletext/markdown@1.4.2
  - @portabletext/patches@2.0.5
  - @portabletext/schema@2.2.2

## 7.7.0

### Minor Changes

- [#2833](https://github.com/portabletext/editor/pull/2833) [`b268769`](https://github.com/portabletext/editor/commit/b26876928247ef3357b3c238dc069e569289e555) Thanks [@christianhg](https://github.com/christianhg)! - feat: add a `batch` option to `editor.on` to coalesce event bursts

  `editor.on(type, listener, options)` now accepts `{batch}`:

  ```ts
  editor.on(
    'operation',
    (events) => recomputeFromSnapshot(editor.getSnapshot()),
    {
      batch: true,
    },
  )
  ```

  With `batch: true`, a synchronous burst of matching events coalesces into a
  single listener call on the next microtask, and the listener receives
  `Array<Event>`: every event of the burst, in delivery order, with nothing
  dropped. A single user action emits one event per underlying operation, so a
  listener that reacts per event runs O(operations) times (quadratic when it
  also scans the selection); coalescing collapses that burst to one call while
  still handing the listener every event, so it can both recompute once and
  inspect what happened (e.g. "did any structural operation occur?").

  The default (no `batch`, or `batch: false`) is unchanged: the listener runs
  synchronously for every event and receives a single `Event`.

### Patch Changes

- [#2842](https://github.com/portabletext/editor/pull/2842) [`38867cb`](https://github.com/portabletext/editor/commit/38867cb45f3c024cdb402a7caf98511121f88383) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): coalesce `editor.subscribe` notifications to one per microtask burst

  The editor's actor emits once per applied operation, so a single action that applies many operations (undoing a large delete, inserting many blocks) notified snapshot subscribers once per operation. `useEditorSelector` (and any `editor.subscribe` consumer) therefore re-ran its selector once per operation; a selector that scans the selection became O(operations × selection) and could freeze the main thread on a large undo.

  `editor.subscribe` now coalesces a synchronous burst of transitions into a single `next` with the settled snapshot on the next microtask, the same boundary the editor's render already coalesces to. `useEditorSelector` re-runs its selector once per burst instead of once per operation. The snapshot is cumulative, so the delivered value is unchanged; only intermediate per-operation states within a burst are skipped. A consumer that must observe every operation should use `editor.on('operation', ...)`.

- [#2828](https://github.com/portabletext/editor/pull/2828) [`cdf16f9`](https://github.com/portabletext/editor/commit/cdf16f909eea6fdff36a49265884324e9881eaab) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): remove blocks in a range back-to-front when deleting

  Deleting a selection that spans many blocks (such as select-all in a large
  document) no longer slows down quadratically with the number of blocks
  removed. The blocks between the endpoints are now removed from the back of
  the range forward, so the work scales linearly.

- [#2802](https://github.com/portabletext/editor/pull/2802) [`3aa6a39`](https://github.com/portabletext/editor/commit/3aa6a398534e71a01a9c711cbeb474eb815d4fdd) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): rebuild the list-index map lazily on read instead of per operation

  The map behind `data-list-index` on list items is now rebuilt once when the
  renderer reads it, rather than recomputed after every structural operation.
  Inserting or moving many blocks in one go no longer does per-block work that
  grows with document size, and the rendered index values are unchanged.

## 7.6.2

### Patch Changes

- [#2816](https://github.com/portabletext/editor/pull/2816) [`29091fe`](https://github.com/portabletext/editor/commit/29091fe7c4d11c5bfc2907d24d921c3a0206bf8a) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep `EngineString`/`TextString` uncompiled so the DOM-reconcile effect runs every render

  In builds that compile the editor with React Compiler, a browser edit that
  diverged from the model could leave a stray character in the rendered text
  while the document itself stayed correct (for example, typing immediately
  after toggling a decorator at a collapsed cursor). The rendered text now
  always matches the document again.

## 7.6.1

### Patch Changes

- Updated dependencies [[`95e2b8d`](https://github.com/portabletext/editor/commit/95e2b8d51525adf5ff16a2930aee569a6f05da8a)]:
  - @portabletext/schema@2.2.1
  - @portabletext/html@1.0.3
  - @portabletext/markdown@1.4.1

## 7.6.0

### Minor Changes

- [#2804](https://github.com/portabletext/editor/pull/2804) [`0768dc5`](https://github.com/portabletext/editor/commit/0768dc5ecff4a5ee90b58242f35a54ac3f6cfbb0) Thanks [@christianhg](https://github.com/christianhg)! - feat: export `getContainerChildren` from `@portabletext/editor/traversal`

  Adds `getContainerChildren` to `@portabletext/editor/traversal`. Given a
  node (and optionally its resolved parent container), it returns
  `{children, container}` when the node is a registered container and
  `undefined` for anything that is not (text blocks, spans, leaves,
  unregistered objects). `children` is the node's editable child array and
  `container` is the node's own container registration: read
  `container.field.name` for the path segment that reaches the children,
  and thread `container` back in as the parent when descending into them.
  It resolves in one step from a node already in hand, with no path
  re-walk, so recursive descent over containers stays linear in nesting
  depth.

### Patch Changes

- [#2811](https://github.com/portabletext/editor/pull/2811) [`2668d66`](https://github.com/portabletext/editor/commit/2668d66c7eb23bed7e4f5f6ad04ed6753f8a0d68) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update xstate to ^5.32.1

- [#2806](https://github.com/portabletext/editor/pull/2806) [`737d618`](https://github.com/portabletext/editor/commit/737d618ac78a3ae133701862861f03b9c39a3656) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): resolve `getChildren` segments via `blockIndexMap`

  `getChildren` now resolves keyed path segments through the editor's
  `blockIndexMap` (O(1)) with a linear-scan fallback, matching `getNode`,
  `getAncestors`, and `getSibling`. Behavior is unchanged; resolution is faster
  on wide sibling arrays and on repeated descents into the same subtree.

## 7.5.2

### Patch Changes

- [#2798](https://github.com/portabletext/editor/pull/2798) [`c98ddb6`](https://github.com/portabletext/editor/commit/c98ddb6a99829cd6fb14b4b84b65b0857699f0a1) Thanks [@christianhg](https://github.com/christianhg)! - fix: re-render only the block at the drop position while dragging

  Dragging a block in a large document no longer re-renders the whole editor on
  every pointer move. Only the block gaining or losing the drop indicator
  re-renders now, so drag latency stays flat as the document grows instead of
  scaling with the number of blocks.

## 7.5.1

### Patch Changes

- [#2795](https://github.com/portabletext/editor/pull/2795) [`68e1f0b`](https://github.com/portabletext/editor/commit/68e1f0b64e59c5923a8cd715cf4fbd59d16f011c) Thanks [@christianhg](https://github.com/christianhg)! - fix: select the inline object on dragstart instead of its text block

  Starting a drag on an inline object now drags only that inline object. Previously the entire enclosing text block was picked up and dragged instead.

## 7.5.0

### Minor Changes

- [#2769](https://github.com/portabletext/editor/pull/2769) [`5ee8bff`](https://github.com/portabletext/editor/commit/5ee8bffd81826885930b78c35144726fe36b7eb1) Thanks [@christianhg](https://github.com/christianhg)! - feat: extend `blockIndexMap` to every keyed node

  `blockIndexMap` now indexes every keyed node in the tree (root
  blocks, spans, inline objects, and nodes nested inside registered
  containers). Entries are keyed by the serialized full path from the
  document root.

  Sibling-navigation selectors (`getPreviousBlock`, `getNextBlock`,
  `getNextSpan`, `getPreviousSpan`, `getNextInlineObject`,
  `getPreviousInlineObject`) and behavior `getSibling` calls resolve
  in constant time at any depth.

  `.get`/`.has` still accept bare root-block `_key`s, so point lookups
  keep working unchanged. Code that iterates the map (or reads `.size`)
  will see the new serialized-path keys and an entry for every keyed
  node instead of root blocks only.

## 7.4.0

### Minor Changes

- [#2772](https://github.com/portabletext/editor/pull/2772) [`8ed6233`](https://github.com/portabletext/editor/commit/8ed623380c516add8851fedec26eba62edd13198) Thanks [@christianhg](https://github.com/christianhg)! - feat: subscribe to low-level editor operations via `editor.on('operation', ...)`

  Every change to the editor (local edits, remote patches, value sync, normalization, undo/redo) is expressed as a sequence of low-level operations. A new `@beta` event exposes the five document-changing ones (`insert`, `insert.text`, `remove.text`, `set`, `unset`) so derived state can be maintained incrementally in userland:

  ```ts
  editor.on('operation', (event) => {
    rebuildMyBlockIndex(editor.getSnapshot().context.value)
  })
  ```

  Operation events deliver synchronously after each operation applies, and, unlike `patch`/`mutation` events, are not held back while the editor is pristine or setting up, so value-sync and normalization operations are observable too. Selection movements are not emitted on this stream; subscribe to the `selection` event instead. Operations carry the engine's optional `inverse` (present when the engine needs the operation to be reversible; an `unset`'s inverse is how a consumer learns what was removed). The new `Operation` type is exported, and `EditorEmittedEvent` gains the `{type: 'operation'}` member (exhaustive switches over `event.type` gain a case).

## 7.3.4

### Patch Changes

- [#2777](https://github.com/portabletext/editor/pull/2777) [`9173892`](https://github.com/portabletext/editor/commit/91738928cf069ba7b6bf33bb60afea14de678af7) Thanks [@christianhg](https://github.com/christianhg)! - fix: a throwing `editor.on` listener no longer affects other listeners

  When a listener registered via `editor.on(...)` threw, it prevented the remaining listeners from receiving that event and propagated the error into the editor flow that emitted it — a throwing `patch` listener, for example, could interrupt the mutation batcher mid-flush. Listener errors are now contained per listener and reported via `console.error`; delivery to the other listeners continues, and the emitting flow is unaffected.

## 7.3.3

### Patch Changes

- [#2768](https://github.com/portabletext/editor/pull/2768) [`1e0d25d`](https://github.com/portabletext/editor/commit/1e0d25d2e909272298c80193f71b604dfde9d7ea) Thanks [@christianhg](https://github.com/christianhg)! - fix: key patch generation off the operation's own pre-apply value

  Patches emitted through `patch` and `mutation` events could be computed against a value that already included the edit when that edit triggered normalization, producing incorrect text diffs and unset payloads. Each operation's patches are now derived from the value exactly as it was before that operation applied.

## 7.3.2

### Patch Changes

- [#2757](https://github.com/portabletext/editor/pull/2757) [`c92beef`](https://github.com/portabletext/editor/commit/c92beefeb17631046ea1b5e04c3aa9c4274f520e) Thanks [@christianhg](https://github.com/christianhg)! - fix: apply `insertReplacementText` at the correct position inside iframes

  Accepting a suggestion from a browser extension like Grammarly now replaces the targeted word, even when the editor is mounted inside an iframe.

## 7.3.1

### Patch Changes

- [#2752](https://github.com/portabletext/editor/pull/2752) [`cfcb9ec`](https://github.com/portabletext/editor/commit/cfcb9ecf2b683bf7c71fb32daa63bbd1935a4d05) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow catch-all `defineX({type: '*'})` registrations across kinds

  A `defineTextBlock({type: '*'})` registration no longer blocks subsequent `defineBlockObject({type: '*'})` and `defineInlineObject({type: '*'})` registrations. The `'*'` sentinel is a kind-specific catch-all and is not subject to the cross-kind exclusivity that applies to real `_type` identifiers.

## 7.3.0

### Minor Changes

- [#2750](https://github.com/portabletext/editor/pull/2750) [`2b4d9a2`](https://github.com/portabletext/editor/commit/2b4d9a215dfaf2417afec3d9b097776e4637f331) Thanks [@christianhg](https://github.com/christianhg)! - feat: export `defineX` render-prop types

  Add public re-exports for the prop and render-function types of the
  `defineContainer` / `defineTextBlock` / `defineSpan` /
  `defineBlockObject` / `defineInlineObject` factories:
  `ContainerRenderProps`, `ContainerRender`, `TextBlockRenderProps`,
  `TextBlockRender`, `SpanRenderProps`, `SpanRender`,
  `BlockObjectRenderProps`, `BlockObjectRender`, `InlineObjectRenderProps`,
  `InlineObjectRender`. Consumers writing custom node renders no longer
  need to derive these via `Parameters<NonNullable<...>>` inference.

## 7.2.0

### Minor Changes

- [#2738](https://github.com/portabletext/editor/pull/2738) [`e0ee0f6`](https://github.com/portabletext/editor/commit/e0ee0f68ae8936bca7a158c2828c9b17ba468ec2) Thanks [@christianhg](https://github.com/christianhg)! - feat: catch-all node registration via `'*'` for `defineBlockObject`, `defineInlineObject`, `defineTextBlock`, and `defineSpan`

  Pass `type: '*'` to register a render callback that handles any `_type` that has no specific registration. A single `defineBlockObject({type: '*', render})` plays the role of the legacy `renderBlock` callback; `defineTextBlock({type: '*', render})` plays the same role for text blocks; `defineInlineObject({type: '*', render})` and `defineSpan({type: '*', render})` mirror `renderChild`.

  Resolution order (most specific wins):
  1. Positional registration for the exact `_type` (inside a container's `of`)
  2. Positional `'*'` (inside a container's `of`)
  3. Global registration for the exact `_type`
  4. Global `'*'`
  5. Engine default

  `defineContainer` does not accept `'*'` — a container is a structural commitment that the editor needs to know about up front. Trying to do so is a compile-time error.

- [#2733](https://github.com/portabletext/editor/pull/2733) [`5c183b3`](https://github.com/portabletext/editor/commit/5c183b39b1482d0a83b0b9f98ebe99186560d511) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `comparePoints` traversal util

- [#2731](https://github.com/portabletext/editor/pull/2731) [`ae60599`](https://github.com/portabletext/editor/commit/ae60599a6eb8514af2c80240f029688dc08bcfc0) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `pathContains` traversal util

- [#2733](https://github.com/portabletext/editor/pull/2733) [`6540641`](https://github.com/portabletext/editor/commit/65406416e151044913784a11f7a0567e82be48fe) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `rangeIntersects` traversal util

### Patch Changes

- [#2745](https://github.com/portabletext/editor/pull/2745) [`f4f2a73`](https://github.com/portabletext/editor/commit/f4f2a73666923dba62f0f8e88f87df956fe655b5) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update xstate to ^5.32.0

- [#2727](https://github.com/portabletext/editor/pull/2727) [`3229002`](https://github.com/portabletext/editor/commit/32290029c7e5eed4b8c96833b21181937efcf2a4) Thanks [@christianhg](https://github.com/christianhg)! - fix: `getMarkState` returns marks for selections inside containers

- [#2735](https://github.com/portabletext/editor/pull/2735) [`0fb1f28`](https://github.com/portabletext/editor/commit/0fb1f285fdd54ad9e67a9411829dfa2da283390c) Thanks [@christianhg](https://github.com/christianhg)! - fix: capture inverse data for locally-applied `set` and `unset` operations so they can be undone

- [#2747](https://github.com/portabletext/editor/pull/2747) [`ceb179f`](https://github.com/portabletext/editor/commit/ceb179f16e3a218e4e86b05331ab4593d9133602) Thanks [@christianhg](https://github.com/christianhg)! - fix: merge consecutive text operations across forward-only behavior undo step boundary

- [#2739](https://github.com/portabletext/editor/pull/2739) [`492fb7d`](https://github.com/portabletext/editor/commit/492fb7dd390409d4267833ce5f86356a59e38c90) Thanks [@christianhg](https://github.com/christianhg)! - fix: skip no-op operations from history capture

- Updated dependencies [[`010f182`](https://github.com/portabletext/editor/commit/010f1820c0af8a4f613394eefe3169c11e486a43), [`409a970`](https://github.com/portabletext/editor/commit/409a97041a37bc0214f3475554b834a16d92866a), [`7b961d4`](https://github.com/portabletext/editor/commit/7b961d40cda88ea3a65380ae6dd18562503f32a4)]:
  - @portabletext/markdown@1.4.0

## 7.1.1

### Patch Changes

- [#2724](https://github.com/portabletext/editor/pull/2724) [`4121c36`](https://github.com/portabletext/editor/commit/4121c365871569f7ca0afe54e8400534be54b8e7) Thanks [@christianhg](https://github.com/christianhg)! - fix: export `Path`

## 7.1.0

### Minor Changes

- [#2718](https://github.com/portabletext/editor/pull/2718) [`8ef89bd`](https://github.com/portabletext/editor/commit/8ef89bd074ebcc0484183d69458e5c16bee1398f) Thanks [@christianhg](https://github.com/christianhg)! - feat: tighten `@portabletext/editor/traversal` API

## 7.0.6

### Patch Changes

- [#2717](https://github.com/portabletext/editor/pull/2717) [`f0a46d1`](https://github.com/portabletext/editor/commit/f0a46d1362395ff2d10b07c12577212ce5946086) Thanks [@christianhg](https://github.com/christianhg)! - fix: stop `useEditorSelector` from triggering `Maximum update depth exceeded`

## 7.0.5

### Patch Changes

- [#2707](https://github.com/portabletext/editor/pull/2707) [`e0e974e`](https://github.com/portabletext/editor/commit/e0e974e2ece2590dfd7c7fa908d25290300899fc) Thanks [@christianhg](https://github.com/christianhg)! - fix: seed positional context at `collectDescendantPaths` entry points

## 7.0.4

### Patch Changes

- [#2703](https://github.com/portabletext/editor/pull/2703) [`eb0b234`](https://github.com/portabletext/editor/commit/eb0b234ac1c16ebf89ae0253d02d0845f3d9224d) Thanks [@christianhg](https://github.com/christianhg)! - fix: emit `'selection'` only when the selection actually moves

  The `'selection'` event is now emitted only when an operation changes the
  caret's anchor, focus, or direction. Previously, internal sync paths could
  trigger redundant emits even when the selection was unchanged - for example,
  when remote patches arrived for a different part of the value, or when the
  sync machine re-ran on a value reference change.

  Consumers can keep using `'selection'` as a signal for both real caret
  movements and deliberate "active state changed" wake-ups (such as toggling a
  decorator on a collapsed caret), and will no longer see spurious events on
  unrelated value updates.

## 7.0.3

### Patch Changes

- [#2698](https://github.com/portabletext/editor/pull/2698) [`44d5d47`](https://github.com/portabletext/editor/commit/44d5d471ecb95373a7c06d476dd72b5756ad1ba0) Thanks [@christianhg](https://github.com/christianhg)! - fix: dedupe `'selection'` emissions by semantic equality

  `'selection'` events could fire twice in a row with the same anchor, focus, and direction when an internal selection reference changed without the caret actually moving (for example after applying a remote patch on the span the caret is inside). Consumers wiring `'selection'` to focus state would race against their own caret-driven UI. The guard now compares the selection by value.

- [#2696](https://github.com/portabletext/editor/pull/2696) [`6ed97e9`](https://github.com/portabletext/editor/commit/6ed97e98b1e6900ad8c48daf7e4c4f265d86bf1d) Thanks [@christianhg](https://github.com/christianhg)! - fix: guard `move.block` against destination paths that resolve to the origin

  Previously, sending `move.block` with `at` and `to` resolving to the same block decomposed into an `unset` followed by an `insert` against a path that no longer resolved, throwing inside the apply layer. The operation pipeline swallowed the throw with `console.error` while leaving the partial state (the unset block was gone) committed, so the source block was eaten.

  `move.block` is now decomposed at the behavior layer into an abstract behavior that raises `unset` and `insert` in one batch. The same-resolved-path case short-circuits in the behavior's guard, so no apply ever runs. The operation handler is gone.

  `move.block up` and `move.block down` keep restoring the pre-move selection themselves, so consumer-visible behavior for those events is unchanged.

- Updated dependencies [[`491d5ff`](https://github.com/portabletext/editor/commit/491d5ffedbbce814967289af44010fdd7ca017f7), [`8247ec5`](https://github.com/portabletext/editor/commit/8247ec551022d4ae077c40aff475f16533b9ac12)]:
  - @portabletext/markdown@1.3.2

## 7.0.2

### Patch Changes

- Updated dependencies [[`c440b2f`](https://github.com/portabletext/editor/commit/c440b2f09fa466d7c18971e71c1010c08edc7bb5)]:
  - @portabletext/markdown@1.3.1

## 7.0.1

### Patch Changes

- [#2689](https://github.com/portabletext/editor/pull/2689) [`fdedf2d`](https://github.com/portabletext/editor/commit/fdedf2da4820dc403868fb3027d5945c92ca8a88) Thanks [@christianhg](https://github.com/christianhg)! - fix: backspace before a container lands the caret at the end of the container's content, not at its start

## 7.0.0

### Major Changes

- [#2594](https://github.com/portabletext/editor/pull/2594) [`750f5f4`](https://github.com/portabletext/editor/commit/750f5f49f3c985d55a186ade1ca41e2fa6a1d31e) Thanks [@christianhg](https://github.com/christianhg)! - feat!: tighten and adjust block-offset utilities

  `blockOffsetToSpanSelectionPoint`, `spanSelectionPointToBlockOffset`, `blockOffsetsToSelection`, and `childSelectionPointToBlockOffset` now take a `snapshot` argument and resolve through container-nested text blocks at any depth. Pass the editor snapshot directly instead of a `context` object.

  `blockOffsetToBlockSelectionPoint`, `blockOffsetToSelectionPoint`, and `selectionPointToBlockOffset` are no longer part of the public API. They had no external consumers and only existed to feed the public utilities listed above.

- [#2612](https://github.com/portabletext/editor/pull/2612) [`7d499a0`](https://github.com/portabletext/editor/commit/7d499a035758fbe730457908eab3e4089bc71d37) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `splitTextBlock`

  The `splitTextBlock` utility constructed selection points from a block alone, hardcoding two-segment paths (`[{_key: block._key}, 'children', {_key: child._key}]`). Inside containers like callouts or table cells, those points didn't address the right nodes, so the function was unsafe to use anywhere except the document root. There were no internal callers and no clean way to fix the signature without taking a full path, so the utility is removed. Consumers who need to split a block into a before/after pair can compose `sliceBlocks` (or call `sliceTextBlock` internally) at the path they actually have.

- [#2536](https://github.com/portabletext/editor/pull/2536) [`6d7f965`](https://github.com/portabletext/editor/commit/6d7f9655019a4b7e225363a012310feec1c33c34) Thanks [@christianhg](https://github.com/christianhg)! - fix!: widen `BlockPath`, `ChildPath`, and `AnnotationPath` to `Path`

  These three types are now aliases for `Path`, the general recursive path type, so blocks, children, and annotations can live inside editable containers at any depth. The widening cascades into every event whose `at` field accepted one of the narrow aliases (`block.set`, `block.unset`, `child.set`, `child.unset`, `delete.block`, `delete.child`, `annotation.set`, `move.block`, `move.block up`, `move.block down`, `select.block`) and into selector return types that previously declared a narrow tuple or alias (`getNextSpan`, `getPreviousSpan`, `getSelectedTextBlocks`). Consumers that destructured positional segments (e.g. `path[0]._key`) must use `path.at(-1)` for a `BlockPath` (the block key sits at the end) or `path.at(-3)` for an `AnnotationPath`, each with a `KeyedSegment` guard, or reach for traversal utilities.

### Minor Changes

- [#2665](https://github.com/portabletext/editor/pull/2665) [`3a3bb24`](https://github.com/portabletext/editor/commit/3a3bb2467fb459fa506744c56f3a62bca78388c5) Thanks [@christianhg](https://github.com/christianhg)! - feat: `getFragment` selector returns the smallest top-level-valid fragment covering the selection

  A selection inside a single table cell used to put the entire table on the clipboard. A selection inside a callout used to put the callout envelope on the clipboard too. Every register clipboard converter (`application/x-portable-text`, `text/html`, `text/markdown`, `text/plain`) and the public `editor.getFragment()` method walked the value top-down and preserved the full ancestor envelope around the selection.

  A new public selector, `getFragment`, returns the smallest top-level-valid fragment covering the selection as `Array<{node: PortableTextBlock; path: BlockPath}>`. Each entry pairs a block with its full keyed path in the editor's value. The path is what the drag-preview pipeline uses to resolve DOM nodes, and what custom consumers can use for source attribution or analytics.
  - Selection inside one text block returns just that block, sliced to the selected portion.
  - Selection inside a container whose child field accepts top-level types (a callout's `content`, a table cell's `content`) returns the container's children directly; the envelope is dropped.
  - Selection spanning structural children whose types aren't valid at the top level (e.g. across two cells in one row) walks upward through ancestors until the contents fit at the top level, and wraps minimally.
  - Selection across siblings at the editor root continues to return those siblings, with boundary blocks recursively sliced. This case is unchanged.

  The four register clipboard converters and `editor.getFragment()` now use `getFragment` internally. Custom converters and any external consumer that needs the clipboard-shaped view of the current selection can compose the same selector instead of re-deriving it from `getSelectedValue`.

  `getSelectedValue` is unchanged - it still returns the full envelope. JSDoc on both selectors cross-link the relationship.

- [#2542](https://github.com/portabletext/editor/pull/2542) [`be355f4`](https://github.com/portabletext/editor/commit/be355f49600bb7dd5e01a0b3a88ae6ac21693212) Thanks [@christianhg](https://github.com/christianhg)! - feat: make selectors container-aware

  Selectors that previously used `blockIndexMap` to resolve paths at the root level now compose node-traversal primitives so they resolve at any container depth. Selection points and paths inside editable containers are handled the same way as root-level points: a path inside a callout's text block, a code-block's line, or a table cell now flows through every selector without special casing.

  Selectors covered: `getActiveAnnotations`, `getActiveDecorators`, `getAnchorBlock`, `getAnchorChild`, `getAnchorSpan`, `getAnchorTextBlock`, `getFirstBlock`, `getFocusBlock`, `getFocusBlockObject`, `getFocusChild`, `getFocusInlineObject`, `getFocusListBlock`, `getFocusSpan`, `getFocusTextBlock`, `getLastBlock`, `getMarkState`, `getNextBlock`, `getNextInlineObject`, `getNextInlineObjects`, `getNextSpan`, `getPreviousBlock`, `getPreviousInlineObject`, `getPreviousInlineObjects`, `getPreviousSpan`, `getSelectedChildren`, `getSelectedSpans`, `getSelectionEndBlock`, `getSelectionEndChild`, `getSelectionStartBlock`, `getSelectionStartChild`, `getSelectionText`, `getTextAfter`, `getTextBefore`, `isOverlappingSelection`.

- [#2610](https://github.com/portabletext/editor/pull/2610) [`4c80f1b`](https://github.com/portabletext/editor/commit/4c80f1b9d0c0e92d93971f64e00a8cca61edc0ea) Thanks [@christianhg](https://github.com/christianhg)! - feat: pass `focused`, `selected`, and `path` to `defineContainer` render

  The render callback registered via `defineContainer` now receives `focused`, `selected`, and `path` props alongside the existing `attributes`, `children`, and `node`.

  `focused` is `true` when the container is the innermost container that holds the caret. `selected` is `true` when the container is in the path of any leaf in the selection range. It cascades up the ancestor chain. `path` is the container's keyed path.

- [#2536](https://github.com/portabletext/editor/pull/2536) [`27aff19`](https://github.com/portabletext/editor/commit/27aff19b6d14f49eee24f5d8419e786a972375c4) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `containers` to editor context

  `EditorContext.containers` (`@alpha`) is a `ReadonlyMap<string, RegisteredContainer>` of registered editable containers, keyed by bare `_type` (e.g. `'callout'`, `'table'`). Each value carries `{type, field, of?}` - the resolved child field plus any positional `of` registrations declared on the parent. The render callback is engine-internal and not surfaced on the public view, so consumers asking "is this type a container?", "what is its child field?", or "does this parent declare a positional override at this child type?" see the data they need without reach into render-time concerns. Public exports include `Container`, `RegisteredContainer`, `RegisteredLeaf`, and `Containers`.

- [#2657](https://github.com/portabletext/editor/pull/2657) [`fe9f223`](https://github.com/portabletext/editor/commit/fe9f2232e3ea549dd1e95e0b481246a54d1fc7be) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `defineTextBlock` factory for global text block render

  A new `defineTextBlock({type: 'block', render})` factory registers a wrapper around the engine's default text block rendering. Register it through `NodePlugin` (see `register-node-api`).

  Nest `defineTextBlock` inside a parent container's `of` array for a positional override - text blocks at that position pick up the nested render, while text blocks elsewhere keep the global registration (or engine default).

  `defineTextBlock` opts into the new render pipeline: the consumer owns the outer wrapper element, and the block-level `renderStyle` / `renderListItem` / `renderBlock` props on `PortableTextEditable` do not compose under this registration. Span-level render props - `renderDecorator`, `renderAnnotation`, `renderPlaceholder` - keep working.

- [#2564](https://github.com/portabletext/editor/pull/2564) [`9a36b1e`](https://github.com/portabletext/editor/commit/9a36b1e61a55bb4018d6d2d612cc903a17e109d7) Thanks [@christianhg](https://github.com/christianhg)! - feat: unwrap empty editable containers on Backspace and Delete

  Pressing Backspace or Delete inside an empty editable container now unwraps the container so its empty inner block becomes a sibling at the container's parent level. The cursor follows the unwrapped block, so a second keystroke merges or deletes it like any ordinary empty text block.

  When the container's parent doesn't accept the inner block (a callout sitting alone in a table cell, for example), the unwrap walks up through structural ancestors, dissolving each level that holds only the chain on its way out, until it finds an ancestor whose parent's field accepts the payload. If no level accepts every type in the payload, or if the chain hits a non-lonely ancestor along the way, the keystroke is a no-op.

  The editor doesn't need to know what the container represents: code-blocks, callouts, fact-boxes, and table cells in single-cell rows all dissolve the same way once their content is empty.

- [#2584](https://github.com/portabletext/editor/pull/2584) [`345b52b`](https://github.com/portabletext/editor/commit/345b52b73135499575cc8ac3915ed5434989ee76) Thanks [@christianhg](https://github.com/christianhg)! - feat: editor is a Subscribable<EditorSnapshot>

  The editor now exposes `subscribe(observer)` directly, satisfying the React 18 external-store contract (`subscribe` + `getSnapshot`). `useEditorSelector(editor, selector, compare?)` forwards to `@xstate/react`'s `useSelector`, which itself wraps `useSyncExternalStoreWithSelector`. Consumers that want to bypass `@xstate/react` can pipe the editor into `useSyncExternalStore` directly.

  The runtime `_internal` field is gone. Selectors and hooks consume the editor object directly.

- [#2617](https://github.com/portabletext/editor/pull/2617) [`39b0534`](https://github.com/portabletext/editor/commit/39b05340c668e9a1681354bbfdcb60189422851c) Thanks [@christianhg](https://github.com/christianhg)! - feat: expose `@portabletext/editor/traversal` with `getPathSubSchema`

  Adds a new entry point for traversal helpers consumers can use to introspect the editor's runtime state. Initial export is `getPathSubSchema(snapshot, path)` (`@beta`), which returns the `Schema` view that applies at a given path. Inside a registered editable container, this is the sub-schema derived from the container's `of` declaration; everywhere else it is the root schema. Useful for building UI that reflects what's allowed at the current focus.

- [#2662](https://github.com/portabletext/editor/pull/2662) [`7ef0f16`](https://github.com/portabletext/editor/commit/7ef0f16f3dd73b327e5b3c75dbc3ae3ffdd4ddac) Thanks [@christianhg](https://github.com/christianhg)! - feat: expose snapshot traversal utilities from `@portabletext/editor/traversal`

  Expose a batch of node-traversal helpers as `@beta` for consumers writing plugins, behaviors, and selectors against an `EditorSnapshot`:
  - Node identity: `getNode`, `hasNode`, `getParent`, `getFirstChild`, `getLastChild`, `getText`
  - Ancestor and descendant walks: `getAncestor`, `getAncestors`, `getChildren`, `getEnclosingBlock`, `getLeaf`
  - Sibling walks: `getSibling`
  - Type predicates and narrowing: `isBlock`, `getBlock`, `isInline`, `isLeaf`, `getTextBlockNode`, `getSpanNode`

  These are the same traversal primitives the editor uses internally. Each takes a snapshot-shaped argument, so `editor.getSnapshot()` can be passed directly.

  The existing `getPathSubSchema` and `getUnionSchema` exports are unchanged.

- [#2617](https://github.com/portabletext/editor/pull/2617) [`c4eb27e`](https://github.com/portabletext/editor/commit/c4eb27e09173b8fa6618107cea5fb7ffd1c2b28f) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `getApplicableSchema` selector

  Returns the set of schema member names applicable at the current selection, grouped by category. Text-only categories (decorators, annotations, lists, styles) return the union across all selected text blocks - matching the underlying operations' per-block-filter semantics. Insertion categories (block objects, inline objects) return the focus block's sub-schema, since insertion happens at one point. Selection on a void block returns empty text-only sets and the focus block's insertion sets. No selection returns empty sets.

  Useful for gating toolbar buttons, slash-command items, command palettes, keyboard-shortcut hints, and other selection-aware UIs. Pair with `getUnionSchema` to render UI whose static surface is the schema's full reachable graph and whose enabled state reflects the current selection.

  The result is a fresh value on every call. `compareApplicableSchema` is exported alongside as a structural comparator suitable for the third argument of `useEditorSelector`.

- [#2617](https://github.com/portabletext/editor/pull/2617) [`3d78d55`](https://github.com/portabletext/editor/commit/3d78d55acd9f1771200a4f771f711b235cd287f8) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `getUnionSchema` to derive the schema reachable across all containers

  Returns a `Schema` containing every named decorator, annotation, list, style, block object and inline object declared anywhere in the editor's schema graph - the root schema merged with the sub-schema of every registered container, deduped by name. Useful for rendering a static toolbar whose buttons stay stable across selection moves while still reflecting everything the schema allows somewhere. Pair with `getPathSubSchema` (or a path-based intersection across a range) to determine which of the union's members are applicable at the current selection.

- [#2462](https://github.com/portabletext/editor/pull/2462) [`8ec6b97`](https://github.com/portabletext/editor/commit/8ec6b973bcb762474aa399c47a2a9f023477331e) Thanks [@christianhg](https://github.com/christianhg)! - feat: use keyed paths internally

  The editor now identifies nodes by their `_key` rather than their position in the tree. Paths emitted in patches, paths exposed through `getSnapshot`, and paths consumers receive in behavior events all use keyed segments (`{_key: 'k0'}`) instead of numeric indices. Paths stay stable across concurrent edits, which is a prerequisite for nested editable containers (callouts, tables, code-blocks) and aligns the editor's internal model with the Sanity patch protocol's keyed addressing.

- [#2665](https://github.com/portabletext/editor/pull/2665) [`87ff2dd`](https://github.com/portabletext/editor/commit/87ff2dd2045b33945e5d8a82bbb9b5ae0a345dfb) Thanks [@christianhg](https://github.com/christianhg)! - feat: paste fits the incoming payload to the destination schema

  Deserialized payloads used to be inserted unchanged. Pasting a `table` into a context that only accepts text blocks would silently no-op for the container block. The `deserialization.success → insert.blocks` handoff now reshapes the payload first: blocks whose `_type` is accepted at the destination are kept directly, container blocks whose `_type` is rejected are descended into for accepted descendants, and blocks that have no accepted descendants are dropped.

  Each clipboard or drop payload is fitted in one place; consumer behaviors don't need to repeat the work.

- [#2637](https://github.com/portabletext/editor/pull/2637) [`4daf9bf`](https://github.com/portabletext/editor/commit/4daf9bfe845b15dc9a65dbde0e69937465e9f399) Thanks [@christianhg](https://github.com/christianhg)! - feat: promote primitive operations as `@alpha` behavior events

  Five primitive events expose the apply-layer surface to plugins that need to express tree mutations the synthetic tier doesn't cover: `set`, `unset`, `insert`, `remove.text` are new, and `insert.text` evolves to accept optional `at` and `offset` (existing callers raising `{type: 'insert.text', text}` keep working). Plugins composing structural moves can now raise `[unset, insert]` directly instead of working around the synthetic shape.

- [#2677](https://github.com/portabletext/editor/pull/2677) [`aaf491d`](https://github.com/portabletext/editor/commit/aaf491d6b4ffd518f320cad81cb3beaa9f92222c) Thanks [@christianhg](https://github.com/christianhg)! - feat: redesign the registration API around `registerNode`

  The five `define*` factories now register through a single
  `editor.registerNode({node})` method (and a `<NodePlugin nodes={[...]}>`
  plugin component). `defineLeaf` is replaced by three category-specific
  factories that match the Portable Text data model: `defineSpan`,
  `defineBlockObject`, and `defineInlineObject`. `defineContainer` and
  `defineTextBlock` stay; `defineContainer({childField})` is renamed to
  `defineContainer({arrayField})`.

  ## Why

  `defineLeaf` lumped three data-model categories under one registration:
  spans, block-level objects, and inline objects. Authors had to know which
  they were registering implicitly via the schema. Three factories surface
  that distinction at the call site and let the engine type-check the
  consumer's intent. The single `registerNode` method collapses three
  previously-parallel registration surfaces, and the `{node}` wrapper
  keeps room for future registration-side properties without breaking the
  call site.

  ## Positional overrides and composition

  Every category can register globally (at the top level of
  `NodePlugin.nodes`) or positionally (nested in a parent's `of` array).
  The structural parent decides where the `of` lives:
  - A container's children are block content. `defineContainer.of` accepts
    `Container`, `TextBlock`, or `BlockObject` registrations.
  - A text block's children are inline content. `defineTextBlock.of`
    accepts `Span` or `InlineObject` registrations.

  Misplacing a kind (for example nesting `defineSpan` inside a container's
  `of`) is a TypeScript error.

  All five factories accept an optional `render` function. Omit
  it to fall through to the globally registered render (or the engine
  default if none is registered). Provide a function to override the
  render at this position. The function receives the same render props
  that come from the engine, plus a `renderDefault` callback that
  produces the engine default when invoked:

  ```tsx
  defineContainer({
    type: 'callout',
    arrayField: 'children',
    render: (props) => (
      <div className="callout-frame">{props.renderDefault(props)}</div>
    ),
  })
  ```

  `renderDefault` takes the same props shape the callback receives, so
  it can be invoked with modified props for fine-grained control. The
  return type is `ReactElement` - render functions must return an
  element. The pattern mirrors `renderDefault` on Sanity Studio's
  render APIs.

  ## Engine namespace and the new render pipeline

  `registerNode` opts a subtree into the new render pipeline. Inside the
  new pipeline the engine emits only `data-pt-*` attributes - the
  legacy `data-slate-*` attributes are stripped. The legacy pipeline
  keeps emitting both namespaces so existing consumers stay on the same
  DOM shape. Engine-internal DOM queries target `data-pt-*` so the
  engine itself is pipeline-agnostic; consumer CSS that targets the
  released v6 attributes (`.pt-block`, `.pt-inline-object`,
  `data-block-key`, `data-child-type`, and friends) keeps working
  unchanged in the legacy pipeline.

  The block-level legacy render hooks (`renderBlock`, `renderListItem`,
  `renderStyle`, `renderChild`) are suppressed inside new-pipeline
  subtrees - the registered render owns the position. The span/leaf-level
  hooks (`renderDecorator`, `renderAnnotation`, `renderPlaceholder`, and
  range decorations) keep firing in both pipelines because they wrap
  runs of styled text rather than emit pipeline-shaped wrappers.

  The engine-default `renderDefault` helpers for void block-objects and
  inline-objects mirror the legacy DOM contract. Block-objects keep the
  outer editable (Slate's void caret semantics need the spacer caret
  anchor) and put `contentEditable={false}` and `draggable={!readOnly}`
  together on the inner placeholder. Inline-objects auto-receive
  `contentEditable={false}` on the outer (engine-injected for inline
  voids) and put `draggable={!readOnly}` alone on the inner; the inner
  inherits non-editability through DOM `contentEditable` inheritance.

  A worked example: a `callout` container keeps the global text-block
  render but swaps the inline `mention` render inside it.

  ```tsx
  const callout = defineContainer({
    type: 'callout',
    arrayField: 'content',
    render: ({attributes, children}) => (
      <aside {...attributes}>{children}</aside>
    ),
    of: [
      defineTextBlock({
        type: 'block',
        // No `render` - keep the global text-block render here.
        of: [
          defineInlineObject({
            type: 'mention',
            render: ({attributes, children, node, readOnly}) => (
              <span {...attributes} className="mention-compact">
                {children}
                <span draggable={!readOnly}>
                  @{(node as {username?: string}).username}
                </span>
              </span>
            ),
          }),
        ],
      }),
    ],
  })
  ```

- [#2630](https://github.com/portabletext/editor/pull/2630) [`57ae20f`](https://github.com/portabletext/editor/commit/57ae20fbc67b4a41cb131b8a0cc22cbb657fd859) Thanks [@christianhg](https://github.com/christianhg)! - feat: resolve bare type references with cycle detection

  The schema resolver now follows bare `{type: 'X'}` references in container fields by looking up `X` in the ancestor walk chain first, then in `schema.blockObjects`. This means types declared inline by an ancestor are referenceable from descendants. That's necessary for self-referential schemas where the recursive type isn't at the schema root (e.g. a `list` declared inline inside a `callout`, with `list-item.content` referencing `list` again).

  Walks recursive schemas with ancestor-name cycle detection: walks one level past a self-reference and stops, so registrations like `defineContainer({type: 'list-item', childField: 'content', of: [{type: 'list', ...}]})` resolve without infinite candidate emission.

  Inline declarations use `{type: 'object', name: 'X', fields: [...]}` (Sanity-aligned).

- [#2479](https://github.com/portabletext/editor/pull/2479) [`3a75130`](https://github.com/portabletext/editor/commit/3a751303abb39a12f4f83b9d8fdbd738405a2ee3) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid internal editor selection conversion

  The editor used to keep two selection representations in sync: an internal Slate-style selection on `editor`, and a portable text selection on the snapshot. This release drops the internal conversion. Selectors and behaviors read the snapshot's selection directly. `editor.selection` is now the same shape consumers see through `getSnapshot`.

### Patch Changes

- [#2578](https://github.com/portabletext/editor/pull/2578) [`ba16137`](https://github.com/portabletext/editor/commit/ba1613704642dbdcc0b596d9195e45c6e9814a11) Thanks [@christianhg](https://github.com/christianhg)! - fix: render the zero-width character in void spacers on Android so DOM selection can anchor to them

  Tapping a block-object or inline-object on Android could land the caret somewhere other than where the user tapped. The void spacer next to each object node was rendered as an empty text node, leaving nothing for DOM selection to anchor to, so the browser retargeted the selection past the spacer. The spacer now renders the same zero-width character used elsewhere in the editor, giving the browser a stable anchor and matching iOS and desktop behavior.

- [#2600](https://github.com/portabletext/editor/pull/2600) [`8a91cd2`](https://github.com/portabletext/editor/commit/8a91cd261c27ee2ee5d1be66de55cb32e7cacb6b) Thanks [@christianhg](https://github.com/christianhg)! - fix: detect "at the beginning of block" at any depth

  `isAtTheBeginningOfBlock` read the focus child key from `path.at(2)` (root-only). When the selection focus pointed inside a container's text block, the lookup returned undefined and the function reported the caret was not at the start. Lists inside containers now toggle correctly when the caret is at the start of a block.

- [#2522](https://github.com/portabletext/editor/pull/2522) [`9ee7aed`](https://github.com/portabletext/editor/commit/9ee7aed618a22e34bf28638e9a50ba523b4db8ba) Thanks [@christianhg](https://github.com/christianhg)! - fix: let arrow keys and character delete navigate inside editable containers

  Arrow keys (left, right, up, down) and character delete (Backspace, Delete) used to skip over the inside of an editable container's content, jumping past it to the next root-level block. They now navigate through container content the same way they navigate through root-level content: arrow keys move character by character through every line, Backspace and Delete remove one character at a time.

- [#2520](https://github.com/portabletext/editor/pull/2520) [`63c123d`](https://github.com/portabletext/editor/commit/63c123d533fe97e1f6ad6ceceef44fea60ca7991) Thanks [@christianhg](https://github.com/christianhg)! - fix: emit `diffMatchPatch` patches when typing inside a container

  Typing inside an editable container emitted no `diffMatchPatch`, so the change was lost when consumers persisted patches instead of full document state. The typing pipeline now emits the same `diffMatchPatch` for in-container text that it emits for root-level text.

- [#2599](https://github.com/portabletext/editor/pull/2599) [`2053ff7`](https://github.com/portabletext/editor/commit/2053ff75a056f4ff69ae501acc6191c09337c9bc) Thanks [@christianhg](https://github.com/christianhg)! - fix: compare selection points at any depth

  `isPointBeforeSelection` and `isPointAfterSelection` returned the wrong answer for points inside a container's text block, because the underlying point comparison only walked the root segment of each path. Pickers and other consumers that ask whether a point is before or after the current selection (emoji picker, typeahead picker) now resolve correctly inside containers.

- [#2494](https://github.com/portabletext/editor/pull/2494) [`7d1ab61`](https://github.com/portabletext/editor/commit/7d1ab617fbdbd9b6c86d8976af0cf9163f4f6d5f) Thanks [@christianhg](https://github.com/christianhg)! - fix: make `diffMatchPatch` container-aware

  Incoming `diffMatchPatch` patches now resolve the target span at any depth using the full path, instead of assuming a root-level block with a `children` field at depth 2.

- [#2539](https://github.com/portabletext/editor/pull/2539) [`cfdc5c3`](https://github.com/portabletext/editor/commit/cfdc5c397a9091b05678527ac9520bcd262267a0) Thanks [@christianhg](https://github.com/christianhg)! - fix: make `getSelectedValue` and `getSelectedTextBlocks` container-aware

  These selectors now return the correct portable text slice when the selection sits inside, spans across, or fully covers an editable container. Copy/cut and any consumer that introspects the selected portion receives the full structure (container shells preserved, partial content trimmed) regardless of depth.

- [#2615](https://github.com/portabletext/editor/pull/2615) [`7ac3cdc`](https://github.com/portabletext/editor/commit/7ac3cdc1bef5c86c09bbc3320b23e085f71ec0b0) Thanks [@christianhg](https://github.com/christianhg)! - feat: escape an editable container when Enter is pressed on a trailing empty line with an empty previous sibling

  When the caret is on the last block of an editable container, that
  block is empty, and the previous block is also empty, pressing Enter
  removes the empty trailing block, removes the empty previous block,
  and inserts a fresh text block AFTER the container at the container's
  parent level. Mirrors the familiar "double-Enter to escape" affordance
  from rich-text editors elsewhere.

- [#2481](https://github.com/portabletext/editor/pull/2481) [`3201611`](https://github.com/portabletext/editor/commit/3201611d1af144cdf51f7df72f6783dcf7e034a4) Thanks [@christianhg](https://github.com/christianhg)! - feat: support container normalization

  Editable container content is now normalized the same way root-level content is: missing `_type` is restored, empty fields get a placeholder block, adjacent same-mark spans merge. Containers can no longer end up in invalid states from incoming patches or partial setup.

- [#2543](https://github.com/portabletext/editor/pull/2543) [`54f47c4`](https://github.com/portabletext/editor/commit/54f47c4661848595119414176787703d097fb23f) Thanks [@christianhg](https://github.com/christianhg)! - fix: unify range-delete across container boundaries

  Deleting a selection whose endpoints lie in different parents (root and inside a container, or two separate containers) now goes through the same range-delete primitive as same-parent deletes. The two paths used to disagree on which content survived; they now produce the same result modulo merge-on-delete (which only applies when both endpoints share a parent).

- [#2617](https://github.com/portabletext/editor/pull/2617) [`313428b`](https://github.com/portabletext/editor/commit/313428b35be15cb63681d29ec005593f69508c59) Thanks [@christianhg](https://github.com/christianhg)! - fix: skip out-of-scope blocks when computing active marks across containers

  When a selection spans both root text blocks and an editable container whose sub-schema does not declare a given decorator, style, or list, toggling that mark used to get stuck after the first toggle: the in-scope blocks would receive the mark, but the toolbar's "is active" check then voted with out-of-scope blocks too, so a second toggle could not clear the mark.

  The active-mark selectors now skip blocks and spans where the mark is out of scope, matching the rule already established for cross-container mark state: a mark is active when every in-scope position carries it. `block.set` likewise gates the `level` prop on the destination block's sub-schema, so cross-container range operations no longer attach list metadata to blocks that cannot carry list items.

- [#2566](https://github.com/portabletext/editor/pull/2566) [`7a1fc73`](https://github.com/portabletext/editor/commit/7a1fc738ca907ad479fadc97dca4fcffee766793) Thanks [@christianhg](https://github.com/christianhg)! - fix: cross-parent range delete also removes content between endpoints

  A cross-parent range delete (one endpoint inside an editable container, the other outside, or both endpoints in different containers) used to only trim partial text at each endpoint. Anything between the two endpoints survived: trailing blocks in the start container, leading blocks in the end container, and fully-covered siblings at the lowest common ancestor of the two branches.

  The cross-parent path now mirrors the same-parent cross-block path: it walks up from each endpoint's block to the branch root, dropping trailing or leading siblings at every level, drops blocks between the two branches at the LCA, then trims each endpoint's partial content. The two block shells stay in place, since they aren't siblings under a common parent and there's no cross-parent merge to perform.

  Containers that the selection enters or exits keep their shells by construction. For containers fully covered at the LCA, the editor checks whether the LCA's field accepts text blocks. When it does (root, callout content, code-block lines), the covered container is dropped as a unit. When it doesn't (table rows hold only cells; table holds only rows), the container's shell is preserved and its content is cleared in place. The clear is recursive: a fully-covered row keeps its cells as shells with each cell's content replaced by a single empty text block.

- [#2484](https://github.com/portabletext/editor/pull/2484) [`18876ca`](https://github.com/portabletext/editor/commit/18876caecca1f3e7c12d289e53d5665236888caf) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo

- [#2658](https://github.com/portabletext/editor/pull/2658) [`d128d51`](https://github.com/portabletext/editor/commit/d128d51e378e62c204ca8d2ed7b24ade6ccdf02a) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.31.1

- [#2491](https://github.com/portabletext/editor/pull/2491) [`56edded`](https://github.com/portabletext/editor/commit/56edded088ab9174e1002fc9701929ac6e2900a0) Thanks [@christianhg](https://github.com/christianhg)! - fix: resolve dirty path after `_key` unset

  When `_key` is unset on a node, the dirty path still references the old keyed segment which no longer resolves. The dirty path system now scans siblings for the keyless node and substitutes a numeric index.

- [#2561](https://github.com/portabletext/editor/pull/2561) [`84e000f`](https://github.com/portabletext/editor/commit/84e000f7cb272b0b2a35ed85a753e148acff5e7c) Thanks [@christianhg](https://github.com/christianhg)! - fix: refresh `internalDrag.origin` on every `dragstart`

  When `dragend` was missed after a successful drop (which happens consistently in some browser/layout combinations), the editor machine stayed in `dragging internally` and ignored subsequent `dragstart` events. Any later drop then read the previous gesture's drag origin while `dataTransfer` carried the new gesture's content, deleting the wrong block and duplicating the new one. `dragstart` now re-assigns `internalDrag.origin` even when the machine has not returned to `idle`.

- [#2665](https://github.com/portabletext/editor/pull/2665) [`0715971`](https://github.com/portabletext/editor/commit/07159710b3c7af7b59040a470f5b55ec0c8a8f34) Thanks [@christianhg](https://github.com/christianhg)! - fix: drag preview matches the dragged fragment

  Dragging an image inside a table cell used to lift the ghost element to the table because the underlying DOM lookup deduplicated to the highest ancestor in the selection range. The dragstart handler now derives the preview from the fragment that will land on the clipboard: it clones the DOM nodes that correspond to each top-level block of the fragment, so the ghost reflects what the consumer will receive on drop.

- [#2638](https://github.com/portabletext/editor/pull/2638) [`1b64415`](https://github.com/portabletext/editor/commit/1b64415cd2a13e3d96aed9f86b8101b2f1907d15) Thanks [@christianhg](https://github.com/christianhg)! - fix: match drop-position by full path so the indicator is unambiguous when a deep block shares a `_key` with a root-level sibling

- [#2619](https://github.com/portabletext/editor/pull/2619) [`cced43b`](https://github.com/portabletext/editor/commit/cced43bc73c7de85dc7b3a289f5b07d6cf3222be) Thanks [@christianhg](https://github.com/christianhg)! - fix: render containers with a clean data-pt-\* DOM and route the engine through it

- [#2596](https://github.com/portabletext/editor/pull/2596) [`2c6d3a7`](https://github.com/portabletext/editor/commit/2c6d3a7b09bdb04012f6165246a00f71acec1d4a) Thanks [@christianhg](https://github.com/christianhg)! - fix: identify the dragged or clicked block at any depth in `getEventPosition`

  The fallback that picks up the event's block when the DOM selection is missing or mismatched (introduced in #915 to align drag-handle events with the dragged block) read `eventPath.slice(0, 1)` for the block lookup, so an event fired on a text block inside a container resolved to the container's root segment instead of the inner block. Resolves the event's enclosing block via `getEnclosingBlock` so the fallback identifies the right block at any depth.

- [#2476](https://github.com/portabletext/editor/pull/2476) [`80a648a`](https://github.com/portabletext/editor/commit/80a648a2326a33bc03b0ada49403d0f6419ecd03) Thanks [@christianhg](https://github.com/christianhg)! - fix: make outgoing `set` patches depth-agnostic

  Outgoing `set` patches assumed the target was a root-level block. A `set` triggered inside an editable container (callout body, code-block line, table cell) emitted a patch with a path that didn't reach the actual node. The patch generator now emits the full path, so consumers receive correctly-targeted patches regardless of how deep the change occurred.

- [#2499](https://github.com/portabletext/editor/pull/2499) [`1206b17`](https://github.com/portabletext/editor/commit/1206b17a66a4611c55ba8b6750db8bdd4efd5c34) Thanks [@christianhg](https://github.com/christianhg)! - fix: preserve cursor offset inside editable containers

  Typing inside an editable container could move the cursor to the wrong offset after the keystroke applied. The selection-after-typing logic now uses the full path including container segments, so the cursor lands in the same position relative to the inserted text regardless of depth.

- [#2618](https://github.com/portabletext/editor/pull/2618) [`fc0d815`](https://github.com/portabletext/editor/commit/fc0d8151e909606a499b6c29dd1e46aa48c483cb) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove every container the range fully covers when deleting across containers

  Selecting an entire mix of editable and structural containers (e.g. a code-block, a callout and a table) and pressing Delete now removes all of them. Previously the operation removed the start and end shells but left any container fully covered between them in place.

- [#2593](https://github.com/portabletext/editor/pull/2593) [`19fdca2`](https://github.com/portabletext/editor/commit/19fdca2e16c359b6f199196c2fe51abdbd6a24b2) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove every container the range fully covers when deleting across containers

  A delete range that fully covers more than one editable container (Cmd+A across multiple code-blocks, or selecting all of two callouts) used to leave one or more containers behind. The cross-container range delete now walks up from each endpoint independently and removes every container the range fully covers, regardless of how many of them sit between the endpoints.

- [#2586](https://github.com/portabletext/editor/pull/2586) [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8) Thanks [@christianhg](https://github.com/christianhg)! - fix: use blockIndexMap for O(1) root-level path comparisons in getNodes

  Range traversal via `getNodes` was walking sibling arrays to compare
  root-level path positions. It now consults the editor's
  `blockIndexMap` for the root segment, turning that comparison from
  O(n) into O(1). Most visible on large documents where ranges or
  selections span many root-level blocks.

- [#2647](https://github.com/portabletext/editor/pull/2647) [`703e4a9`](https://github.com/portabletext/editor/commit/703e4a991f540b15ccdfbb0cab3d2d03d9298a0f) Thanks [@christianhg](https://github.com/christianhg)! - fix(editor): inline `globalScope` into `createGloballyScopedContext` and delete the dead `global-scope` helper

- [#2514](https://github.com/portabletext/editor/pull/2514) [`3a7f607`](https://github.com/portabletext/editor/commit/3a7f60728f8c97d9b31290c86114ed4a8d4b1f48) Thanks [@christianhg](https://github.com/christianhg)! - fix: make `insert.block` depth-agnostic

  `editor.send({type: 'insert.block', ...})` and the Enter key inside a container now insert the new block at the right depth: a new line in a code-block lands inside the code-block's lines, a new paragraph in a callout lands inside the callout's content, splitting the existing block in two when the caret sits in the middle.

- [#2588](https://github.com/portabletext/editor/pull/2588) [`c4bcc8a`](https://github.com/portabletext/editor/commit/c4bcc8a72b4276b74447928936ea83e8d93424aa) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep `insert.block` inside an editable container when the prior delete left it without text

  A behavior chain that deletes a container's content and then inserts a fresh block (slash-command paths, paste-replace, format-toggle on a fresh selection) used to drop the new block at the document root instead of inside the container, because the container's editable field had become empty between the two events. `insert.block` now detects "endBlock is a registered editable container with an empty editable field" and inserts the block as the container's first child.

- [#2648](https://github.com/portabletext/editor/pull/2648) [`1e93256`](https://github.com/portabletext/editor/commit/1e93256ca41f2d72cecb992ed2d871b8845c7b2c) Thanks [@christianhg](https://github.com/christianhg)! - fix: align `insert` operation with the patches spec for numeric-index paths

  When an `insert` patch's path ended in a numeric index, the apply layer treated the index as the absolute destination and ignored `position`. So `{type: 'insert', path: [2], position: 'after', items: [X]}` landed at index 2 instead of index 3, diverging from `@portabletext/patches` and the Sanity content-lake spec.

  This is reachable from the public `patches` event - a remote insert with `position: 'after'` on a numeric-index path now lands at the correct index.

- [#2576](https://github.com/portabletext/editor/pull/2576) [`ff3bc6f`](https://github.com/portabletext/editor/commit/ff3bc6ffef691922eb5656b2f672832789868b7c) Thanks [@christianhg](https://github.com/christianhg)! - fix: treat touching selections as overlapping

  Two selections that share a single point at one of their endpoints (collapsed-at-edge-of-expanded, expanded-touching-at-endpoint) are now considered overlapping for the purposes of `isOverlappingSelection`. The function is now a pure interval-overlap check. The drag-and-drop self-drop suppression that depended on the previous "touching is not overlapping" carve-out moved into the dnd behavior itself as a local helper, so the public selector's contract is consistent with mathematical overlap.

- [#2586](https://github.com/portabletext/editor/pull/2586) [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8) Thanks [@christianhg](https://github.com/christianhg)! - fix: introduce isVoidNode for container-aware void checks

  Adds an `isVoidNode` function that checks whether a node is a void
  (non-editable) object node. This replaces `isObjectNode` at call sites
  that treat object nodes as atomic/opaque, which is incorrect for
  editable containers. `isVoidNode` composes `isObjectNode` with
  `isEditableContainer` to distinguish void objects from containers with
  editable content. Behaviors and operations now correctly differentiate
  "this is a leaf, leave it alone" from "this is a container, traverse
  into it".

- [#2587](https://github.com/portabletext/editor/pull/2587) [`d97187d`](https://github.com/portabletext/editor/commit/d97187d4a99524298c1aefacf1330e5b6a2311ed) Thanks [@christianhg](https://github.com/christianhg)! - fix: do not unset editable containers when a delete range covers all of their text

  Selecting all the text inside an editable container (such as a fact-box or
  callout) and pressing Delete previously removed the container itself, since
  the range fully covered it. The container is now preserved with an empty
  placeholder block inside, matching what the user expects when emptying its
  contents. Structural containers like tables continue to be removed when the
  range covers them end-to-end.

- [#2590](https://github.com/portabletext/editor/pull/2590) [`395d017`](https://github.com/portabletext/editor/commit/395d0176f8c82453824699e67770693cf744b6bd) Thanks [@christianhg](https://github.com/christianhg)! - fix: preserve a text block's shell when delete covers all of its text and the block is registered with a custom render

  When a consumer registers a custom render for a text block inside a container (e.g. `defineTextBlock({type: 'block', render})` nested in a callout's `of` array), selecting all of its text and pressing Delete used to remove the text block entirely. The shell is now preserved with an empty placeholder span inside, matching the behavior for object-level editable containers and for plain text blocks.

- [#2586](https://github.com/portabletext/editor/pull/2586) [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8) Thanks [@christianhg](https://github.com/christianhg)! - fix: guard debug calls to avoid eager serialization

  The editor's debug logging was always serializing event payloads via
  `JSON.stringify` regardless of whether debug was enabled. For an insert
  of 1000 blocks that meant ~3000 redundant serializations per render
  cycle in production. Debug calls now serialize lazily so the cost is
  only paid when the relevant debug namespace is on.

- [#2491](https://github.com/portabletext/editor/pull/2491) [`f06e37d`](https://github.com/portabletext/editor/commit/f06e37d605aab6e4a5b2f81195528ed21273b487) Thanks [@christianhg](https://github.com/christianhg)! - fix: normalize missing `_type` on all nodes

  Previously only root-level blocks had `_type` restored. Now any node missing `_type` gets normalized: children of text blocks default to the span type, everything else defaults to the text block type.

- [#2621](https://github.com/portabletext/editor/pull/2621) [`add7f51`](https://github.com/portabletext/editor/commit/add7f5125489fe666aaabe6f79aad90e0f1d598d) Thanks [@christianhg](https://github.com/christianhg)! - fix: strip undefined fields when parsing block objects and inline objects

- [#2653](https://github.com/portabletext/editor/pull/2653) [`57cd552`](https://github.com/portabletext/editor/commit/57cd552813b3c4a14b47406fc4d8d341eca3ef18) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): O(D^2) -> O(D) for ancestor/path/lookup hot paths on deep nested data

  Several traversal primitives had quadratic-in-depth cost that compounded for deeply-nested data. Tab-indenting a list-item in a recursive list container to depth 20 went from over 5 seconds per indent to about 100ms.

  `getAncestors` now descends from the root once collecting each ancestor as it goes, instead of calling `getNode` per ancestor. `comparePathsInTree` (the document-order comparator used by range queries and dirty-path tracking) now descends both paths in a single pass instead of re-walking from the root at each level. `getSelectedTextBlocks`, `getSelectedBlocks` and `getSelectedChildren` short-circuit when the selection endpoints share the same enclosing block / root block / inline child, skipping the range walk when the selection doesn't actually cross the boundary.

- [#2491](https://github.com/portabletext/editor/pull/2491) [`b6816f3`](https://github.com/portabletext/editor/commit/b6816f3a595f9ae03c47196e566861c11c5e71ac) Thanks [@christianhg](https://github.com/christianhg)! - fix: replace `set_node` with primitive `set` and `unset` operations

  Replace the Slate `set_node` operation with two primitive operations: `set` and `unset`. Each targets a single property at a path like `[...nodePath, propertyName]` and carries its own inverse for undo. Because each operation maps 1:1 to a Sanity patch, the translation layer collapses.

- [#2597](https://github.com/portabletext/editor/pull/2597) [`a5833da`](https://github.com/portabletext/editor/commit/a5833dac088b9bea6f1de67114c4424bc2634c71) Thanks [@christianhg](https://github.com/christianhg)! - fix: render collapsed range decorations inside editable containers

  The collapsed-range branch in `range-decorations-machine.ts` matched a decoration's anchor block to the iterating node by reading `path.at(0)` (root-level segment) and `path.at(2)` (root-level child). When the decoration's anchor pointed inside a callout or other editable container, the comparison failed and the decoration never rendered. Resolves the enclosing block via `getEnclosingBlock` and reads the child segment from the path tail so collapsed range decorations work at any depth.

- [#2586](https://github.com/portabletext/editor/pull/2586) [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8) Thanks [@christianhg](https://github.com/christianhg)! - fix: read schema from editor instead of actor selector

  The render components were each subscribing to the editor's xstate
  machine to read the schema, even though the schema is effectively
  static for the lifetime of an editor. For an insert of 1000 blocks
  that meant ~3000 unnecessary subscriptions and corresponding
  notifications. The schema is now threaded as a prop from the top of
  the render tree so the inner components don't subscribe at all.

- [#2675](https://github.com/portabletext/editor/pull/2675) [`97f9710`](https://github.com/portabletext/editor/commit/97f97102c0249e2ff4c106fedd2a82183768f4f6) Thanks [@christianhg](https://github.com/christianhg)! - refactor: tighten the `data-pt-*` DOM attribute namespace for v7

  The `data-pt-*` attributes the editor renders have been audited and renamed in preparation for v7's freeze. The namespace is owned by the editor for its own DOM bridge and consumer-facing structural targets; consumer-shaped data goes through render callbacks, not the engine namespace.
  - `data-pt-block-type` → `data-pt-block` (values `"text"` | `"object"` | `"container"`)
  - `data-pt-child-type` → `data-pt-inline` (values `"span"` | `"object"`)
  - `data-pt-mark` → `data-pt-marks` (matches the `marks` field name on a span)
  - `data-pt-string` → `data-pt-text` (matches the Portable Text spec's "text" noun)
  - `data-pt-zero-width="z"` / `data-pt-zero-width="n"` → `data-pt-zero-width` boolean + `data-pt-line-break` boolean (cryptic single-character values replaced by descriptive boolean attributes)

  The naming rule going forward: `data-pt-X` is set when the element IS an X. Value is the kind discriminator when one exists; absent otherwise. `data-pt-path` remains the documented free-form data-carrier exception. Values use human-readable English words, never cryptic abbreviations.

  Consumer CSS or DOM queries targeting the old names need to update to the new names.

- [#2493](https://github.com/portabletext/editor/pull/2493) [`e365150`](https://github.com/portabletext/editor/commit/e36515014c70337c35ec167a03bed78710632304) Thanks [@christianhg](https://github.com/christianhg)! - fix: rename `insert_node` to `insert` and merge `remove_node` into `unset`

  The internal `insert_node` operation is now `insert`. The `remove_node` operation is merged into `unset`, where the path points to the node to remove (last segment is a keyed segment). Both `insert` and node-removal `unset` carry inverse data computed in the apply layer for undo support.

- [#2586](https://github.com/portabletext/editor/pull/2586) [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8) Thanks [@christianhg](https://github.com/christianhg)! - fix: use keyed paths in the rendering pipeline

  The rendering pipeline used numeric paths (`[0, 1, 2]`) which change
  when blocks are inserted or removed earlier in the document. That
  caused React's element memo to invalidate on every block render even
  when the block itself was unchanged. Keyed paths
  (`[{_key: 'k0'}, ...]`) are stable across sibling shifts so memoized
  elements are reused. Append and prepend of large numbers of blocks are
  materially faster.

- [#2617](https://github.com/portabletext/editor/pull/2617) [`18c4dcb`](https://github.com/portabletext/editor/commit/18c4dcbed4427aed1f9af4c1545d63e5b6ec6eac) Thanks [@christianhg](https://github.com/christianhg)! - fix: scope decorator, annotation, list, and style lookups to container sub-schema in core behaviors

  Behaviors that gate on what is "available" at the current focus now read from the applicable block sub-schema instead of the root schema. Mark-continuation on `insert.text`, focused-decorator partition on `insert.break`, the annotation-stripping guard on `delete.text`, and `list item.add` (which now applies per-block when the selection crosses sub-schemas instead of bailing globally) all consult the path's sub-schema. Decorator keyboard shortcuts (Cmd+B / Cmd+I / Cmd+U / Cmd+E) intercept whenever the decorator is declared anywhere in the editor's schema graph, and the underlying `decorator.add` operation filters spans against their own block's sub-schema - so a selection that crosses blocks where some declare the decorator and others don't applies the mark to the in-scope subset and skips the rest.

- [#2539](https://github.com/portabletext/editor/pull/2539) [`3f5f45e`](https://github.com/portabletext/editor/commit/3f5f45e3cc822e87a40edcb56402cb91a9dbe4d9) Thanks [@christianhg](https://github.com/christianhg)! - fix: make `getSelectedChildren` and `getSelectedSpans` container-aware

  These selectors now traverse selection ranges that enter or exit editable containers, returning every child or span the selection covers regardless of depth.

- [#2513](https://github.com/portabletext/editor/pull/2513) [`28c2eef`](https://github.com/portabletext/editor/commit/28c2eef89c94af6912194f684899b25717489e7a) Thanks [@christianhg](https://github.com/christianhg)! - fix: make selection state depth-agnostic

  The internal selection state machine now stores selection points as full paths instead of shallow block/child indices. Selection events fired by behaviors and operations carry the right path regardless of how deep the selection sits, so consumer-side selection observers see consistent values.

- [`b7554e0`](https://github.com/portabletext/editor/commit/b7554e00225a4007d81aa9ff070b8f793339de5b) Thanks [@christianhg](https://github.com/christianhg)! - fix: subscribe per-component to selection slices, not the whole `SelectionState`

  Every visible container, text block, block object, inline object and span used to read the full `SelectionState` from a single React context. When the selection moved (every keystroke), the context value reference changed and every consumer re-rendered, even when its per-component `focused`/`selected` status hadn't flipped. O(N) wrapper re-renders per keystroke where N is the number of visible blocks - the consumer's `render` callback fired for every block on every character typed.

  The provider now keeps a single computed `SelectionState` on an external store and exposes four per-slice hooks (`useIsFocusedContainer`, `useIsSelectedContainer`, `useIsFocusedLeaf`, `useIsSelectedLeaf`) that each subscribe to one boolean. A character typed into one block re-renders that block; siblings stay put. The provider keeps the only `editorActor.subscribe` for selection-state purposes. Consumer wrappers subscribe to a local `Set<() => void>`, not the actor, for their selection slice. Other actor reads (e.g. `readOnly`, registries) are unchanged.

- [#2586](https://github.com/portabletext/editor/pull/2586) [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8) Thanks [@christianhg](https://github.com/christianhg)! - fix: skip rebuilding index maps for nested operations

  The editor maintains a few internal index maps to speed up repeated
  queries against the value (notably an O(1) root-key lookup). They were
  being rebuilt eagerly for every operation, including operations
  targeting nodes deep inside containers where the root-level structure
  hadn't changed. Operations against deep paths now skip the rebuild,
  which removes most of the per-operation cost on container-heavy
  content.

- [#2585](https://github.com/portabletext/editor/pull/2585) [`1e7dbd3`](https://github.com/portabletext/editor/commit/1e7dbd3646e9d926b469121c2561e470ab7b31d4) Thanks [@christianhg](https://github.com/christianhg)! - fix: stabilize `getSnapshot` field references between calls

  `editor.getSnapshot()` returned a fresh shallow copy of the snapshot's selection and converters on every call, even when nothing had changed. Consumers using `useEditorSelector(editor, s => s.context.selection)` (or piping the editor through `useSyncExternalStoreWithSelector` directly) hit React's "infinite render loop" guard because every render saw a new reference. The snapshot now returns the live underlying references when the data hasn't changed, so equality checks short-circuit correctly.

- [#2491](https://github.com/portabletext/editor/pull/2491) [`1b305c2`](https://github.com/portabletext/editor/commit/1b305c26961eaf40ae8dbe8219188668bbd9d8ea) Thanks [@christianhg](https://github.com/christianhg)! - fix: strip reserved property guards from incoming patches

  `_key`, `_type`, `children`, and `text` were previously blocked from being set or unset via incoming patches. These guards are removed. The patch goes through and normalization restores valid state if needed.

- [#2661](https://github.com/portabletext/editor/pull/2661) [`bebcf8b`](https://github.com/portabletext/editor/commit/bebcf8b599e0f8ff73c95b0268c32d768504045f) Thanks [@christianhg](https://github.com/christianhg)! - fix: strip `data-slate-node` and emit `data-pt-block-type="text"` on text blocks rendered via `defineTextBlock` inside a container

  A text block registered via `defineTextBlock` and nested inside a container's `of` array was passing its `attributes` straight through to the consumer's `render` callback. Because `attributes` carries `data-slate-node="element"` from the underlying Slate layer, the consumer's outer wrapper element re-emitted that legacy attribute alongside the PT namespace.

  The container DOM contract is `data-pt-*` only - no `data-slate-*` leakage. The fix strips `data-slate-node` and injects `data-pt-block-type="text"` into the `attributes` handed to the text block's render callback, matching the behavior of the engine-default text-block branch inside containers.

- [#2525](https://github.com/portabletext/editor/pull/2525) [`fd73b6e`](https://github.com/portabletext/editor/commit/fd73b6e654fa101273caec75967ddf99cef1f089) Thanks [@christianhg](https://github.com/christianhg)! - fix: emit well-formed patches when undoing a merge

  Undoing a block merge could emit a patch with a path missing its container field segment. The patch then crashed downstream consumers that walked the path against the document tree (Studio's mutator threw `getAttribute only applies to plain objects`). The inverse-operation builder now uses canonical paths that include every field segment, so undo patches round-trip cleanly through any patch applier.

- [#2574](https://github.com/portabletext/editor/pull/2574) [`5b16936`](https://github.com/portabletext/editor/commit/5b16936601b397bd35c645dca1beacf36d4720f6) Thanks [@christianhg](https://github.com/christianhg)! - fix: delete container when selection hangs around it

  A selection that "hangs" past the end of a container (the focus point sits just past the container's last block) used to leave the container in place when the selection was deleted, even though the container had no remaining content. The unhang logic now treats editable containers the same way it treats void blocks: a hanging range over a container removes the container as a unit.

- [#2558](https://github.com/portabletext/editor/pull/2558) [`d6e55e3`](https://github.com/portabletext/editor/commit/d6e55e3e71742e20202c5ae68eadb70437857991) Thanks [@christianhg](https://github.com/christianhg)! - fix: unify delete primitives into `deleteRange` and `deleteCollapsed`

  Internal refactor that collapses three near-overlapping delete primitives (`deleteText`, `deleteRange`, `deleteExpandedRange`) into two entry points distinguished by input shape: `deleteRange` for explicit ranges and `deleteCollapsed` for collapsed cursors. The `deleteText`/`insertText` import cycle dissolves, `operation.delete` collapses from a 380-line bespoke body into pure dispatch, and four files are removed. Drops the gzipped bundle by ~2 KB.

- [#2571](https://github.com/portabletext/editor/pull/2571) [`54138bd`](https://github.com/portabletext/editor/commit/54138bd4295e6a8700cfa5becbb149aa97509452) Thanks [@christianhg](https://github.com/christianhg)! - fix: unset structural containers fully covered by a delete range

  When a delete range fully covers a structural container (a callout, a fact-box, a table), the container is now removed as a unit instead of having its content trimmed in place. The selection collapses to a single point at the start of the delete range, matching the behavior consumers expect from text-block ranges.

- [#2611](https://github.com/portabletext/editor/pull/2611) [`cfd6d48`](https://github.com/portabletext/editor/commit/cfd6d48e9c787844583395966ad27b8c062db1d3) Thanks [@christianhg](https://github.com/christianhg)! - fix: validate inserts against the schema at the path

  The editor enforces the schema as a contract for new data crossing into
  documents. `insert.block` and `insert.child` now validate against the
  schema that applies at the target path. Operations introducing types not
  declared in that schema have no effect.

  `child.set` with an unknown type also no longer logs an error; it noops.

  Previously, validation was strict only inside containers and permissive
  at the root — unknown decorators, annotations, and inline objects at the
  root were silently accepted. That asymmetry was a mistake. The schema is
  the contract for what's allowed where, applied uniformly to every write
  boundary regardless of depth.

  Existing document data is never modified by this enforcement. A document
  with content authored under an older or different schema continues to
  load and render unchanged. Schema validation is for new data crossing
  into the editor, not for cleaning up data already there.

- Updated dependencies [[`95609ac`](https://github.com/portabletext/editor/commit/95609ac8c40c9290ccf98983441da5a4c41c91ba), [`3209fbb`](https://github.com/portabletext/editor/commit/3209fbb65b169cc69a0b5496c4735fa52f414cdc), [`334a99d`](https://github.com/portabletext/editor/commit/334a99d0d9e97185f7eef88b3ea7e2ed0eaed23f), [`11822d0`](https://github.com/portabletext/editor/commit/11822d0339908d7f68b1469de181fcb5a1caad39), [`239e100`](https://github.com/portabletext/editor/commit/239e100b1760c0f20fdeefa659bd8c81c749d7a7), [`c6103e0`](https://github.com/portabletext/editor/commit/c6103e005a527c8e2717d9d8ad11da49cee9e942), [`fea850c`](https://github.com/portabletext/editor/commit/fea850c5feab41097dc65f92b56e48b765257559)]:
  - @portabletext/markdown@1.3.0
  - @portabletext/schema@2.2.0
  - @portabletext/html@1.0.2

## 6.6.2

### Patch Changes

- [#2466](https://github.com/portabletext/editor/pull/2466) [`2a3e039`](https://github.com/portabletext/editor/commit/2a3e03934d4715b8cb296c3ad81c0a2d104ab449) Thanks [@christianhg](https://github.com/christianhg)! - fix: preserve selection when editor loses focus

## 6.6.1

### Patch Changes

- [#2431](https://github.com/portabletext/editor/pull/2431) [`1f14d95`](https://github.com/portabletext/editor/commit/1f14d9503d129d96554b04efce3bf11c6175fd4e) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow unsetting `text` prop on spans

- [#2440](https://github.com/portabletext/editor/pull/2440) [`1883b7c`](https://github.com/portabletext/editor/commit/1883b7ccfc197d8f40ca965d4a5c8d5875001846) Thanks [@christianhg](https://github.com/christianhg)! - fix: simplify internal child normalisation logic

- [#2452](https://github.com/portabletext/editor/pull/2452) [`550ab67`](https://github.com/portabletext/editor/commit/550ab67d7030a6a2860221877a5c71f8553a58ae) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.30.0

- [#2455](https://github.com/portabletext/editor/pull/2455) [`ef6daba`](https://github.com/portabletext/editor/commit/ef6dabae69e60abe6c3a35f9716f63fc53b1f73c) Thanks [@christianhg](https://github.com/christianhg)! - fix: re-apply DOM selection after focus to prevent WebKit selection race

- [#2439](https://github.com/portabletext/editor/pull/2439) [`388ccd3`](https://github.com/portabletext/editor/commit/388ccd39a4d63df1dda2cc99aea741d0a98510ed) Thanks [@christianhg](https://github.com/christianhg)! - fix: clean up internal "inline node" checks

- [#2443](https://github.com/portabletext/editor/pull/2443) [`b849bc7`](https://github.com/portabletext/editor/commit/b849bc7120815fd8e3c9b8874371a6f34d21e374) Thanks [@christianhg](https://github.com/christianhg)! - fix: make unique key handling container-aware

- [#2444](https://github.com/portabletext/editor/pull/2444) [`69d82a3`](https://github.com/portabletext/editor/commit/69d82a3e34653b4b12f72a954f3d2e580838ccb2) Thanks [@christianhg](https://github.com/christianhg)! - fix: internal tree modification for nested editor content

- [#2444](https://github.com/portabletext/editor/pull/2444) [`0250fe0`](https://github.com/portabletext/editor/commit/0250fe0e6ff6f29e52fc15ceaa3e295c33430003) Thanks [@christianhg](https://github.com/christianhg)! - fix: internal normalization for nested editor content

- [#2434](https://github.com/portabletext/editor/pull/2434) [`6334c3a`](https://github.com/portabletext/editor/commit/6334c3a8b616cccc21f2be899b3d887af9442bd4) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow setting and unsetting `children` on text blocks

- [#2435](https://github.com/portabletext/editor/pull/2435) [`9ac3212`](https://github.com/portabletext/editor/commit/9ac3212c6d7e3c14461c3c5adef9254f69afa4c2) Thanks [@christianhg](https://github.com/christianhg)! - fix(deps): remove `@juggle/resize-observer`

  All modern browsers support `ResizeObserver`.

- [#2442](https://github.com/portabletext/editor/pull/2442) [`995adc6`](https://github.com/portabletext/editor/commit/995adc68d3351332c6c1f2bb82432a5e85bc6d38) Thanks [@christianhg](https://github.com/christianhg)! - fix: make schema normalization container-aware

- [#2453](https://github.com/portabletext/editor/pull/2453) [`0464f65`](https://github.com/portabletext/editor/commit/0464f65bb76403b1bce7cfaeaa4ceb09b6596e50) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): improve performance of bulk block insertions

## 6.6.0

### Minor Changes

- [#2387](https://github.com/portabletext/editor/pull/2387) [`055bdb1`](https://github.com/portabletext/editor/commit/055bdb160eb0b4e83e291ac3bf508ed6865747b8) Thanks [@christianhg](https://github.com/christianhg)! - feat: simplify internal DOM mapping

  Introduces a new `data-pt-path` attribute on editor DOM nodes to aid the mapping between the internal model and the DOM.

  Path attributes use serialized paths like `data-pt-path="[_key=="k0"].children[_key=="s1"]"` for a text block span.

- [#2398](https://github.com/portabletext/editor/pull/2398) [`041fef0`](https://github.com/portabletext/editor/commit/041fef01c7663317e7e13fc9197536c23822709f) Thanks [@christianhg](https://github.com/christianhg)! - feat: internal Portable Text-native node traversal

  Replaces the vendored Slate traversal system with schema-driven functions that resolve children on any node type, not just `.children`. The old system hardcoded `.children` as the only child field, which blocks first-class nesting where children will live in schema-defined fields like `rows`, `cells`, or `content`.

### Patch Changes

- [#2414](https://github.com/portabletext/editor/pull/2414) [`ff8220d`](https://github.com/portabletext/editor/commit/ff8220db49b8407664b06d840f3d20b393b0effd) Thanks [@christianhg](https://github.com/christianhg)! - fix: add proper internal check for leaf nodes

  Add an `isLeaf` predicate that correctly distinguishes between nodes that cannot have children and nodes that currently have no children. This replaces ad-hoc `isSpan || isObjectNode` checks in operations with a proper leaf node check that is aware of editable containers.

- [#2430](https://github.com/portabletext/editor/pull/2430) [`f1a6fb4`](https://github.com/portabletext/editor/commit/f1a6fb46291d862f385ebb0ecdacc712feed8d52) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow `set` patch to replace entire editor value

- [#2427](https://github.com/portabletext/editor/pull/2427) [`a8bdabb`](https://github.com/portabletext/editor/commit/a8bdabbb644bec953a29a52b4241a5d279399246) Thanks [@christianhg](https://github.com/christianhg)! - fix: inline `extractProps` into `applySplitNode`

- [#2421](https://github.com/portabletext/editor/pull/2421) [`b97146c`](https://github.com/portabletext/editor/commit/b97146ccf45cc6d51dbd6b4d0d86015fa2af8039) Thanks [@christianhg](https://github.com/christianhg)! - fix: use lax type guards for text block and span identification

- [#2429](https://github.com/portabletext/editor/pull/2429) [`4247d17`](https://github.com/portabletext/editor/commit/4247d174801ffac782906a4569de3536dd7e2079) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): reduce unnecessary memory allocations in editor hot path

- [#2420](https://github.com/portabletext/editor/pull/2420) [`56c20c3`](https://github.com/portabletext/editor/commit/56c20c34a7378e141126d5e63aded6e3b4d810da) Thanks [@christianhg](https://github.com/christianhg)! - fix: handle spans with missing text property during normalization and rendering

- [#2425](https://github.com/portabletext/editor/pull/2425) [`d1928a2`](https://github.com/portabletext/editor/commit/d1928a2661ef5319f3bf7602b03bf650f726f3f2) Thanks [@christianhg](https://github.com/christianhg)! - fix: move `text/plain` inherit-formatting to `deserialize.data`

  Consumer behaviors on `deserialize.data` can now override the default `text/plain` paste handling. Previously, the inherit-formatting logic ran on `deserialization.success`, which stripped structure from any blocks produced by consumer `deserialize.data` behaviors.

- Updated dependencies [[`251c51b`](https://github.com/portabletext/editor/commit/251c51b7a731dc5008798ea1f922e3d1ad2e11d5)]:
  - @portabletext/markdown@1.2.0

## 6.5.2

### Patch Changes

- Updated dependencies [[`99c5a4f`](https://github.com/portabletext/editor/commit/99c5a4f6f9515af6341b8947ec08d487735b72dc)]:
  - @portabletext/html@1.0.1

## 6.5.1

### Patch Changes

- [#2390](https://github.com/portabletext/editor/pull/2390) [`746bad3`](https://github.com/portabletext/editor/commit/746bad3e3199fa15cdd87c08396f120c01f4a3e8) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow `block.set` updating text block key

- [#2393](https://github.com/portabletext/editor/pull/2393) [`182af30`](https://github.com/portabletext/editor/commit/182af3025562c832d553c11badea49cd18665ad2) Thanks [@christianhg](https://github.com/christianhg)! - fix: issue with nested editors triggering history events in parent editor

## 6.5.0

### Minor Changes

- [#2381](https://github.com/portabletext/editor/pull/2381) [`a1992ab`](https://github.com/portabletext/editor/commit/a1992abed6f2a38486c9c9734949f0cc2ae97396) Thanks [@christianhg](https://github.com/christianhg)! - feat: make Slate internals Portable Text-native

### Patch Changes

- [#2388](https://github.com/portabletext/editor/pull/2388) [`cbccc01`](https://github.com/portabletext/editor/commit/cbccc0178f0eab4732424a579411a7e711786266) Thanks [@christianhg](https://github.com/christianhg)! - fix: simplify internal editor creation

- [#2389](https://github.com/portabletext/editor/pull/2389) [`3d026ee`](https://github.com/portabletext/editor/commit/3d026ee624e62970429199b9082b7a3bab7e26db) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal node->element WeakMap

- [#2388](https://github.com/portabletext/editor/pull/2388) [`d93fd9b`](https://github.com/portabletext/editor/commit/d93fd9b17fc1bbae0c70fe323537563e81944238) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal focus context

- [#2381](https://github.com/portabletext/editor/pull/2381) [`4e86fc3`](https://github.com/portabletext/editor/commit/4e86fc34824fe5e2c6eb78e6277475702f434c99) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove dead internal code paths

## 6.4.0

### Minor Changes

- [#2371](https://github.com/portabletext/editor/pull/2371) [`1d7b52e`](https://github.com/portabletext/editor/commit/1d7b52e7c86486545514b33bb9dee54efeeb266c) Thanks [@christianhg](https://github.com/christianhg)! - feat: untangle remaining internal Slate interfaces

### Patch Changes

- [#2376](https://github.com/portabletext/editor/pull/2376) [`e6815f7`](https://github.com/portabletext/editor/commit/e6815f794bbf282ad434b42992181db8c27eaa0c) Thanks [@christianhg](https://github.com/christianhg)! - fix: clean internal barrel over-exports

- [#2379](https://github.com/portabletext/editor/pull/2379) [`71f1d38`](https://github.com/portabletext/editor/commit/71f1d38465a8c5b4e4c79116dbb9c105855e48b6) Thanks [@christianhg](https://github.com/christianhg)! - fix: consolidate internal Slate directories

- [#2384](https://github.com/portabletext/editor/pull/2384) [`a698b0a`](https://github.com/portabletext/editor/commit/a698b0ae35f690ce31d4410d47e16698b1998cf4) Thanks [@christianhg](https://github.com/christianhg)! - fix: register synthetic text node in effect to survive React strict mode

- [#2377](https://github.com/portabletext/editor/pull/2377) [`c512b8b`](https://github.com/portabletext/editor/commit/c512b8bf4bd091afccedd535d93ebad9f383bacf) Thanks [@christianhg](https://github.com/christianhg)! - fix: move test-only utilities out of production code

- [#2374](https://github.com/portabletext/editor/pull/2374) [`61abd09`](https://github.com/portabletext/editor/commit/61abd09b56e76de97bc0617bc824087f4e5457a9) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove internal dead code exports

  Removed internal dead code exports with zero callers: `getBlockPath`, `getParent`, `OmitFirstArg`, `PropsCompare`, `PropsMerge`, `BaseNode`, `OriginalEditorFunctions`, and `@types/direction.d.ts`. None of these were part of the public API.

- [#2375](https://github.com/portabletext/editor/pull/2375) [`014c3b4`](https://github.com/portabletext/editor/commit/014c3b4656efcc75f81c3a27fc9a637cab91f12c) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unnecessary internal exports

- [#2380](https://github.com/portabletext/editor/pull/2380) [`19eb009`](https://github.com/portabletext/editor/commit/19eb009158853dae411e9f2bcd700381a1b62f9a) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal Slate code

- [#2378](https://github.com/portabletext/editor/pull/2378) [`9299613`](https://github.com/portabletext/editor/commit/9299613d8876cdd60c31fb0b71c3c84cb2548c6c) Thanks [@christianhg](https://github.com/christianhg)! - fix: simplify internal operation dispatch

## 6.3.2

### Patch Changes

- [#2366](https://github.com/portabletext/editor/pull/2366) [`b245c6e`](https://github.com/portabletext/editor/commit/b245c6e3b9dea50e3eab1f475df85d68bd4d0f94) Thanks [@christianhg](https://github.com/christianhg)! - fix: simplify internal `isEditor` check

- [#2366](https://github.com/portabletext/editor/pull/2366) [`dba286d`](https://github.com/portabletext/editor/commit/dba286de99fe63debc543fc354713dcf0b1fd0bf) Thanks [@christianhg](https://github.com/christianhg)! - fix: untangle internal `insertText` method

- [#2366](https://github.com/portabletext/editor/pull/2366) [`6e7ef87`](https://github.com/portabletext/editor/commit/6e7ef8735a7e4ce66866cc54ef8d21f8350ef1d6) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove internal `Transforms` interface

- [#2366](https://github.com/portabletext/editor/pull/2366) [`75dcbad`](https://github.com/portabletext/editor/commit/75dcbad57e7a220a9d8c0cb4d1581037a7134bab) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `delete` editor method

- [#2366](https://github.com/portabletext/editor/pull/2366) [`d5d8fc9`](https://github.com/portabletext/editor/commit/d5d8fc98ad4b8482e6724644bdfe4dcac2f71d5c) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `getFragment` method

- [#2370](https://github.com/portabletext/editor/pull/2370) [`a02e017`](https://github.com/portabletext/editor/commit/a02e017bf09a071caceea4648deee9becb311408) Thanks [@christianhg](https://github.com/christianhg)! - fix: untangle internal `Node` interface

- [#2366](https://github.com/portabletext/editor/pull/2366) [`d4068ce`](https://github.com/portabletext/editor/commit/d4068ceb273aec29a789c76d8706ce8e00ad9138) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `insertBreak` method

- [#2366](https://github.com/portabletext/editor/pull/2366) [`b89f7f2`](https://github.com/portabletext/editor/commit/b89f7f2b35893004afd77ceb27de4def9a8279ef) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal node interface wiring

- [#2366](https://github.com/portabletext/editor/pull/2366) [`a657b0d`](https://github.com/portabletext/editor/commit/a657b0d6c1061f13ec9c8c6229ff10201dc525a5) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `insert(Text)Data` methods

- [#2366](https://github.com/portabletext/editor/pull/2366) [`e6b2825`](https://github.com/portabletext/editor/commit/e6b28255d13404ace2ea12193d432f9a7da96748) Thanks [@christianhg](https://github.com/christianhg)! - fix: untangle internal editor methods

## 6.3.1

### Patch Changes

- [#2353](https://github.com/portabletext/editor/pull/2353) [`262b0bc`](https://github.com/portabletext/editor/commit/262b0bc01b35491b82700e63c5a98d6ddc4d9513) Thanks [@christianhg](https://github.com/christianhg)! - fix: ban `JSON.stringify`/`JSON.parse` and replace with safe alternatives

- [#2354](https://github.com/portabletext/editor/pull/2354) [`d992e30`](https://github.com/portabletext/editor/commit/d992e30c5d91876ae43b0d5d82caee3c48259595) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal serialization code

- [#2357](https://github.com/portabletext/editor/pull/2357) [`f06602e`](https://github.com/portabletext/editor/commit/f06602ea0e2d288c306230358e37e9fa8e7a9f5d) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove dead inner editable event handlers for clipboard and drag-and-drop

- [#2358](https://github.com/portabletext/editor/pull/2358) [`6a6ef2b`](https://github.com/portabletext/editor/commit/6a6ef2be1aa039de899a845f3a79f3e9958f51bc) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove redundant undo/redo hotkey handling from inner editable

## 6.3.0

### Minor Changes

- [#2348](https://github.com/portabletext/editor/pull/2348) [`58d4eb1`](https://github.com/portabletext/editor/commit/58d4eb11bf2f069acd10c4ef8ae2c1e87b57f75c) Thanks [@christianhg](https://github.com/christianhg)! - feat: remove unused internal chunking system from rendering layer

### Patch Changes

- [#2346](https://github.com/portabletext/editor/pull/2346) [`eb3c4ce`](https://github.com/portabletext/editor/commit/eb3c4cef6f14d5ec7fa0325e5f19c6191524d44c) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove internal compound operations completely

## 6.2.0

### Minor Changes

- [#2327](https://github.com/portabletext/editor/pull/2327) [`d312abd`](https://github.com/portabletext/editor/commit/d312abd5b07affa20b5defb2fe587a66394e0831) Thanks [@christianhg](https://github.com/christianhg)! - feat: make internal Slate operations patch-compliant

## 6.1.2

### Patch Changes

- [#2329](https://github.com/portabletext/editor/pull/2329) [`761233d`](https://github.com/portabletext/editor/commit/761233d7dc3493eebfb7fe8e0f841a382105b543) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal Slate code

## 6.1.1

### Patch Changes

- [#2243](https://github.com/portabletext/editor/pull/2243) [`626a8c4`](https://github.com/portabletext/editor/commit/626a8c4bfb0f739c3bdf1b4df3db42a38fd4ac90) Thanks [@christianhg](https://github.com/christianhg)! - fix: forward on insert.text breaks undo batching

## 6.1.0

### Minor Changes

- [#2279](https://github.com/portabletext/editor/pull/2279) [`919c976`](https://github.com/portabletext/editor/commit/919c97670fd1446dea189792639ea90d6a43cee0) Thanks [@christianhg](https://github.com/christianhg)! - feat: simplify internal tree representation to match Portable Text structure

### Patch Changes

- [#2279](https://github.com/portabletext/editor/pull/2279) [`a7cc971`](https://github.com/portabletext/editor/commit/a7cc9717e2438fcb461c7119136234f691fb9bbb) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `wrapNodes` transform

- [#2279](https://github.com/portabletext/editor/pull/2279) [`da1e5ff`](https://github.com/portabletext/editor/commit/da1e5ffd3a82f350aa4b6d30b21972d18cc16abd) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `setNodes` transform

- [#2279](https://github.com/portabletext/editor/pull/2279) [`67089e4`](https://github.com/portabletext/editor/commit/67089e4a9b38cb5711f050c47d0fb029a9d1a828) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal utils

- [#2279](https://github.com/portabletext/editor/pull/2279) [`1eb5078`](https://github.com/portabletext/editor/commit/1eb50782640e274fa085f8032d8643b0791198e0) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `liftNodes` transform

- [#2279](https://github.com/portabletext/editor/pull/2279) [`94ed1ea`](https://github.com/portabletext/editor/commit/94ed1ea6c4bd8d19fba2ac79abc95b5f5e756750) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal Slate utils/hooks

- [#2279](https://github.com/portabletext/editor/pull/2279) [`d1692de`](https://github.com/portabletext/editor/commit/d1692de11f086fd7e95f0799de295922b2244cf7) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `unwrapNodes` transform

- [#2279](https://github.com/portabletext/editor/pull/2279) [`e939322`](https://github.com/portabletext/editor/commit/e939322b1e087a6f927b4d6f82b9b02154c181b4) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `insertFragment` transform

- [#2279](https://github.com/portabletext/editor/pull/2279) [`82b41bf`](https://github.com/portabletext/editor/commit/82b41bf170355f24c4db501567b51bd89c8a71fc) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `unsetNodes` transform

- [#2279](https://github.com/portabletext/editor/pull/2279) [`92aafc5`](https://github.com/portabletext/editor/commit/92aafc59990627a56aff431214fecaffc60b9d96) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal `insertBreak` method

## 6.0.11

### Patch Changes

- [#2317](https://github.com/portabletext/editor/pull/2317) [`4f31f06`](https://github.com/portabletext/editor/commit/4f31f06917b216f25cff8a04a204e15a6750ab91) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal line utilities

## 6.0.10

### Patch Changes

- [#2314](https://github.com/portabletext/editor/pull/2314) [`eec5bfa`](https://github.com/portabletext/editor/commit/eec5bfab7d50cc25a9de27bf6f21a586701a8650) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow `insert.text` on inline objects

## 6.0.9

### Patch Changes

- [#2310](https://github.com/portabletext/editor/pull/2310) [`3149548`](https://github.com/portabletext/editor/commit/314954827b7c1df1d10b581dfe33c7ad175030ca) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/to-html to ^5.0.2

- [#2311](https://github.com/portabletext/editor/pull/2311) [`55ceaf2`](https://github.com/portabletext/editor/commit/55ceaf258948ad1dc9a2e41086821095f730ca25) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove stale custom block properties during value sync

  Custom properties on blocks (like `_map`) are now correctly removed when
  a value sync arrives without them. Previously, `updateBlock` only set
  properties present on the incoming block, leaving stale custom properties
  on the editor's tree.

## 6.0.8

### Patch Changes

- Updated dependencies [[`5031f18`](https://github.com/portabletext/editor/commit/5031f18f3d22f8acc5f4d39e6ea0db7b96d72553)]:
  - @portabletext/markdown@1.1.4

## 6.0.7

### Patch Changes

- [#2300](https://github.com/portabletext/editor/pull/2300) [`ef4fe18`](https://github.com/portabletext/editor/commit/ef4fe182bec3696d3b4588c7c44e4ed9c3f680fd) Thanks [@christianhg](https://github.com/christianhg)! - fix: use `@portabletext/html` for HTML deserialization

## 6.0.6

### Patch Changes

- Updated dependencies [[`5e3ded7`](https://github.com/portabletext/editor/commit/5e3ded76ba1b1407d1a673674fdf87d542ae8b9f)]:
  - @portabletext/block-tools@5.1.0

## 6.0.5

### Patch Changes

- [#2297](https://github.com/portabletext/editor/pull/2297) [`c90dd12`](https://github.com/portabletext/editor/commit/c90dd12039ddb2502f740a5e84ece54b32ea2008) Thanks [@christianhg](https://github.com/christianhg)! - fix: apply nested `unset` patches correctly on text blocks

## 6.0.4

### Patch Changes

- [#2292](https://github.com/portabletext/editor/pull/2292) [`e71f420`](https://github.com/portabletext/editor/commit/e71f420de68de7d99eaacee405c8eeaa7f983c35) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update xstate

## 6.0.3

### Patch Changes

- [#2278](https://github.com/portabletext/editor/pull/2278) [`08d7e56`](https://github.com/portabletext/editor/commit/08d7e56e0623ddfde4af4f827af09f19deabe44d) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove internal `undo()/redo()` calls

- [#2285](https://github.com/portabletext/editor/pull/2285) [`bfa7feb`](https://github.com/portabletext/editor/commit/bfa7feb46aca3e9ef5fcd8f35a87177a2f75816d) Thanks [@christianhg](https://github.com/christianhg)! - fix: restore void guard for `insert.text` operation

  Typing while a block object is selected no longer causes a console error. The `insert.text` operation now correctly skips void and read-only elements.

- Updated dependencies [[`7886449`](https://github.com/portabletext/editor/commit/788644909eb30698aa4155790f1d90ee3e9ad008)]:
  - @portabletext/block-tools@5.0.5

## 6.0.2

### Patch Changes

- [#2263](https://github.com/portabletext/editor/pull/2263) [`68d4f82`](https://github.com/portabletext/editor/commit/68d4f82bf596724d8bed31721786f21f5dea3377) Thanks [@christianhg](https://github.com/christianhg)! - fix(deps): remove @portabletext/sanity-bridge peer dependency

- Updated dependencies []:
  - @portabletext/block-tools@5.0.4

## 6.0.1

### Patch Changes

- [#2200](https://github.com/portabletext/editor/pull/2200) [`da6e04f`](https://github.com/portabletext/editor/commit/da6e04f3685de0ecab1bee38c941d5cdd3cd1aac) Thanks [@christianhg](https://github.com/christianhg)! - fix: bypass editor methods for DOM input events

  DOM input events now route directly to the behavior system instead of going through Editor methods first. This moves event handling closer to the source, giving more control over how input is processed.

- [#2256](https://github.com/portabletext/editor/pull/2256) [`a4b0b48`](https://github.com/portabletext/editor/commit/a4b0b484e865a83174d27196112c619ffd9b1605) Thanks [@christianhg](https://github.com/christianhg)! - Remove unused internal Slate editor methods (edges, first, fragment, hasBlocks, hasTexts, isEmpty, last). These are internal to the Slate layer and not part of the public PTE API.

- [#2241](https://github.com/portabletext/editor/pull/2241) [`9e768b1`](https://github.com/portabletext/editor/commit/9e768b1d88446d89bbfc9dd7d0e54ba3d7d09765) Thanks [@christianhg](https://github.com/christianhg)! - fix: add editor to focus listener effect dependency array

- [#2241](https://github.com/portabletext/editor/pull/2241) [`d28c017`](https://github.com/portabletext/editor/commit/d28c017bec5a064cd3402b9a99a3358f693c4238) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): optimize normalizeNode with split loops and element refetching

- [#2252](https://github.com/portabletext/editor/pull/2252) [`c3b7905`](https://github.com/portabletext/editor/commit/c3b79057c4992409dde5646d86d3b7c5d3db26a3) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused internal Editor methods

  Removed internal Editor methods that were superseded by the behavior system: `addMark`, `removeMark`, `deleteBackward`, `deleteForward`, `deleteFragment`, `insertSoftBreak`, `insertNode`, and `Transforms.setPoint`. These were never part of the public API.

- [#2239](https://github.com/portabletext/editor/pull/2239) [`e9bcda3`](https://github.com/portabletext/editor/commit/e9bcda385fb8217fddffe039325a9d338a51adec) Thanks [@christianhg](https://github.com/christianhg)! - fix: replace is-hotkey with @portabletext/keyboard-shortcuts. is-hotkey doesn't ship ESM.

- [#2255](https://github.com/portabletext/editor/pull/2255) [`80c7378`](https://github.com/portabletext/editor/commit/80c73781a0d45fce376083a810f16b1438c9d94f) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove remaining WeakMaps, move state onto editor object

  WeakMaps are an upstream Slate pattern for supporting multiple editor instances sharing a module scope. Since PTE owns the editor lifecycle, storing state directly on the editor object is simpler and easier to debug.

- [#2253](https://github.com/portabletext/editor/pull/2253) [`77a10ce`](https://github.com/portabletext/editor/commit/77a10ced03fe211bd912b520e7fb469985fec1af) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove WeakMaps from Slate core, move state onto editor object

  WeakMaps are an upstream Slate pattern for supporting multiple editor instances sharing a module scope. Since PTE owns the editor lifecycle, storing state directly on the editor object is simpler and easier to debug.

- [#2254](https://github.com/portabletext/editor/pull/2254) [`018857f`](https://github.com/portabletext/editor/commit/018857fc34d9d600d4a45c06b1b62926759e4164) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove Editor-keyed WeakMaps from slate-dom, move state onto DOMEditor

  WeakMaps are an upstream Slate pattern for supporting multiple editor instances sharing a module scope. Since PTE owns the editor lifecycle, storing state directly on the editor object is simpler and easier to debug.

- [#2251](https://github.com/portabletext/editor/pull/2251) [`398adef`](https://github.com/portabletext/editor/commit/398adefc035c177dafd0b16d7dbdcd8de6f86fde) Thanks [@christianhg](https://github.com/christianhg)! - fix: replace `Transforms` calls with raw operations in editor internals

  Replaced all `Transforms.*` calls in PTE source code with raw `editor.apply()` operations or direct `editor.*` method calls. This is an internal refactor with no behavior change. Helper utilities (`applySelect`, `applyDeselect`, `applySetNode`, `applyInsertNodeAtPath`, `applyInsertNodeAtPoint`, `applyMove`) extracted to `internal-utils/`.

- [#2241](https://github.com/portabletext/editor/pull/2241) [`7d5b051`](https://github.com/portabletext/editor/commit/7d5b051a4a310b798b62ba78b6fea0a11351ed48) Thanks [@christianhg](https://github.com/christianhg)! - fix: respect suppressThrow in toSlatePoint findPath calls

## 6.0.0

### Major Changes

- [#2184](https://github.com/portabletext/editor/pull/2184) [`79b69a5`](https://github.com/portabletext/editor/commit/79b69a5cd7f5a19d4393453b993611916ab86a95) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `change$` observable and `rxjs` dependency

  The `PortableTextEditor.change$` observable isn't used internally anymore. It's
  purely a legacy public API that allows consumers to read editor changes/events
  through an Observable rather than through the ordinary subscription API. This
  does not justify declaring `rxjs` as a peer dependency of PTE and therefore
  this commit removes the `change$` Observable along with the `rxjs` dependency.

  BREAKING CHANGES:
  - Removed `PortableTextEditor.change$` property
  - Removed `EditorChanges` type export (`Subject<EditorChange>`)
  - Removed `PatchObservable` type export (`Observable<...>`)
  - Removed `rxjs` from peerDependencies

  Migration: Replace `change$.subscribe()` with `editor.on()` or
  `<EventListenerPlugin on={...} />`. Every active `EditorChange` type
  has a 1:1 equivalent in the new event API.

  What's preserved:
  - `PortableTextEditor` class (separate deprecation path)
  - All static methods and `schemaTypes` property

  ### Migration

  Replace `change$.subscribe()` with `editor.on()` or `<EventListenerPlugin>`:

  **Before (rxjs):**

  ```tsx
  import {usePortableTextEditor} from '@portabletext/editor'

  const editor = usePortableTextEditor()

  useEffect(() => {
    const sub = editor.change$.subscribe((change) => {
      if (change.type === 'mutation') {
        // ...
      }
    })
    return () => sub.unsubscribe()
  }, [editor])
  ```

  **After (editor.on):**

  ```tsx
  import {useEditor} from '@portabletext/editor'

  const editor = useEditor()

  useEffect(() => {
    const unsubscribe = editor.on('mutation', (event) => {
      // ...
    })
    return unsubscribe
  }, [editor])
  ```

  **After (EventListenerPlugin):**

  ```tsx
  import {EventListenerPlugin} from '@portabletext/editor/plugins'

  ;<EventListenerPlugin
    on={(event) => {
      if (event.type === 'mutation') {
        // ...
      }
    }}
  />
  ```

  Every active `EditorChange` type has a 1:1 equivalent in the new event API. See the [event listener documentation](https://www.portabletext.org/reference/event-listener-plugin/) for details.

- [#2244](https://github.com/portabletext/editor/pull/2244) [`5a3e8bf`](https://github.com/portabletext/editor/commit/5a3e8bf33d9591b9cfbf310e37ae95f736862942) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `EditorChange` type

  The `EditorChange` type and its variant types (`BlurChange`, `ConnectionChange`, `LoadingChange`, `MutationChange`) have been removed. `EditorChange` was the event type emitted by the removed `PortableTextEditor` React component and consumed by the `onChange` callback on the `PortableTextEditor` class.

  Use `editor.on()` instead: `editor.on('value changed', ...)`, `editor.on('focused', ...)`, `editor.on('blurred', ...)`, `editor.on('selection', ...)`.

- [#2136](https://github.com/portabletext/editor/pull/2136) [`2f8d366`](https://github.com/portabletext/editor/commit/2f8d36694ddad97a5b1ca910ffc7f7e60937c642) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `@sanity/*` dependencies

  BREAKING CHANGES:
  - `EditorConfig` no longer accepts `schema` — use `schemaDefinition` instead
  - `PortableTextMemberSchemaTypes` removed from exports (available from `@portabletext/sanity-bridge`)
  - `PasteData.schemaTypes` type changed from `PortableTextMemberSchemaTypes` to `EditorSchema`
  - Render prop `schemaType` fields now use PTE schema types (`BlockObjectSchemaType`, `InlineObjectSchemaType`, `AnnotationSchemaType`, `DecoratorSchemaType`, `ListSchemaType`, `StyleSchemaType`) instead of Sanity types (`ObjectSchemaType`, `BlockDecoratorDefinition`, `BlockListDefinition`, `BlockStyleDefinition`)
  - Deprecated `type` prop removed from `BlockRenderProps`, `BlockChildRenderProps`, `BlockAnnotationRenderProps`, and `BlockDecoratorRenderProps`

- [#2245](https://github.com/portabletext/editor/pull/2245) [`3ce0561`](https://github.com/portabletext/editor/commit/3ce056153812bf75c3d95a452417f1f7e45f352e) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `EditableAPI` and `OnBeforeInputFn` type exports

  `EditableAPI` is an internal interface backing the `PortableTextEditor` static methods, never intended for public use. It was accidentally exported to fix typedoc resolution. `OnBeforeInputFn` was the callback type for the `onBeforeInput` prop, which has since been removed.

  The static methods on `PortableTextEditor` still work as before. Only the type exports are removed.

## 5.1.1

### Patch Changes

- [#2223](https://github.com/portabletext/editor/pull/2223) [`837aab4`](https://github.com/portabletext/editor/commit/837aab4fa86dd32b4cf59b81a0a1ee53aab525aa) Thanks [@christianhg](https://github.com/christianhg)! - fix: produce valid Portable Text spans during internal text node creation

## 5.1.0

### Minor Changes

- [#2188](https://github.com/portabletext/editor/pull/2188) [`9840585`](https://github.com/portabletext/editor/commit/9840585b286929ff095cd2ebf3b1ead8b47a0edf) Thanks [@christianhg](https://github.com/christianhg)! - feat: internalize Slate

  The Slate framework (`slate`, `slate-dom`, and `slate-react`) is now vendored directly into the package source. This removes the external Slate dependencies entirely.

  Why: Slate's public API constrains how we can evolve the editor's internal data model and operation handling. By owning the code, we can make targeted changes to normalization, node identity, and rendering without waiting for upstream changes or working around limitations.

  This change comes with no public API changes and the editor's external behavior is unchanged as well.

## 5.0.4

### Patch Changes

- [#2215](https://github.com/portabletext/editor/pull/2215) [`a3eb985`](https://github.com/portabletext/editor/commit/a3eb985d2fe074ac5a62b53acc50d9f4f1cbddcb) Thanks [@christianhg](https://github.com/christianhg)! - fix: give core behaviors unique priority IDs to preserve order through re-sorts

## 5.0.3

### Patch Changes

- Updated dependencies [[`6133f84`](https://github.com/portabletext/editor/commit/6133f8489e7d1d01a0b469c3bc1e9c0e2f9084f4), [`d095284`](https://github.com/portabletext/editor/commit/d095284d59ce0a3f1d4faf8836d9c9ddde817a46)]:
  - @portabletext/block-tools@5.0.3
  - @portabletext/sanity-bridge@2.0.2

## 5.0.2

### Patch Changes

- Updated dependencies [[`5f1b1fb`](https://github.com/portabletext/editor/commit/5f1b1fb44152f6fc9f674a917916d57fdf0496a7)]:
  - @portabletext/sanity-bridge@2.0.1
  - @portabletext/block-tools@5.0.2

## 5.0.1

### Patch Changes

- [#2197](https://github.com/portabletext/editor/pull/2197) [`0155283`](https://github.com/portabletext/editor/commit/0155283c5b398f5678222acfdf7da7229a6fe0a6) Thanks [@christianhg](https://github.com/christianhg)! - fix: wrong selection after deleting expanded selection

- [#2189](https://github.com/portabletext/editor/pull/2189) [`921d03c`](https://github.com/portabletext/editor/commit/921d03c3d42b80949b25940d85cbc913dcc91f18) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow clearing list on backspace before block object

  In previous versions, pressing Backspace in an empty list item before a block object would incorrectly remove the entire text block and focus the block object. Now, the list properties are correctly cleared and the text block is preserved.

- Updated dependencies [[`c47fd7c`](https://github.com/portabletext/editor/commit/c47fd7c4478cdb5b2acfe2f681d7cb146a0996a5)]:
  - @portabletext/markdown@1.1.3

## 5.0.0

### Major Changes

- [#2140](https://github.com/portabletext/editor/pull/2140) [`aadc179`](https://github.com/portabletext/editor/commit/aadc179d1a1181fb52af5905d9be9360b804ab81) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `PortableTextEditor` React component

  ## Migration

  If you were using `PortableTextEditor` as a React component, switch to `EditorProvider`:

  ```diff
  - import {PortableTextEditor} from '@portabletext/editor'
  + import {EditorProvider} from '@portabletext/editor'

  - <PortableTextEditor
  -   schemaType={schemaType}
  -   value={value}
  -   onChange={handleChange}
  -   patches$={patches$}
  - >
  + <EditorProvider
  +   initialConfig={{
  +     schemaDefinition: defineSchema({...}),
  +     initialValue: value,
  +   }}
  + >
      <PortableTextEditable />
  - </PortableTextEditor>
  + </EditorProvider>
  ```

  The `PortableTextEditorProps` type export has also been removed.

## 4.3.10

### Patch Changes

- [#2177](https://github.com/portabletext/editor/pull/2177) [`3900875`](https://github.com/portabletext/editor/commit/3900875d6cefc6b66e0b0282eda1216ae8ede67c) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow copying inline object

## 4.3.9

### Patch Changes

- [#2172](https://github.com/portabletext/editor/pull/2172) [`b700377`](https://github.com/portabletext/editor/commit/b7003778bfff174842f264c392d4bb7641e02001) Thanks [@christianhg](https://github.com/christianhg)! - fix: incorrect `focused`/`selected` state for children with duplicate keys

## 4.3.8

### Patch Changes

- [#2168](https://github.com/portabletext/editor/pull/2168) [`9e5cab1`](https://github.com/portabletext/editor/commit/9e5cab1d73b1bdfa011bc69654d1476a42a2fd94) Thanks [@christianhg](https://github.com/christianhg)! - fix: prevent misidentifying objects with 'text' field as spans

  This issue caused updates to object fields named 'text' to end up in a nested
  `value` object on the object itself.

## 4.3.7

### Patch Changes

- [#2155](https://github.com/portabletext/editor/pull/2155) [`ed5e0a0`](https://github.com/portabletext/editor/commit/ed5e0a06523ff4a46579156e0093c778f0478f94) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow `unset` patches to target text blocks

## 4.3.6

### Patch Changes

- [#2147](https://github.com/portabletext/editor/pull/2147) [`30f57d3`](https://github.com/portabletext/editor/commit/30f57d39b902eb2022d96f42bf8a935bdc6b9c6d) Thanks [@christianhg](https://github.com/christianhg)! - fix: discard deferred patches that conflict with incoming patches

  When the editor is initialised it runs normalization on the content to ensure
  spans have `marks` and blocks have `markDefs` etc.

  The editor deliberately defers these local patches util it is marked dirty (a
  non-normalization and non-remote operation happens in the editor). This is to
  make sure the editor doesn't perform side effects just by being initialised.

  This, however, can cause problems in a collaborative setting.

  Imagine that:
  1. Editor A loads with an initial value missing `marks` on a span
  2. Editor A normalizes and adds `marks: []`, but defers the patch until the
     editor is dirty
  3. Editor B also normalizes, then makes "foo" bold
  4. Editor B emits a remote patch to set `marks` to `[]`, then a patch to set
     `marks` to `['strong']`
  5. Editor A receives these patches and applies them. "foo" is now bold in both
     editors.
  6. Editor A user starts typing
  7. Editor A emits the deferred patch to set `marks` to `[]` along with the
     `diffMatchPatch` for the user's typing.

  Now the text is bold in Editor A but not in Editor B.

  To fix this, we now check if incoming patches conflict with deferred local
  patches and if they do, the local patches are discarded.

  In the case of a a value sync (someone sends an \`update value\` event to the
  editor, deferred local patches are discarded without checking for conflicts.

  The incoming value is either:
  1. Not normalized -> differs from our current value -> we apply it ->
     normalization runs again -> fresh patches are generated if needed
  2. Already normalized -> matches our current value -> our patches are
     redundant -> someone else already did the work

  In both cases, the held-back patches are either stale (will be regenerated) or
  redundant (already reflected remotely). Discarding them is the safest thing to
  do.

- Updated dependencies [[`e695d2b`](https://github.com/portabletext/editor/commit/e695d2b66706074961bfcdcae900ca1438bb30a0)]:
  - @portabletext/block-tools@5.0.1

## 4.3.5

### Patch Changes

- [#2142](https://github.com/portabletext/editor/pull/2142) [`ddb324f`](https://github.com/portabletext/editor/commit/ddb324f3294ed961092ad580d69c6c629f6a47d1) Thanks [@christianhg](https://github.com/christianhg)! - fix: don't treat text block with `markDefs` as placeholder

- [#2142](https://github.com/portabletext/editor/pull/2142) [`39b8b21`](https://github.com/portabletext/editor/commit/39b8b21dea18651d8c7e306ea6953b95d9648bb8) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid redunant `set` patch after merging spans

## 4.3.4

### Patch Changes

- [#2137](https://github.com/portabletext/editor/pull/2137) [`644f895`](https://github.com/portabletext/editor/commit/644f8957344bb62c017d86505795281a9f5f54f4) Thanks [@christianhg](https://github.com/christianhg)! - fix(value sync): replace block when type changes during value sync

- [#2137](https://github.com/portabletext/editor/pull/2137) [`78dfe5e`](https://github.com/portabletext/editor/commit/78dfe5ee8a485b75bd9bc38dc3c023cf9bda7da8) Thanks [@christianhg](https://github.com/christianhg)! - fix(value sync): replace child when type changes during value sync

## 4.3.3

### Patch Changes

- [#2133](https://github.com/portabletext/editor/pull/2133) [`c98cbb8`](https://github.com/portabletext/editor/commit/c98cbb806f0887e98a38b5bdfeb2d6f44d9ccc60) Thanks [@christianhg](https://github.com/christianhg)! - fix: produce defensive `setIfMissing` patches before manipulating children

## 4.3.2

### Patch Changes

- [#2131](https://github.com/portabletext/editor/pull/2131) [`cdd34ea`](https://github.com/portabletext/editor/commit/cdd34eae96da4fdcc3b6c3272e0e89b88c410252) Thanks [@christianhg](https://github.com/christianhg)! - fix(value sync): problem with adding children to text blocks

## 4.3.1

### Patch Changes

- [#2126](https://github.com/portabletext/editor/pull/2126) [`427ccce`](https://github.com/portabletext/editor/commit/427cccef816c9b6af520123bfeb56b91738a7012) Thanks [@christianhg](https://github.com/christianhg)! - fix: use `process.env['NODE_ENV'] === 'test'` instead of `__TEST__`

## 4.3.0

### Minor Changes

- [#2103](https://github.com/portabletext/editor/pull/2103) [`dd5e621`](https://github.com/portabletext/editor/commit/dd5e621856680b6eacb36903200413e2e27b57e3) Thanks [@christianhg](https://github.com/christianhg)! - feat(`annotation.*`): support `at` property

- [#2113](https://github.com/portabletext/editor/pull/2113) [`ff20d55`](https://github.com/portabletext/editor/commit/ff20d55c80a913769f620a0ae0537e934a0b3219) Thanks [@christianhg](https://github.com/christianhg)! - feat(utils): export `isEqualPaths`

## 4.2.4

### Patch Changes

- [#2105](https://github.com/portabletext/editor/pull/2105) [`72e96e8`](https://github.com/portabletext/editor/commit/72e96e88579a88ccf7fdab141653a529c8f6e44b) Thanks [@christianhg](https://github.com/christianhg)! - fix: revert Behavior optimisations that broke `forward`

## 4.2.3

### Patch Changes

- [#2098](https://github.com/portabletext/editor/pull/2098) [`d6a04e8`](https://github.com/portabletext/editor/commit/d6a04e8328e8410220391c9bf56b8f2a969a20ab) Thanks [@christianhg](https://github.com/christianhg)! - fix(`decorator.add`): silently return if no selection is found

- [#2104](https://github.com/portabletext/editor/pull/2104) [`6d7adef`](https://github.com/portabletext/editor/commit/6d7adef5c716b279fa1f35454c537cf9c79502e2) Thanks [@christianhg](https://github.com/christianhg)! - fix: make sure `data-list-index` is properly rendered

## 4.2.2

### Patch Changes

- [#2092](https://github.com/portabletext/editor/pull/2092) [`bdf8fa8`](https://github.com/portabletext/editor/commit/bdf8fa833c50e54c2e422752d4c852eaae486b49) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): batch internal calls to `onChange`

- [#2095](https://github.com/portabletext/editor/pull/2095) [`dc06360`](https://github.com/portabletext/editor/commit/dc063604ed3ab7e769da61e9c784cef92bf5b4bc) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.block`): handle `at` prop consistently

- [#2095](https://github.com/portabletext/editor/pull/2095) [`89c0f59`](https://github.com/portabletext/editor/commit/89c0f59603c05514fe64f5972caf92ae163c2b75) Thanks [@christianhg](https://github.com/christianhg)! - fix(`decorator.*`): handle `at` prop consistently

- [#2096](https://github.com/portabletext/editor/pull/2096) [`f65f991`](https://github.com/portabletext/editor/commit/f65f99124cac3b7cdbfd7ec594218b5f6bbaa940) Thanks [@christianhg](https://github.com/christianhg)! - fix: simplify internal `insert.block` operation

- [#2095](https://github.com/portabletext/editor/pull/2095) [`cdaab46`](https://github.com/portabletext/editor/commit/cdaab461425787405946ad1be608972471802fe0) Thanks [@christianhg](https://github.com/christianhg)! - fix(`delete`): handle `at` prop consistently

## 4.2.1

### Patch Changes

- [#2088](https://github.com/portabletext/editor/pull/2088) [`fbffddf`](https://github.com/portabletext/editor/commit/fbffddfea67f3a8ab79d5619b54f58a54898d8ac) Thanks [@christianhg](https://github.com/christianhg)! - fix: rework debug logging
  - Root namespace has been changed from `sanity-pte` to `pte`.
  - Namespaces have been normalized and centralized.
  - Redundant debug logs have been removed.
  - Unused, verbose debug logs have been removed.

- [#2069](https://github.com/portabletext/editor/pull/2069) [`2e9feaf`](https://github.com/portabletext/editor/commit/2e9feafc563905cad14b108b70446d11ef297909) Thanks [@christianhg](https://github.com/christianhg)! - fix: make event Behavior matching faster

- [#2088](https://github.com/portabletext/editor/pull/2088) [`6695425`](https://github.com/portabletext/editor/commit/6695425d4bc11f41c355fc0b01d82917e4c57051) Thanks [@christianhg](https://github.com/christianhg)! - fix: don't trigger Behaviors while normalizing

## 4.2.0

### Minor Changes

- [#2086](https://github.com/portabletext/editor/pull/2086) [`2209a45`](https://github.com/portabletext/editor/commit/2209a45ed7dce684f7460537d3663ef3a7201c09) Thanks [@christianhg](https://github.com/christianhg)! - feat(`insert.blocks`): support optional `at` property

### Patch Changes

- [#2082](https://github.com/portabletext/editor/pull/2082) [`eb23bfe`](https://github.com/portabletext/editor/commit/eb23bfed827103450317516f46b022b741207f3e) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.blocks`): avoid intermediate selections for placement `'auto'`

- [#2084](https://github.com/portabletext/editor/pull/2084) [`d4d7c11`](https://github.com/portabletext/editor/commit/d4d7c11bd4c765438ce3e92e0e9d91efc61adce0) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.blocks`): avoid intermediate selections for placement `'before'`

- [#2084](https://github.com/portabletext/editor/pull/2084) [`2aaf043`](https://github.com/portabletext/editor/commit/2aaf0438c04266b4f1c565c04eae175adf4d30b0) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.blocks`): avoid intermediate selections for placement `'after'`

- [#2086](https://github.com/portabletext/editor/pull/2086) [`7787d93`](https://github.com/portabletext/editor/commit/7787d9334792c100e234320209b0fa654c356958) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.block`): insert position when inserting on block object using `at`

- [#2086](https://github.com/portabletext/editor/pull/2086) [`f677a35`](https://github.com/portabletext/editor/commit/f677a35debb33491ae32f07456fa859bd6233871) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.blocks`): block object on empty text block is deselected when `select: 'none'`

- Updated dependencies [[`0a7a4cc`](https://github.com/portabletext/editor/commit/0a7a4cc5e4624f60abd919d39b9015c191cc10eb)]:
  - @portabletext/markdown@1.1.2

## 4.1.5

### Patch Changes

- [#2077](https://github.com/portabletext/editor/pull/2077) [`6e5f39e`](https://github.com/portabletext/editor/commit/6e5f39e7a4104298feaadf0a05fc41424adf8b24) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/to-html to ^5.0.1

- [#2083](https://github.com/portabletext/editor/pull/2083) [`ee2f480`](https://github.com/portabletext/editor/commit/ee2f480c4f0d162dc5c590c6f5a2665864a40d6e) Thanks [@christianhg](https://github.com/christianhg)! - fix: correctly calculate inline object `focused` state

## 4.1.4

### Patch Changes

- [#2072](https://github.com/portabletext/editor/pull/2072) [`cbad0f7`](https://github.com/portabletext/editor/commit/cbad0f7b9500fc2eddedd122d1be3256b2cbeb89) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid focusing editor in `insert.block` operation

  This makes sure `insert.block` is only responsible for inserting the block at
  the right position and handling the internal selection. Giving the browser DOM
  focus to the editor is an entirely different concern.

## 4.1.3

### Patch Changes

- [#2070](https://github.com/portabletext/editor/pull/2070) [`793c8a0`](https://github.com/portabletext/editor/commit/793c8a0a0ca99eb79e2e99ec3da44bd4a5e219c5) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid redundant nested calls to skip normalization

- [#2067](https://github.com/portabletext/editor/pull/2067) [`56587f5`](https://github.com/portabletext/editor/commit/56587f5a2645bd1238de743946f2661ba199b744) Thanks [@christianhg](https://github.com/christianhg)! - fix: make unique key checks faster

## 4.1.2

### Patch Changes

- [#2066](https://github.com/portabletext/editor/pull/2066) [`25806bb`](https://github.com/portabletext/editor/commit/25806bbb09d7327aca59efad85d5fa9a2a965ce4) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove `useSlateSelector` usage

- [#2064](https://github.com/portabletext/editor/pull/2064) [`f082dd1`](https://github.com/portabletext/editor/commit/f082dd1945758a5099901acf5ed91dd9906864dc) Thanks [@christianhg](https://github.com/christianhg)! - fix: replace `JSON.stringify` usage with proper `isEqualPaths` util

- [#2066](https://github.com/portabletext/editor/pull/2066) [`c486169`](https://github.com/portabletext/editor/commit/c4861691bf018a4e87ebdf059a50baaeb5a9a484) Thanks [@christianhg](https://github.com/christianhg)! - fix: optimize internal logic that calculates `focused` and `selected` states

  Before this change, each rendered block and child subscribed individually to
  selection state using Slate's selector system. When deleting large selections,
  hundreds of these subscriptions would clean up synchronously during React's
  commit phase, blocking the main thread and causing the editor to freeze for
  several seconds.

  Now, selection state is computed once in a shared context and components
  perform simple O(1) lookups. This eliminates per-component subscription
  overhead and makes bulk deletions near-instant, even for documents with
  hundreds of blocks.

- [#2064](https://github.com/portabletext/editor/pull/2064) [`a880f48`](https://github.com/portabletext/editor/commit/a880f48ab2aa340c88b9eadc5bc1b3a3d86745c8) Thanks [@christianhg](https://github.com/christianhg)! - fix(selectors): optimize `isOverlappingSelection`

## 4.1.1

### Patch Changes

- Updated dependencies [[`70aef20`](https://github.com/portabletext/editor/commit/70aef20670920d3f659c6858d1664c3679533f92)]:
  - @portabletext/patches@2.0.4

## 4.1.0

### Minor Changes

- [#2059](https://github.com/portabletext/editor/pull/2059) [`9e49556`](https://github.com/portabletext/editor/commit/9e495566240c73534bfc80ed93926314292eb5d4) Thanks [@christianhg](https://github.com/christianhg)! - feat(`patches`): support `setIfMissing` patches

  `setIfMissing` is like `set`, except existing keys will be preserved and not overwritten:

  ```ts
  editor.send({
    type: 'patches',
    patches: [
      {
        type: 'setIfMissing',
        origin: 'remote',
        path: [{_key: 'block-key'}, 'level'],
        value: 1,
      },
    ],
    // Snapshot not important
    snapshot: undefined,
  })
  ```

### Patch Changes

- [#2057](https://github.com/portabletext/editor/pull/2057) [`df0f265`](https://github.com/portabletext/editor/commit/df0f26503be65074377603bcb5e2ee079fddab42) Thanks [@christianhg](https://github.com/christianhg)! - fix(`patches`): remove unreachable code

## 4.0.3

### Patch Changes

- [#2055](https://github.com/portabletext/editor/pull/2055) [`563bd6a`](https://github.com/portabletext/editor/commit/563bd6a109055428060498dc5bd7f8b39141f482) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.blocks`): issue with inserting blocks with duplicate keys

## 4.0.2

### Patch Changes

- [#2051](https://github.com/portabletext/editor/pull/2051) [`82732ce`](https://github.com/portabletext/editor/commit/82732ce54dfff42e13458e13697caeb21f36fcbd) Thanks [@christianhg](https://github.com/christianhg)! - fix(value sync): compare Portable Text blocks, not Slate blocks

- [#2051](https://github.com/portabletext/editor/pull/2051) [`58ea2a8`](https://github.com/portabletext/editor/commit/58ea2a84b481dd473ca2762d2c19efb2008e3bba) Thanks [@christianhg](https://github.com/christianhg)! - fix: make sure the editor has children before selecting start

- [#2053](https://github.com/portabletext/editor/pull/2053) [`8db1e94`](https://github.com/portabletext/editor/commit/8db1e947bb331c056f8501ae666c9b6edb9f8f9c) Thanks [@christianhg](https://github.com/christianhg)! - fix(value sync): problem with removing children from block

- [#2051](https://github.com/portabletext/editor/pull/2051) [`a399271`](https://github.com/portabletext/editor/commit/a399271da57164c5c160720c071544af71c7061a) Thanks [@christianhg](https://github.com/christianhg)! - fix: introduce internal `isDeferringMutations` flag

- [#2050](https://github.com/portabletext/editor/pull/2050) [`4e5d9df`](https://github.com/portabletext/editor/commit/4e5d9df31b7ad7043178069b9f1d3a02e526d4bd) Thanks [@christianhg](https://github.com/christianhg)! - fix(debug): give operations their own namespace

- [#2050](https://github.com/portabletext/editor/pull/2050) [`d3ee31d`](https://github.com/portabletext/editor/commit/d3ee31d38ac86be91cef8156ad9e7eaaac33aa72) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove assumption that operations can be performed recursively

- [#2051](https://github.com/portabletext/editor/pull/2051) [`b575621`](https://github.com/portabletext/editor/commit/b575621ae5f4c528816e25f00c192b2b24b1e8a6) Thanks [@christianhg](https://github.com/christianhg)! - fix(value sync): use deep equality to prevent infinite sync loops

## 4.0.1

### Patch Changes

- [#2048](https://github.com/portabletext/editor/pull/2048) [`2f801bd`](https://github.com/portabletext/editor/commit/2f801bd608ef9d69f93c5e0906d28d8c8c59f10b) Thanks [@christianhg](https://github.com/christianhg)! - fix: drag and drop performance issue with long documents

  Refactored drop indicator state management from per-block Behaviors to editor-level Behaviors. Previously, each block registered its own drag Behaviors, causing O(N) Behavior evaluations and state updates per drag event. Now there are only 2 Behaviors regardless of document size, eliminating the performance bottleneck when dragging blocks in long documents.

## 4.0.0

### Major Changes

- [#2043](https://github.com/portabletext/editor/pull/2043) [`6af9559`](https://github.com/portabletext/editor/commit/6af9559d273b85113d9eba92ca85d6322a581764) Thanks [@stipsan](https://github.com/stipsan)! - Require React 19.2 or later

- [#2043](https://github.com/portabletext/editor/pull/2043) [`6af9559`](https://github.com/portabletext/editor/commit/6af9559d273b85113d9eba92ca85d6322a581764) Thanks [@stipsan](https://github.com/stipsan)! - Require v5 of sanity studio dependencies

### Patch Changes

- [#2045](https://github.com/portabletext/editor/pull/2045) [`bfd5fad`](https://github.com/portabletext/editor/commit/bfd5fad25679bfc553c7c45779940d227a177813) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency react to ^19.2.3

- Updated dependencies [[`6af9559`](https://github.com/portabletext/editor/commit/6af9559d273b85113d9eba92ca85d6322a581764), [`6af9559`](https://github.com/portabletext/editor/commit/6af9559d273b85113d9eba92ca85d6322a581764)]:
  - @portabletext/keyboard-shortcuts@2.1.2
  - @portabletext/markdown@1.1.1
  - @portabletext/patches@2.0.3
  - @portabletext/schema@2.1.1
  - @portabletext/sanity-bridge@2.0.0
  - @portabletext/block-tools@5.0.0

## 3.3.16

### Patch Changes

- [#2041](https://github.com/portabletext/editor/pull/2041) [`c70001b`](https://github.com/portabletext/editor/commit/c70001ba2db6183e2ed43afcc6632a78d6f009b4) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.25.0

## 3.3.15

### Patch Changes

- Updated dependencies [[`9292b9a`](https://github.com/portabletext/editor/commit/9292b9ad69d63e43f91600e16b2ed84012449e89)]:
  - @portabletext/markdown@1.1.0

## 3.3.14

### Patch Changes

- [#2028](https://github.com/portabletext/editor/pull/2028) [`1dde866`](https://github.com/portabletext/editor/commit/1dde8666e528f934c7f1a1c6fe3ed94e1927b306) Thanks [@christianhg](https://github.com/christianhg)! - fix: replace WeakMaps with direct editor properties

- [#2034](https://github.com/portabletext/editor/pull/2034) [`2f411d3`](https://github.com/portabletext/editor/commit/2f411d309dadc379e0cc08c6a7f9eaae2ceba950) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove redundant Core `insert.break` Behavior

- [#2034](https://github.com/portabletext/editor/pull/2034) [`80d9a45`](https://github.com/portabletext/editor/commit/80d9a45e0c7ee5549dae92162113c888df57e01c) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid passing selection to `delete` when selection is implicit

- [#2033](https://github.com/portabletext/editor/pull/2033) [`6c358bd`](https://github.com/portabletext/editor/commit/6c358bde844b2cd47cf4eac44de53eb984a787a4) Thanks [@christianhg](https://github.com/christianhg)! - fix: preserve formatting during text replacement in Safari

  Fixed an issue where text formatting (bold, italic, etc.) was lost when Safari performed text replacements such as autocorrect or spelling fixes.

- [#2030](https://github.com/portabletext/editor/pull/2030) [`61620f4`](https://github.com/portabletext/editor/commit/61620f483098c035167b54cdef6bcddbc1eacf4d) Thanks [@christianhg](https://github.com/christianhg)! - fix: refactor internal annotation behavior into a Behavior

- Updated dependencies [[`ccedf45`](https://github.com/portabletext/editor/commit/ccedf450c0d8ca03b9eb7599ab137c79736ac9a4)]:
  - @portabletext/markdown@1.0.8

## 3.3.13

### Patch Changes

- [#2027](https://github.com/portabletext/editor/pull/2027) [`f61c9d2`](https://github.com/portabletext/editor/commit/f61c9d2f24bf8cb4cf313dfe762b192bd68bf11b) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo to ^19.2.3

- [#2013](https://github.com/portabletext/editor/pull/2013) [`23ed760`](https://github.com/portabletext/editor/commit/23ed76034c5b7ceada84f6dd5ad7193e5f611136) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused `KEY_TO_SLATE_ELEMENT` WeakMap

## 3.3.12

### Patch Changes

- [#2009](https://github.com/portabletext/editor/pull/2009) [`f2ea700`](https://github.com/portabletext/editor/commit/f2ea700de5e4a3d2129a3c81d0add089d0248ef3) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid depending on `@sanity/types` `Path` and `KeyedSegment`

- [#2009](https://github.com/portabletext/editor/pull/2009) [`944eb12`](https://github.com/portabletext/editor/commit/944eb12c5994e0ecefcf17d546067beee8a586db) Thanks [@christianhg](https://github.com/christianhg)! - fix: import/export `PortableTextChild` and `PortableTextListBlock` from `@portabletext/schema`

- [#2009](https://github.com/portabletext/editor/pull/2009) [`61b1135`](https://github.com/portabletext/editor/commit/61b1135e43c960fcc892c9523d62b2eb73b6bd00) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid `@sanity/types` imports/exports where possible

- Updated dependencies [[`c2c566d`](https://github.com/portabletext/editor/commit/c2c566ddf3a47dcf3a089cce8375679942b920f8)]:
  - @portabletext/schema@2.1.0
  - @portabletext/block-tools@4.1.11
  - @portabletext/markdown@1.0.7
  - @portabletext/sanity-bridge@1.2.14

## 3.3.11

### Patch Changes

- Updated dependencies [[`d955467`](https://github.com/portabletext/editor/commit/d9554679d7c6d7d1eae172c8dc755c0b2fb7d542)]:
  - @portabletext/markdown@1.0.6

## 3.3.10

### Patch Changes

- [#2017](https://github.com/portabletext/editor/pull/2017) [`8774227`](https://github.com/portabletext/editor/commit/8774227099edf58ac73894a159961528ff68ec95) Thanks [@christianhg](https://github.com/christianhg)! - fix: move `@sanity/types` back as regular dependency

## 3.3.9

### Patch Changes

- [#2015](https://github.com/portabletext/editor/pull/2015) [`0e45606`](https://github.com/portabletext/editor/commit/0e4560697a88b9d39fbfb5ad3340df62d97f1042) Thanks [@christianhg](https://github.com/christianhg)! - fix: move `@sanity/types` to `devDependencies`

- [#2015](https://github.com/portabletext/editor/pull/2015) [`5a7ae86`](https://github.com/portabletext/editor/commit/5a7ae8626920ba36bb731d6605a1f068a3c2f325) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove `@sanity/types` runtime dependency

## 3.3.8

### Patch Changes

- [#2011](https://github.com/portabletext/editor/pull/2011) [`38b9bba`](https://github.com/portabletext/editor/commit/38b9bba925598e5444abb47a8bf20f1a2e625cc7) Thanks [@christianhg](https://github.com/christianhg)! - fix: ensure `usePortableTextEditorSelection` returns an initial selection

## 3.3.7

### Patch Changes

- [#1969](https://github.com/portabletext/editor/pull/1969) [`4931b87`](https://github.com/portabletext/editor/commit/4931b87a595b0876db72e5e58650af5047d58754) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove `lodash` dependency
  1. Simple `lodash` usages like `uniq` and `flatten` have been replaced with
     vanilla alternatives.
  2. Many cases of `isEqual` have been replaced by new domain-specific equality
     functions.
  3. Remaining, generic deep equality checks have been replaced by a copy/pasted
     version of `remeda`s `isDeepEqual`.

  This reduces bundle size and dependency surface while improving type-safety and
  maintainability.

- Updated dependencies [[`4931b87`](https://github.com/portabletext/editor/commit/4931b87a595b0876db72e5e58650af5047d58754)]:
  - @portabletext/sanity-bridge@1.2.13
  - @portabletext/block-tools@4.1.10
  - @portabletext/patches@2.0.2

## 3.3.6

### Patch Changes

- [#1980](https://github.com/portabletext/editor/pull/1980) [`77aa97a`](https://github.com/portabletext/editor/commit/77aa97a7c5901557c162be52ea3d48c3ff9105ce) Thanks [@christianhg](https://github.com/christianhg)! - fix: prevent duplicate `'select'` events

  ### What changed

  **Behavior events** (intercepted via `defineBehavior({on: 'select', ...})`) are now only emitted for **actionable** selection changes - ones you can actually intercept and modify.

  **Emitted events** (subscribed via `EventListenerPlugin` or `editor.on('selection', ...)`) continue to fire for all selection changes.

  ### Why

  Previously, a single arrow key press could emit two `'select'` behavior events:
  1. The behavior handling the key raises `'select'`
  2. The browser's DOM selection change triggers another `'select'`

  This made it difficult to reliably intercept selection changes.

  ### What this means for you
  - **`'select'` behavior events** now only fire for:
    - Initial editor focus (click, tab into editor)
    - Arrow key navigation
    - Programmatic selection via `editor.send({type: 'select', ...})`
    - Behaviors that raise `'select'`
  - **`'select'` behavior events** no longer fire for:
    - Cursor movement after typing (implicit, already happened)
    - Cursor movement after delete/backspace (implicit, already happened)
  - **To track ALL selection changes** (including implicit ones), use:
    ```tsx
    <EventListenerPlugin
      on={(event) => {
        if (event.type === 'selection') {
          console.log('Selection changed:', event.selection)
        }
      }}
    />
    ```
    Or: `editor.on('selection', (event) => { ... })`

- [#1993](https://github.com/portabletext/editor/pull/1993) [`cf0572b`](https://github.com/portabletext/editor/commit/cf0572b93b5179b74239418a6df671530a4cf865) Thanks [@stipsan](https://github.com/stipsan)! - upgrade `@portabletext/*` to latest major

- Updated dependencies [[`cf0572b`](https://github.com/portabletext/editor/commit/cf0572b93b5179b74239418a6df671530a4cf865)]:
  - @portabletext/markdown@1.0.5

## 3.3.5

### Patch Changes

- [#1986](https://github.com/portabletext/editor/pull/1986) [`7ddb2c8`](https://github.com/portabletext/editor/commit/7ddb2c83b8421cc62bf6e8398ff965621db2e541) Thanks [@christianhg](https://github.com/christianhg)! - fix: revert slate bundling

## 3.3.4

### Patch Changes

- [#1984](https://github.com/portabletext/editor/pull/1984) [`56168e5`](https://github.com/portabletext/editor/commit/56168e5a84f38bbb1ab9f2d85c8d5745b15e22da) Thanks [@stipsan](https://github.com/stipsan)! - Stop publishing src folder to npm

- Updated dependencies [[`56168e5`](https://github.com/portabletext/editor/commit/56168e5a84f38bbb1ab9f2d85c8d5745b15e22da)]:
  - @portabletext/keyboard-shortcuts@2.1.1
  - @portabletext/sanity-bridge@1.2.12
  - @portabletext/block-tools@4.1.9
  - @portabletext/markdown@1.0.4
  - @portabletext/patches@2.0.1
  - @portabletext/schema@2.0.1

## 3.3.3

### Patch Changes

- [#1981](https://github.com/portabletext/editor/pull/1981) [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6) Thanks [@stipsan](https://github.com/stipsan)! - Move `@sanity/schema` to a regular dependency instead of a peer

- [#1981](https://github.com/portabletext/editor/pull/1981) [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6) Thanks [@stipsan](https://github.com/stipsan)! - Move `@sanity/types` to a regular dependency instead of a peer

- [#1983](https://github.com/portabletext/editor/pull/1983) [`c3c41b1`](https://github.com/portabletext/editor/commit/c3c41b1f6f468b87a1040fdc3f2eac2e7a618dde) Thanks [@stipsan](https://github.com/stipsan)! - Fixes an issue with `DOMNode` not being defined in generated dts

- [#1981](https://github.com/portabletext/editor/pull/1981) [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6) Thanks [@stipsan](https://github.com/stipsan)! - Use relative `^` semver for react compiler deps

- Updated dependencies [[`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6), [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6), [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6)]:
  - @portabletext/sanity-bridge@1.2.11
  - @portabletext/block-tools@4.1.8
  - @portabletext/markdown@1.0.3

## 3.3.2

### Patch Changes

- [#1975](https://github.com/portabletext/editor/pull/1975) [`41320f7`](https://github.com/portabletext/editor/commit/41320f74b08c0be78a1de7ddb59e1c84cc09e0b9) Thanks [@christianhg](https://github.com/christianhg)! - Bundle Slate packages to prevent version conflicts

  Slate packages (`slate`, `slate-dom`, `slate-react`) are now bundled into the `@portabletext/editor` output instead of being external dependencies. This prevents issues when multiple versions of `@portabletext/editor` exist in the same application, where shared `slate-dom` instances could cause WeakMap and state conflicts.

- [#1977](https://github.com/portabletext/editor/pull/1977) [`83c6c09`](https://github.com/portabletext/editor/commit/83c6c098d0dfc06d37b7dae0a4164e1487316586) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid throwing error when attempting to merge node into nonexistent sibling

## 3.3.1

### Patch Changes

- [#1972](https://github.com/portabletext/editor/pull/1972) [`8facc13`](https://github.com/portabletext/editor/commit/8facc139f0ae1411e7383b4eddf168a5fae1fca9) Thanks [@christianhg](https://github.com/christianhg)! - fix: wrap unsafe Slate code in try...catch

## 3.3.0

### Minor Changes

- [#1940](https://github.com/portabletext/editor/pull/1940) [`4d5f86f`](https://github.com/portabletext/editor/commit/4d5f86feb57512bbdf3ec85af92864297b5b6965) Thanks [@christianhg](https://github.com/christianhg)! - feat: provide Markdown serialization and deserialization out of the box

  The editor now uses [@portabletext/markdown](https://www.npmjs.com/package/@portabletext/markdown) to provide Markdown serialization/deserialization when performing copy and paste actions.

  When copying content, the editor now serializes to the following formats simultaneously:
  - `application/x-portable-text`
  - `application/json`
  - `text/markdown`
  - `text/html`
  - `text/plain`

  When pasting, the editor checks formats in the following priority order, falling back to the next format if no data is provided or no blocks can be parsed:
  1. `application/x-portable-text`
  2. `application/json`
  3. `text/markdown`
  4. `text/html`
  5. `text/plain`

  This means copying content from an external Markdown source and pasting into the editor will now preserve formatting like headings, bold, italic, links, lists, and code blocks.

## 3.2.6

### Patch Changes

- [#1965](https://github.com/portabletext/editor/pull/1965) [`9d7229a`](https://github.com/portabletext/editor/commit/9d7229acd78fb5a115a2b1c6fe34f208d2a013c0) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): remove `immer`

## 3.2.5

### Patch Changes

- [#1961](https://github.com/portabletext/editor/pull/1961) [`b99833c`](https://github.com/portabletext/editor/commit/b99833c77502e8f1bfa59c80522b2ee22585a8b6) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @sanity/schema to ^4.20.3

- [#1962](https://github.com/portabletext/editor/pull/1962) [`fef5b3c`](https://github.com/portabletext/editor/commit/fef5b3c75beb2063704257428e5a817bce6e66db) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update slate to ^0.120.0

- Updated dependencies [[`b99833c`](https://github.com/portabletext/editor/commit/b99833c77502e8f1bfa59c80522b2ee22585a8b6)]:
  - @portabletext/block-tools@4.1.7
  - @portabletext/sanity-bridge@1.2.10

## 3.2.4

### Patch Changes

- [#1955](https://github.com/portabletext/editor/pull/1955) [`5aff467`](https://github.com/portabletext/editor/commit/5aff467d3a0a607514224edcc2ed6ea3a8b17b4b) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.20.2

- [#1957](https://github.com/portabletext/editor/pull/1957) [`4be12e4`](https://github.com/portabletext/editor/commit/4be12e44447d8dc749c8efe4e76de26f4c0300f6) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @sanity/types to ^4.20.3

- [#1954](https://github.com/portabletext/editor/pull/1954) [`ba41b1d`](https://github.com/portabletext/editor/commit/ba41b1dba6b3cc33eb48bfcd052c15d84e6cf46d) Thanks [@stipsan](https://github.com/stipsan)! - downgrade `slate` and `slate-react` to comply with `sanity`'s minimum 3 days since publish constraint

- Updated dependencies [[`5aff467`](https://github.com/portabletext/editor/commit/5aff467d3a0a607514224edcc2ed6ea3a8b17b4b), [`4be12e4`](https://github.com/portabletext/editor/commit/4be12e44447d8dc749c8efe4e76de26f4c0300f6)]:
  - @portabletext/block-tools@4.1.6
  - @portabletext/sanity-bridge@1.2.9

## 3.2.3

### Patch Changes

- [#1933](https://github.com/portabletext/editor/pull/1933) [`ba5c3f6`](https://github.com/portabletext/editor/commit/ba5c3f6943f4d23ba102b97fedf4fa7e787ca6e6) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.20.1

- [#1951](https://github.com/portabletext/editor/pull/1951) [`5f98a44`](https://github.com/portabletext/editor/commit/5f98a4473ca11d524975a7b65f0b9ebc9c0aa97d) Thanks [@christianhg](https://github.com/christianhg)! - fix(`delete`): ensure that expanded deletions end up in the start block

- [#1951](https://github.com/portabletext/editor/pull/1951) [`9f510fa`](https://github.com/portabletext/editor/commit/9f510fabcba5b98b56c26701738243118e9d1e27) Thanks [@christianhg](https://github.com/christianhg)! - fix: clear the internal decorator state when the selection is expanded

- Updated dependencies [[`ba5c3f6`](https://github.com/portabletext/editor/commit/ba5c3f6943f4d23ba102b97fedf4fa7e787ca6e6)]:
  - @portabletext/block-tools@4.1.5
  - @portabletext/sanity-bridge@1.2.8

## 3.2.2

### Patch Changes

- [#1944](https://github.com/portabletext/editor/pull/1944) [`93edd06`](https://github.com/portabletext/editor/commit/93edd06478ec0748242a652668af5b90b87d9d45) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo to ^19.2.1

## 3.2.1

### Patch Changes

- [#1936](https://github.com/portabletext/editor/pull/1936) [`2ad036f`](https://github.com/portabletext/editor/commit/2ad036f27f00ac156351620fdfb537097b02e9ef) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove Markdown serialization and deserialization again

## 3.2.0

### Minor Changes

- [#1934](https://github.com/portabletext/editor/pull/1934) [`9513ef4`](https://github.com/portabletext/editor/commit/9513ef4f5596b13e4d7c8c794ec5c303c46ddb0e) Thanks [@christianhg](https://github.com/christianhg)! - feat: provide Markdown serialization and deserialization out of the box

  The editor now uses [@portabletext/markdown](https://www.npmjs.com/package/@portabletext/markdown) to provide Markdown serialization/deserialization when performing copy and paste actions.

  When copying content, the editor now serializes to the following formats simultaneously:
  - `application/x-portable-text`
  - `application/json`
  - `text/markdown`
  - `text/html`
  - `text/plain`

  When pasting, the editor checks formats in the following priority order, falling back to the next format if no data is provided or no blocks can be parsed:
  1. `application/x-portable-text`
  2. `application/json`
  3. `text/markdown`
  4. `text/html`
  5. `text/plain`

  This means copying content from an external Markdown source and pasting into the editor will now preserve formatting like headings, bold, italic, links, lists, and code blocks.

### Patch Changes

- Updated dependencies [[`85fae3c`](https://github.com/portabletext/editor/commit/85fae3c7ca79ff27cd5aaf09cf64fed90bfd8862)]:
  - @portabletext/markdown@1.0.1

## 3.1.2

### Patch Changes

- [#1926](https://github.com/portabletext/editor/pull/1926) [`87a9d7a`](https://github.com/portabletext/editor/commit/87a9d7abac3895e35ebb9d68a75185f65fec0dcd) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency immer to ^11.0.1

- [#1929](https://github.com/portabletext/editor/pull/1929) [`93509e8`](https://github.com/portabletext/editor/commit/93509e84652df14a488070dc2c3a7cca0e252e5f) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update slate to v0.120.0

- [#1930](https://github.com/portabletext/editor/pull/1930) [`d7a7c89`](https://github.com/portabletext/editor/commit/d7a7c892b929194dcc335a7e291e0a9c20c5160e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.20.0

- Updated dependencies [[`d7a7c89`](https://github.com/portabletext/editor/commit/d7a7c892b929194dcc335a7e291e0a9c20c5160e)]:
  - @portabletext/block-tools@4.1.4
  - @portabletext/sanity-bridge@1.2.7

## 3.1.1

### Patch Changes

- [#1915](https://github.com/portabletext/editor/pull/1915) [`77443af`](https://github.com/portabletext/editor/commit/77443afe9941200f7eea5b22882c32d3426a883a) Thanks [@christianhg](https://github.com/christianhg)! - fix: harden outgoing patch logic surrounding clearing the editor value

## 3.1.0

### Minor Changes

- [#1922](https://github.com/portabletext/editor/pull/1922) [`6d038fd`](https://github.com/portabletext/editor/commit/6d038fdce591eedde45f73790678fbf6337ab675) Thanks [@christianhg](https://github.com/christianhg)! - feat(`delete`): add `unit: 'child'` option

### Patch Changes

- [#1922](https://github.com/portabletext/editor/pull/1922) [`c03200f`](https://github.com/portabletext/editor/commit/c03200f174b42f7b36ecb9c21c133b9848b46d90) Thanks [@christianhg](https://github.com/christianhg)! - fix: deprecate `PortableTextEditor.delete(...)`

- [#1922](https://github.com/portabletext/editor/pull/1922) [`817a538`](https://github.com/portabletext/editor/commit/817a538f860870b6d8275a22a3a6ca64300cf335) Thanks [@christianhg](https://github.com/christianhg)! - fix(`.delete()`): send Behavior Event under the hood

## 3.0.9

### Patch Changes

- [#1918](https://github.com/portabletext/editor/pull/1918) [`b0b7383`](https://github.com/portabletext/editor/commit/b0b7383acc93132b829abaffd0edb1280a223636) Thanks [@christianhg](https://github.com/christianhg)! - fix(`block.unset`): avoid unnecessary `set` patches when possible

- [#1920](https://github.com/portabletext/editor/pull/1920) [`ccea206`](https://github.com/portabletext/editor/commit/ccea206accfbd7e9774daa03e9cb3bc444161cc4) Thanks [@christianhg](https://github.com/christianhg)! - fix: use correct empty text block check when applicable

  In some cases, when inserting blocks with `placement: 'auto'`, the focus block can get removed if it is an empty text block. This fix makes sure we use the proper heuristics to determine if a text block is empty (no text). In some cases, the wrong asserter function was used, causing empty headings or list items to not be treated as empty.

- [#1916](https://github.com/portabletext/editor/pull/1916) [`4d94aa6`](https://github.com/portabletext/editor/commit/4d94aa684d2eaa95762652300660ecb86c333178) Thanks [@christianhg](https://github.com/christianhg)! - fix(`block.set`): avoid unnecessary `set` patches when possible

## 3.0.8

### Patch Changes

- [#1913](https://github.com/portabletext/editor/pull/1913) [`cb190ec`](https://github.com/portabletext/editor/commit/cb190ec4d90e7ba2b4805e993b138436f7c1c83b) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.19.0

- [#1905](https://github.com/portabletext/editor/pull/1905) [`99e1cd5`](https://github.com/portabletext/editor/commit/99e1cd59ff740c3089124debd805fde0f78aaaee) Thanks [@christianhg](https://github.com/christianhg)! - fix: add missing block `markDefs` declaratively

- [#1905](https://github.com/portabletext/editor/pull/1905) [`b9248d1`](https://github.com/portabletext/editor/commit/b9248d16869ec77299c7bc19ec34ac1bcbab03d5) Thanks [@christianhg](https://github.com/christianhg)! - fix: add missing block `style` declaratively

- Updated dependencies [[`cb190ec`](https://github.com/portabletext/editor/commit/cb190ec4d90e7ba2b4805e993b138436f7c1c83b)]:
  - @portabletext/block-tools@4.1.3
  - @portabletext/sanity-bridge@1.2.6

## 3.0.7

### Patch Changes

- [#1908](https://github.com/portabletext/editor/pull/1908) [`5fec0bd`](https://github.com/portabletext/editor/commit/5fec0bdefe69bef404037c57e7668e049434fc06) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.18.0

- [#1909](https://github.com/portabletext/editor/pull/1909) [`9b228fd`](https://github.com/portabletext/editor/commit/9b228fdd4433461c802feb86b2b35361a95a4577) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency immer to v11

- Updated dependencies [[`5fec0bd`](https://github.com/portabletext/editor/commit/5fec0bdefe69bef404037c57e7668e049434fc06)]:
  - @portabletext/block-tools@4.1.2
  - @portabletext/sanity-bridge@1.2.5

## 3.0.6

### Patch Changes

- [#1904](https://github.com/portabletext/editor/pull/1904) [`72f4cfb`](https://github.com/portabletext/editor/commit/72f4cfb74101aa176a094f440b81a51b748333c8) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.17.0

- [#1906](https://github.com/portabletext/editor/pull/1906) [`6298c34`](https://github.com/portabletext/editor/commit/6298c34c0eac5e4a87b97fe8fed22bce81155d88) Thanks [@christianhg](https://github.com/christianhg)! - fix: flush pending changes on unmount

- Updated dependencies [[`72f4cfb`](https://github.com/portabletext/editor/commit/72f4cfb74101aa176a094f440b81a51b748333c8)]:
  - @portabletext/block-tools@4.1.1
  - @portabletext/sanity-bridge@1.2.4

## 3.0.5

### Patch Changes

- [#1875](https://github.com/portabletext/editor/pull/1875) [`9ac5955`](https://github.com/portabletext/editor/commit/9ac5955011432373fb1eddf1e9501ea9d49cb667) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.16.0

- Updated dependencies [[`9ac5955`](https://github.com/portabletext/editor/commit/9ac5955011432373fb1eddf1e9501ea9d49cb667), [`e955746`](https://github.com/portabletext/editor/commit/e955746bef160d160b7079c16d30dbbaa7792d12), [`507c5bc`](https://github.com/portabletext/editor/commit/507c5bc6f72a7f6f84cf30614497f22af253173d), [`a17ca1e`](https://github.com/portabletext/editor/commit/a17ca1e37cae14fcbded8a8b1340ab8f25d2cf08), [`a82c3b6`](https://github.com/portabletext/editor/commit/a82c3b61535c2074982517750c19cd1b3f5f05fb), [`891099c`](https://github.com/portabletext/editor/commit/891099ce17dee2574921ac7d99dfce8686e995d5)]:
  - @portabletext/block-tools@4.1.0
  - @portabletext/sanity-bridge@1.2.3

## 3.0.4

### Patch Changes

- [#1894](https://github.com/portabletext/editor/pull/1894) [`8553515`](https://github.com/portabletext/editor/commit/85535157db06a3535961f8d3bc41a3f3e53220ec) Thanks [@christianhg](https://github.com/christianhg)! - fix: data loss edge case when inserting blocks on empty editor

- [#1894](https://github.com/portabletext/editor/pull/1894) [`d723c0a`](https://github.com/portabletext/editor/commit/d723c0a1e0e224167dfe98bb9de786cc7d5e1774) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove mention of old selector in typedoc

## 3.0.3

### Patch Changes

- [#1892](https://github.com/portabletext/editor/pull/1892) [`348de8e`](https://github.com/portabletext/editor/commit/348de8e0b8e8557ffb998575c6f533ecba87774d) Thanks [@christianhg](https://github.com/christianhg)! - fix: make internal span conversion less lax

## 3.0.2

### Patch Changes

- [#1890](https://github.com/portabletext/editor/pull/1890) [`adf1465`](https://github.com/portabletext/editor/commit/adf1465b4e99e3c2215442ab76e45fafbf08afa1) Thanks [@christianhg](https://github.com/christianhg)! - fix: make span parsing less lax

## 3.0.1

### Patch Changes

- [#1888](https://github.com/portabletext/editor/pull/1888) [`4cf086e`](https://github.com/portabletext/editor/commit/4cf086e9ed97d8b2fc2010ad9af6c7db7d75aa7a) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid incorrect `insert` patch for spans inserted through normalization

- [#1888](https://github.com/portabletext/editor/pull/1888) [`4a6dabd`](https://github.com/portabletext/editor/commit/4a6dabd527d286d3f7e6cc04dc93f3391f11a6c3) Thanks [@christianhg](https://github.com/christianhg)! - fix: add initial `_type` to spans inserted through normalization

- [#1888](https://github.com/portabletext/editor/pull/1888) [`1c257be`](https://github.com/portabletext/editor/commit/1c257be04dacf0b3d2ff25c3b995d901ce17bf7e) Thanks [@christianhg](https://github.com/christianhg)! - fix: parse unknown children with `text` prop as spans

- [#1888](https://github.com/portabletext/editor/pull/1888) [`9668d22`](https://github.com/portabletext/editor/commit/9668d220072b9969f71818179a668e11d8479975) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.block`): normalize text block children

- [#1888](https://github.com/portabletext/editor/pull/1888) [`57aa71e`](https://github.com/portabletext/editor/commit/57aa71ecdf0d376d8afbec5d7f53e542257cdc55) Thanks [@christianhg](https://github.com/christianhg)! - fix: parse text nodes without `_type` as spans

- [#1888](https://github.com/portabletext/editor/pull/1888) [`41dbb85`](https://github.com/portabletext/editor/commit/41dbb85fe6d686e7fa25d20e84e72e8b7171efc8) Thanks [@christianhg](https://github.com/christianhg)! - feat(`sliceBlocks`): allow `context.keyGenerator`

## 3.0.0

### Major Changes

- [#1856](https://github.com/portabletext/editor/pull/1856) [`0454f2f`](https://github.com/portabletext/editor/commit/0454f2f7f014b327c53832b3e3d16d87b614eebb) Thanks [@christianhg](https://github.com/christianhg)! - feat: remove deprecated `getSelectedSlice` selector

  The selector has been renamed to `getSelectedValue`.

- [#1856](https://github.com/portabletext/editor/pull/1856) [`c8cb899`](https://github.com/portabletext/editor/commit/c8cb899ca71a0462ea74d631916c6af71dc81993) Thanks [@christianhg](https://github.com/christianhg)! - feat: remove deprecated `maxBlocks` config

  The `maxBlocks` config hasn't worked in a while. To restrict the maximum number of blocks in the editor, it's better to use the Behavior API. An official `OneLinePlugin` exists to restrict the editor to a single block.

- [#1856](https://github.com/portabletext/editor/pull/1856) [`b5046ce`](https://github.com/portabletext/editor/commit/b5046ce61982b35b3f4851aed708e495e7b9724f) Thanks [@christianhg](https://github.com/christianhg)! - feat: remove deprecated `EditorEventListener`

  `EditorEventListener` has been superseded by `EventListenerPlugin` exported from `@portabletext/editor/plugins`.

- [#1856](https://github.com/portabletext/editor/pull/1856) [`12f50bd`](https://github.com/portabletext/editor/commit/12f50bd1a9db16da161beab737030ea204d34d5c) Thanks [@christianhg](https://github.com/christianhg)! - feat: remove deprecated `getTrimmedSelection` selector

- [#1856](https://github.com/portabletext/editor/pull/1856) [`849a881`](https://github.com/portabletext/editor/commit/849a881bccc6aa619d6a98e9d39e3256db210a6a) Thanks [@christianhg](https://github.com/christianhg)! - feat: remove deprecated `.snapshot` from '`mutation'` event

- [#1856](https://github.com/portabletext/editor/pull/1856) [`7c209bd`](https://github.com/portabletext/editor/commit/7c209bd975f08406c6ef2afad134440932ad3b6b) Thanks [@christianhg](https://github.com/christianhg)! - feat: remove deprecated plugins
  1. `DecoratorShortcutPlugin` exported from `@portabletext/editor/plugins` has been superseded by the standalone `CharacterPairDecoratorPlugin` exported from `@portabletext/plugin-character-pair-decorator`.
  2. `MarkdownPlugin` exported from `@portabletext/editor/plugins` has been superseded by the standalone `MarkdownShortcutsPlugin` exported from `@portabletext/plugin-markdown-shortcuts`.
  3. `OneLinePlugin` exported from `@portabletext/editor/plugins` has been superseded by the standalone `OneLinePlugin` exported from `@portabletext/plugin-one-line`.

- [#1856](https://github.com/portabletext/editor/pull/1856) [`ea8ad76`](https://github.com/portabletext/editor/commit/ea8ad76c379c7cf9cd451b3a3191ef2c23d5541f) Thanks [@christianhg](https://github.com/christianhg)! - feat: remove deprecated `getListIndex` selector

## 2.21.3

### Patch Changes

- [#1876](https://github.com/portabletext/editor/pull/1876) [`aaac0b5`](https://github.com/portabletext/editor/commit/aaac0b58dd2f0959317787e751f64e9f3772403b) Thanks [@christianhg](https://github.com/christianhg)! - fix: handle incoming `set` patches targeting text blocks

## 2.21.2

### Patch Changes

- [#1865](https://github.com/portabletext/editor/pull/1865) [`585f6e1`](https://github.com/portabletext/editor/commit/585f6e1c473ce025bd478341208ae86416d2ec7c) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update slate to ^0.119.0

## 2.21.1

### Patch Changes

- [#1868](https://github.com/portabletext/editor/pull/1868) [`3e12791`](https://github.com/portabletext/editor/commit/3e12791fb73989811b411ace6a3d4161b984959f) Thanks [@christianhg](https://github.com/christianhg)! - fix: ensure correct patches when inserting block on empty editor

- [#1863](https://github.com/portabletext/editor/pull/1863) [`46b5503`](https://github.com/portabletext/editor/commit/46b5503806ce8435fb55ead3a901b41581ac5631) Thanks [@christianhg](https://github.com/christianhg)! - fix(`.insertChild`): use `insert.child` event

## 2.21.0

### Minor Changes

- [#1859](https://github.com/portabletext/editor/pull/1859) [`9a98716`](https://github.com/portabletext/editor/commit/9a987169735f6ec97d916cf4ed0ea4f1da48dd72) Thanks [@christianhg](https://github.com/christianhg)! - feat(`insert.block`): add initial `at` property support

### Patch Changes

- [#1858](https://github.com/portabletext/editor/pull/1858) [`746acd3`](https://github.com/portabletext/editor/commit/746acd3a64cd8d05ee171e069f2a20c35a4e1ccf) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.14.2

- Updated dependencies [[`746acd3`](https://github.com/portabletext/editor/commit/746acd3a64cd8d05ee171e069f2a20c35a4e1ccf)]:
  - @portabletext/block-tools@4.0.2
  - @portabletext/sanity-bridge@1.2.2

## 2.20.0

### Minor Changes

- [#1853](https://github.com/portabletext/editor/pull/1853) [`2b87d38`](https://github.com/portabletext/editor/commit/2b87d387ee39f12202bcae3a1d7e82a7fc3729b9) Thanks [@christianhg](https://github.com/christianhg)! - feat(`decorator.(add|toggle)`): support proper editor selection

### Patch Changes

- [#1855](https://github.com/portabletext/editor/pull/1855) [`d1abdbc`](https://github.com/portabletext/editor/commit/d1abdbc4cb7aef5922086e3bd446ec7b24663343) Thanks [@christianhg](https://github.com/christianhg)! - fix(`delete.text`): simplify and make obsolete

- [#1855](https://github.com/portabletext/editor/pull/1855) [`f4021e5`](https://github.com/portabletext/editor/commit/f4021e53f862686bcaac087c2ff1a7033a797d04) Thanks [@christianhg](https://github.com/christianhg)! - fix: deprecate `getTrimmedSelection`

## 2.19.3

### Patch Changes

- [#1843](https://github.com/portabletext/editor/pull/1843) [`c0075a3`](https://github.com/portabletext/editor/commit/c0075a34e2d17a2616461ac6789daf52740926c1) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.14.1

- [#1848](https://github.com/portabletext/editor/pull/1848) [`e868069`](https://github.com/portabletext/editor/commit/e868069c8eab8e803e0da6d7a9376001f4a7363f) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.24.0

- Updated dependencies [[`c0075a3`](https://github.com/portabletext/editor/commit/c0075a34e2d17a2616461ac6789daf52740926c1), [`53439a0`](https://github.com/portabletext/editor/commit/53439a0a1f0e623f8cf72294572c1723a9e407bd)]:
  - @portabletext/block-tools@4.0.1
  - @portabletext/sanity-bridge@1.2.1
  - @portabletext/keyboard-shortcuts@2.1.0

## 2.19.2

### Patch Changes

- Updated dependencies [[`dd80369`](https://github.com/portabletext/editor/commit/dd80369dcb68b1d6910828a90a8ce5bf3e5fb5d6)]:
  - @portabletext/keyboard-shortcuts@2.0.1

## 2.19.1

### Patch Changes

- [#1839](https://github.com/portabletext/editor/pull/1839) [`b669b14`](https://github.com/portabletext/editor/commit/b669b14cc70a12c22a0726bc8e1cb31e336acdbc) Thanks [@christianhg](https://github.com/christianhg)! - fix: make sure delete word shortcuts work

## 2.19.0

### Minor Changes

- [#1830](https://github.com/portabletext/editor/pull/1830) [`ae4fd2c`](https://github.com/portabletext/editor/commit/ae4fd2cc37b87d26f2db7a09c20c41486c88ace8) Thanks [@christianhg](https://github.com/christianhg)! - feat(`annotation.add`): allow specifying `_key`

## 2.18.1

### Patch Changes

- [#1818](https://github.com/portabletext/editor/pull/1818) [`b4c729c`](https://github.com/portabletext/editor/commit/b4c729cfaa4429c6de8e50ece79e6da2175a5e35) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/to-html to v4

- [#1827](https://github.com/portabletext/editor/pull/1827) [`5e5d349`](https://github.com/portabletext/editor/commit/5e5d349f9d45dd472fa69820d20067b3020a03bb) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/to-html to ^4.0.1

## 2.18.0

### Minor Changes

- [#1814](https://github.com/portabletext/editor/pull/1814) [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89) Thanks [@stipsan](https://github.com/stipsan)! - Remove CJS exports, this package is now ESM-only

### Patch Changes

- [#1814](https://github.com/portabletext/editor/pull/1814) [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89) Thanks [@stipsan](https://github.com/stipsan)! - Upgrade @sanity/pkg-utils to v9

- [#1808](https://github.com/portabletext/editor/pull/1808) [`e7f0d69`](https://github.com/portabletext/editor/commit/e7f0d6993abbdf2a6aeecad22bab970c0810eca1) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.13.0

- Updated dependencies [[`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89), [`e7f0d69`](https://github.com/portabletext/editor/commit/e7f0d6993abbdf2a6aeecad22bab970c0810eca1), [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89), [`f3b1bca`](https://github.com/portabletext/editor/commit/f3b1bcabed5e90684095078d144392d7b9e09688), [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89)]:
  - @portabletext/keyboard-shortcuts@2.0.0
  - @portabletext/sanity-bridge@1.2.0
  - @portabletext/block-tools@4.0.0
  - @portabletext/patches@2.0.0
  - @portabletext/schema@2.0.0

## 2.17.2

### Patch Changes

- [#1799](https://github.com/portabletext/editor/pull/1799) [`ab4ac2d`](https://github.com/portabletext/editor/commit/ab4ac2d5dd29c65cdab7c328bdae70665d36bb9e) Thanks [@chuttam](https://github.com/chuttam)! - fix: remove `get-random-values-esm`

- Updated dependencies [[`ab4ac2d`](https://github.com/portabletext/editor/commit/ab4ac2d5dd29c65cdab7c328bdae70665d36bb9e)]:
  - @portabletext/sanity-bridge@1.1.17
  - @portabletext/block-tools@3.5.14

## 2.17.1

### Patch Changes

- [#1796](https://github.com/portabletext/editor/pull/1796) [`5beedd2`](https://github.com/portabletext/editor/commit/5beedd2778149a70e5e6464c28da8e31d9bef3ac) Thanks [@christianhg](https://github.com/christianhg)! - fix(`isSelectionExpanded`): return `false` if there's no selection

- [#1796](https://github.com/portabletext/editor/pull/1796) [`fdac1f0`](https://github.com/portabletext/editor/commit/fdac1f0f5fc264dff703b0b6e814e407964004ad) Thanks [@christianhg](https://github.com/christianhg)! - fix(`delete`): make `at` optional and adjust delete heuristics

## 2.17.0

### Minor Changes

- [#1794](https://github.com/portabletext/editor/pull/1794) [`5442326`](https://github.com/portabletext/editor/commit/5442326569c145a0c146d2523f99ca245bf92623) Thanks [@christianhg](https://github.com/christianhg)! - feat(selectors): add `getPreviousSpan`

## 2.16.0

### Minor Changes

- [#1791](https://github.com/portabletext/editor/pull/1791) [`31f61c4`](https://github.com/portabletext/editor/commit/31f61c49607b141a1500e5ec3b9703e7cdf1786c) Thanks [@christianhg](https://github.com/christianhg)! - feat(selectors): add `getBlockTextAfter`

- [#1791](https://github.com/portabletext/editor/pull/1791) [`db80acc`](https://github.com/portabletext/editor/commit/db80acc5a189d45069d30b4bfc98c42d8ff88f67) Thanks [@christianhg](https://github.com/christianhg)! - feat(selectors): add `getNextSpan`

### Patch Changes

- [#1768](https://github.com/portabletext/editor/pull/1768) [`9aee71a`](https://github.com/portabletext/editor/commit/9aee71a463dbcaadc0037170addb23f28ba40250) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency slate-react to v0.118.2

- [#1788](https://github.com/portabletext/editor/pull/1788) [`5f4cac4`](https://github.com/portabletext/editor/commit/5f4cac440d766cf8415e7392dc9f72e6327fdb8c) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.12.0

- [#1791](https://github.com/portabletext/editor/pull/1791) [`dc886f5`](https://github.com/portabletext/editor/commit/dc886f586c9f0d70a5650e438a0407366a5e60a6) Thanks [@christianhg](https://github.com/christianhg)! - fix: ensure correct marks when typing between annotations

- Updated dependencies [[`5f4cac4`](https://github.com/portabletext/editor/commit/5f4cac440d766cf8415e7392dc9f72e6327fdb8c)]:
  - @portabletext/block-tools@3.5.13
  - @portabletext/sanity-bridge@1.1.16

## 2.15.5

### Patch Changes

- [#1767](https://github.com/portabletext/editor/pull/1767) [`75b4c38`](https://github.com/portabletext/editor/commit/75b4c38be8b82aaa9d6f86ba97ba551ee2a83255) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency immer to ^10.2.0

## 2.15.4

### Patch Changes

- [#1772](https://github.com/portabletext/editor/pull/1772) [`851cad1`](https://github.com/portabletext/editor/commit/851cad1a5e77ff4f069f1882e5a147b461e9e04a) Thanks [@christianhg](https://github.com/christianhg)! - fix: produce correct patches when unsetting child properties

## 2.15.3

### Patch Changes

- [#1770](https://github.com/portabletext/editor/pull/1770) [`777b61b`](https://github.com/portabletext/editor/commit/777b61ba6c25f6a543e1a3111ad8978072999b3e) Thanks [@christianhg](https://github.com/christianhg)! - fix: produce correct patches when unsetting block properties

## 2.15.2

### Patch Changes

- [#1765](https://github.com/portabletext/editor/pull/1765) [`e84f3e5`](https://github.com/portabletext/editor/commit/e84f3e5c3070044692a7bfaa40481c79e40a4893) Thanks [@christianhg](https://github.com/christianhg)! - fix: support `set`ing properties on text blocks

- [#1762](https://github.com/portabletext/editor/pull/1762) [`84247b1`](https://github.com/portabletext/editor/commit/84247b1efcbaf61aa16e0d76b1079a8405dde82b) Thanks [@christianhg](https://github.com/christianhg)! - fix: ensure unique child \_keys

- [#1765](https://github.com/portabletext/editor/pull/1765) [`86b46a4`](https://github.com/portabletext/editor/commit/86b46a469c2afc1b1795aab28f5f85420a87fb59) Thanks [@christianhg](https://github.com/christianhg)! - fix: produce correct patches when updating block properties

- [#1762](https://github.com/portabletext/editor/pull/1762) [`fac8c2e`](https://github.com/portabletext/editor/commit/fac8c2eedea8c3fdd1f3fa496663d172b4de18f4) Thanks [@christianhg](https://github.com/christianhg)! - fix: ensure unique block \_keys

## 2.15.1

### Patch Changes

- [#1757](https://github.com/portabletext/editor/pull/1757) [`657f0e1`](https://github.com/portabletext/editor/commit/657f0e13138f51f1c8aa5a249b9c2ffa0fe0fb65) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.11.0

- [#1759](https://github.com/portabletext/editor/pull/1759) [`73c1f43`](https://github.com/portabletext/editor/commit/73c1f43d13f1adf8aad8db03597e4e858a3a41e2) Thanks [@christianhg](https://github.com/christianhg)! - fix: make sure you can insert an inline object mid-span

- Updated dependencies [[`657f0e1`](https://github.com/portabletext/editor/commit/657f0e13138f51f1c8aa5a249b9c2ffa0fe0fb65)]:
  - @portabletext/block-tools@3.5.12
  - @portabletext/sanity-bridge@1.1.15

## 2.15.0

### Minor Changes

- [#1755](https://github.com/portabletext/editor/pull/1755) [`79e3e98`](https://github.com/portabletext/editor/commit/79e3e983fae9eb3106d7741d877ff99a76d7fde5) Thanks [@christianhg](https://github.com/christianhg)! - feat(dom): add `getEditorElement`

- [#1755](https://github.com/portabletext/editor/pull/1755) [`36615f3`](https://github.com/portabletext/editor/commit/36615f3c42805434e5e597587a4c1e2fac73c75e) Thanks [@christianhg](https://github.com/christianhg)! - feat(dom): add `getSelectionRect`/`get(Start|End)BlockElement`

### Patch Changes

- [#1758](https://github.com/portabletext/editor/pull/1758) [`f9b0849`](https://github.com/portabletext/editor/commit/f9b0849c4cf5de298fb8133230d9d14ff780e25d) Thanks [@christianhg](https://github.com/christianhg)! - fix: produce correct patches when updating inline object properties

## 2.14.4

### Patch Changes

- [#1744](https://github.com/portabletext/editor/pull/1744) [`9d6cfdb`](https://github.com/portabletext/editor/commit/9d6cfdbe3fc67d88113da7f73b408f3185ddabef) Thanks [@christianhg](https://github.com/christianhg)! - fix: selection undo step edge case

- [#1745](https://github.com/portabletext/editor/pull/1745) [`82bb94d`](https://github.com/portabletext/editor/commit/82bb94d998445f0b79c215d6ab1f3eed56c020fc) Thanks [@stipsan](https://github.com/stipsan)! - Upgrade React Compiler to v1

- [#1744](https://github.com/portabletext/editor/pull/1744) [`a8a3fad`](https://github.com/portabletext/editor/commit/a8a3faddb5217fde30df34bd175e99e709983ff6) Thanks [@christianhg](https://github.com/christianhg)! - fix: selection events sometimes getting a distinct undo step

## 2.14.3

### Patch Changes

- [#1741](https://github.com/portabletext/editor/pull/1741) [`54f57e3`](https://github.com/portabletext/editor/commit/54f57e3e85cc5544c5d18881c393957218ffb34a) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid crashing if incoming child is `null`

## 2.14.2

### Patch Changes

- [#1729](https://github.com/portabletext/editor/pull/1729) [`7eab00e`](https://github.com/portabletext/editor/commit/7eab00ee9b1f1186fdac76210daa1953edc2847c) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.10.3

- Updated dependencies [[`7eab00e`](https://github.com/portabletext/editor/commit/7eab00ee9b1f1186fdac76210daa1953edc2847c)]:
  - @portabletext/block-tools@3.5.11
  - @portabletext/sanity-bridge@1.1.14

## 2.14.1

### Patch Changes

- [#1731](https://github.com/portabletext/editor/pull/1731) [`13a2c63`](https://github.com/portabletext/editor/commit/13a2c6337cc48773fe84baaa5f6ddbbc9502b683) Thanks [@christianhg](https://github.com/christianhg)! - fix: raise `delete` event when inserting text on expanded selection

- [#1731](https://github.com/portabletext/editor/pull/1731) [`0e90027`](https://github.com/portabletext/editor/commit/0e90027a750c49f0dfa1273b26b367fbbc20f59c) Thanks [@christianhg](https://github.com/christianhg)! - fix: merge undo steps when normalizing

- [#1731](https://github.com/portabletext/editor/pull/1731) [`4041334`](https://github.com/portabletext/editor/commit/4041334f4474b00b275f94532e4baddcc1b906ab) Thanks [@christianhg](https://github.com/christianhg)! - fix: use more reliable flag for when Slate is normalizing

## 2.14.0

### Minor Changes

- [#1720](https://github.com/portabletext/editor/pull/1720) [`6502159`](https://github.com/portabletext/editor/commit/650215951a623af22b0d39ebfdaa66f81dcac27c) Thanks [@christianhg](https://github.com/christianhg)! - feat(selectors): add `get(Previous|Next)InlineObjects`

### Patch Changes

- [#1719](https://github.com/portabletext/editor/pull/1719) [`5b86653`](https://github.com/portabletext/editor/commit/5b86653e964ff26c3f17c749ef1d6d05972529a9) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.23.0

- [#1720](https://github.com/portabletext/editor/pull/1720) [`d593b98`](https://github.com/portabletext/editor/commit/d593b98ea62f54b879fbdb42e91a01d47c2aeb76) Thanks [@christianhg](https://github.com/christianhg)! - fix(`select`): select before inline object if selection is facing forward

## 2.13.7

### Patch Changes

- [#1716](https://github.com/portabletext/editor/pull/1716) [`ac41e55`](https://github.com/portabletext/editor/commit/ac41e556340cb604f9bc5533241869a69ffd53af) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.child`): avoid underlying `.marks` interference

- [#1716](https://github.com/portabletext/editor/pull/1716) [`d4be819`](https://github.com/portabletext/editor/commit/d4be819bf47d3e352d767d0a62964605591b22bc) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.text`): avoid underlying `.marks` interference

- [#1716](https://github.com/portabletext/editor/pull/1716) [`13b6951`](https://github.com/portabletext/editor/commit/13b6951bd126c4be2be96eee399f42ac70aa70b3) Thanks [@christianhg](https://github.com/christianhg)! - fix(`getMarkState`): handle caret after annotation inside decorator

## 2.13.6

### Patch Changes

- [#1712](https://github.com/portabletext/editor/pull/1712) [`45fb678`](https://github.com/portabletext/editor/commit/45fb67805609171a69d81be643f08f0ac59c71da) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo to ^19.2.0

- Updated dependencies [[`45fb678`](https://github.com/portabletext/editor/commit/45fb67805609171a69d81be643f08f0ac59c71da), [`df5c167`](https://github.com/portabletext/editor/commit/df5c1673b8ee41a307fb3b4cc9f1318b8a440002)]:
  - @portabletext/block-tools@3.5.10

## 2.13.5

### Patch Changes

- [#1705](https://github.com/portabletext/editor/pull/1705) [`634a6c0`](https://github.com/portabletext/editor/commit/634a6c0ef6135d9b0e7a33654029ff8618b87efc) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.22.1

## 2.13.4

### Patch Changes

- [#1698](https://github.com/portabletext/editor/pull/1698) [`c4fd0cd`](https://github.com/portabletext/editor/commit/c4fd0cd273cb95e1d5769514c730cf9397dc279f) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.10.2

- [#1701](https://github.com/portabletext/editor/pull/1701) [`fe04fee`](https://github.com/portabletext/editor/commit/fe04fee1fa6cd2b30e83cd07313536a268ea3eed) Thanks [@christianhg](https://github.com/christianhg)! - fix(`getSelectedValue`): account for start/end spans with same \_key

- Updated dependencies [[`c4fd0cd`](https://github.com/portabletext/editor/commit/c4fd0cd273cb95e1d5769514c730cf9397dc279f)]:
  - @portabletext/block-tools@3.5.9
  - @portabletext/sanity-bridge@1.1.13

## 2.13.3

### Patch Changes

- [#1686](https://github.com/portabletext/editor/pull/1686) [`dfe17a1`](https://github.com/portabletext/editor/commit/dfe17a1a307b1a512818b37645a8efd05407a0a5) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.10.1

- [#1431](https://github.com/portabletext/editor/pull/1431) [`aa7d632`](https://github.com/portabletext/editor/commit/aa7d63267231f28e3c4a0ad47d4c70c39ae94c35) Thanks [@christianhg](https://github.com/christianhg)! - fix: export `MarkState`

- [#1693](https://github.com/portabletext/editor/pull/1693) [`77ce561`](https://github.com/portabletext/editor/commit/77ce56102785f69a4152ab9b346aef0a3a0cbf67) Thanks [@christianhg](https://github.com/christianhg)! - fix: select editor start if selection validation fails

- [#1693](https://github.com/portabletext/editor/pull/1693) [`30058e9`](https://github.com/portabletext/editor/commit/30058e90068ba9807585bce2fd9b5e6a7a525dff) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid validating selection while Slate has pending operations

- Updated dependencies [[`dfe17a1`](https://github.com/portabletext/editor/commit/dfe17a1a307b1a512818b37645a8efd05407a0a5)]:
  - @portabletext/block-tools@3.5.8
  - @portabletext/sanity-bridge@1.1.12

## 2.13.2

### Patch Changes

- [#1689](https://github.com/portabletext/editor/pull/1689) [`141c3e1`](https://github.com/portabletext/editor/commit/141c3e15f3244c8e9943db14e20d99bc22742786) Thanks [@christianhg](https://github.com/christianhg)! - fix: add back selection validation

## 2.13.1

### Patch Changes

- [#1687](https://github.com/portabletext/editor/pull/1687) [`b5a48b9`](https://github.com/portabletext/editor/commit/b5a48b9f10ab5eb2c2b19949222d7635ebf038b6) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid render functions causing unmounts

## 2.13.0

### Minor Changes

- [#1684](https://github.com/portabletext/editor/pull/1684) [`5e87231`](https://github.com/portabletext/editor/commit/5e87231bad00e06d6b29aacc84b6655fdc1b5159) Thanks [@christianhg](https://github.com/christianhg)! - feat(selectors): export `getMarkState` in beta

### Patch Changes

- [#1676](https://github.com/portabletext/editor/pull/1676) [`b9744c9`](https://github.com/portabletext/editor/commit/b9744c901b7b12197e14bf6e9ea7ec7d57217fa4) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency debug to ^4.4.3

- [#1684](https://github.com/portabletext/editor/pull/1684) [`27c50d0`](https://github.com/portabletext/editor/commit/27c50d0ae12038f6b4bada7c95ee1cdf1bbb3bbe) Thanks [@christianhg](https://github.com/christianhg)! - fix: use `unit: 'character'` for deletion of inline objects

- [#1684](https://github.com/portabletext/editor/pull/1684) [`ccd536e`](https://github.com/portabletext/editor/commit/ccd536eb7b2f8f28f74abeacf955153006e0a8f5) Thanks [@christianhg](https://github.com/christianhg)! - fix(`delete`): respect `unit: 'block'` option

- [#1684](https://github.com/portabletext/editor/pull/1684) [`60b4164`](https://github.com/portabletext/editor/commit/60b416487f0ff8dfd58f8256f548dc75bc8a3fd0) Thanks [@christianhg](https://github.com/christianhg)! - fix(`getMarkState`): support block offsets

## 2.12.3

### Patch Changes

- [#1670](https://github.com/portabletext/editor/pull/1670) [`b23cdd1`](https://github.com/portabletext/editor/commit/b23cdd1ff131304a14461bf45dabe90453e502a3) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow consecutive `insert.text` events

- Updated dependencies [[`b7997e1`](https://github.com/portabletext/editor/commit/b7997e1f37cc65a4cebc90967a81852690980262)]:
  - @portabletext/sanity-bridge@1.1.11
  - @portabletext/block-tools@3.5.7

## 2.12.2

### Patch Changes

- [#1664](https://github.com/portabletext/editor/pull/1664) [`7e57673`](https://github.com/portabletext/editor/commit/7e5767322280e1338d92c3113324653699a4d5da) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.22.0

- [#1668](https://github.com/portabletext/editor/pull/1668) [`a5886f3`](https://github.com/portabletext/editor/commit/a5886f34dba657d12d656dd36fa9890909e660cc) Thanks [@christianhg](https://github.com/christianhg)! - fix: issue with calculating "mark state"

- [#1666](https://github.com/portabletext/editor/pull/1666) [`0fa420a`](https://github.com/portabletext/editor/commit/0fa420a36895d42c359180b3012ddd1e6f353d41) Thanks [@christianhg](https://github.com/christianhg)! - fix: create undo steps if there is more than 1 action set

- [#1668](https://github.com/portabletext/editor/pull/1668) [`52bf635`](https://github.com/portabletext/editor/commit/52bf635949e9050497bb1c077f6ec7caf97acbcb) Thanks [@christianhg](https://github.com/christianhg)! - fix: issue with Enter collapsing the selection on Firefox

## 2.12.1

### Patch Changes

- [#1662](https://github.com/portabletext/editor/pull/1662) [`0dbd421`](https://github.com/portabletext/editor/commit/0dbd42147f0bf592ed9a795c53dee84d9019cb1f) Thanks [@christianhg](https://github.com/christianhg)! - fix(behaviors): let empty action sets cancel native events

- [#1662](https://github.com/portabletext/editor/pull/1662) [`d689f45`](https://github.com/portabletext/editor/commit/d689f45837e54dc80bb92188b350cc7fe5083a1c) Thanks [@christianhg](https://github.com/christianhg)! - fix: issue with reducing selection hanging on an empty line

## 2.12.0

### Minor Changes

- [#1658](https://github.com/portabletext/editor/pull/1658) [`b9af25b`](https://github.com/portabletext/editor/commit/b9af25bf0e0611e3c4f9c3993134523f0277b28c) Thanks [@christianhg](https://github.com/christianhg)! - feat: improve `insert.text` composition

  As part of the editors Core Behaviors, `insert.text` now triggers
  `insert.child` whenever the `marks` on the given span should change. This
  means, you can now `execute` `insert.text` events to circumvent that Behavior. Or `forward`/`execute` `insert.text` events from `insert.child` events.

## 2.11.0

### Minor Changes

- [#1656](https://github.com/portabletext/editor/pull/1656) [`d1a28f3`](https://github.com/portabletext/editor/commit/d1a28f3cc33d83aedd7e9db07fe56fe4ba172c88) Thanks [@christianhg](https://github.com/christianhg)! - feat: allow sending `NativeBehaviorEvent`s to the editor

## 2.10.0

### Minor Changes

- [#1640](https://github.com/portabletext/editor/pull/1640) [`74dc56a`](https://github.com/portabletext/editor/commit/74dc56a2b826ae56ee4351361fba0277bc9a1ede) Thanks [@christianhg](https://github.com/christianhg)! - fix: raise `insert.child` from `insert.(span|inline object)`

  `insert.span` and `insert.inline object` now raise `insert.child` internally.

- [#1640](https://github.com/portabletext/editor/pull/1640) [`7cdcb11`](https://github.com/portabletext/editor/commit/7cdcb114fe43d5f9a4ffa2db2dd69cfbd70c949e) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `insert.child` event

  A new `insert.child` event can now be used to insert and select spans or
  inline objects at the current editor selection.

### Patch Changes

- [#1654](https://github.com/portabletext/editor/pull/1654) [`6071455`](https://github.com/portabletext/editor/commit/6071455249417866398439cc707d94d6baf97cbf) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.9.0

- [#1640](https://github.com/portabletext/editor/pull/1640) [`52a3a72`](https://github.com/portabletext/editor/commit/52a3a72e62eaeed7b3b828a7f8e7a89315bd9978) Thanks [@christianhg](https://github.com/christianhg)! - fix(`block.set`): validate `marDefs`

  Adding `markDefs` to a text block using `block.set` now validates the `markDefs` against the schema to make sure only known annotations are added.

- [#1640](https://github.com/portabletext/editor/pull/1640) [`eaf3ff1`](https://github.com/portabletext/editor/commit/eaf3ff1a1962816cce84851308a80e9bcd27dd22) Thanks [@christianhg](https://github.com/christianhg)! - fix: derive Snapshot `selection` on demand

  In some cases, the `selection` on `snapshot.context.selection` could be
  slightly out of sync. Now, the selection is derived on demand whenever a
  Snapshot is requested.

- [#1640](https://github.com/portabletext/editor/pull/1640) [`9dbf915`](https://github.com/portabletext/editor/commit/9dbf915d548e7bfeff542b5896897a3d1234b93a) Thanks [@christianhg](https://github.com/christianhg)! - fix(behaviors): perform groups of raised or executed events without normalization

  This is useful if one event depends on a previous event. For example, raising
  `block.set` together with `insert.child` to add an annotation will happen
  without the editor normalizing the unused markDef away between the two events.

  ```ts
  defineBehavior({
    on: 'insert.span',
    guard: ({snapshot, event}) => {
      const focusTextBlock = getFocusTextBlock(snapshot)
      const markDefs =
        event.annotations?.map((annotation) => ({
          _type: annotation.name,
          _key: snapshot.context.keyGenerator(),
          ...annotation.value,
        })) ?? []

      return {markDefs, focusTextBlock}
    },
    actions: [
      ({snapshot, event}, {markDefs, focusTextBlock}) => [
        ...(focusTextBlock
          ? [
              raise({
                type: 'block.set',
                at: focusTextBlock.path,
                props: {
                  markDefs: [
                    ...(focusTextBlock.node.markDefs ?? []),
                    ...markDefs,
                  ],
                },
              }),
            ]
          : []),
        raise({
          type: 'insert.child',
          child: {
            _type: snapshot.context.schema.span.name,
            text: event.text,
            marks: [
              ...(event.decorators ?? []),
              ...markDefs.map((markDef) => markDef._key),
            ],
          },
        }),
      ],
    ],
  })
  ```

- Updated dependencies [[`6071455`](https://github.com/portabletext/editor/commit/6071455249417866398439cc707d94d6baf97cbf)]:
  - @portabletext/block-tools@3.5.6
  - @portabletext/sanity-bridge@1.1.10

## 2.9.2

### Patch Changes

- [#1649](https://github.com/portabletext/editor/pull/1649) [`8c0ee32`](https://github.com/portabletext/editor/commit/8c0ee323adf303602d81f566793316a6401dd3bd) Thanks [@christianhg](https://github.com/christianhg)! - fix(value sync): avoid throwing error when encountering invalid block

## 2.9.1

### Patch Changes

- [#1646](https://github.com/portabletext/editor/pull/1646) [`9ca66b7`](https://github.com/portabletext/editor/commit/9ca66b734332e96008315c255177202818af68e3) Thanks [@christianhg](https://github.com/christianhg)! - fix: avoid thrown error if the editor has been unmounted

  The editor attempts to validate its selection upon unexpected DOM changes. However, in some cases, this logic might run after the editor has been unmounted and removed from the DOM. In this case an error would be thrown because no editor DOM node could be found. This error has now been suppressed as there is no need to surface it to the user.

## 2.9.0

### Minor Changes

- [#1644](https://github.com/portabletext/editor/pull/1644) [`4a87bb5`](https://github.com/portabletext/editor/commit/4a87bb53c4f73e358fa5a44e078226d642dbe0f9) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `select.block` event

  You can now `send`, `raise`, `execute` and `forward` `select.block` events. Under the hood they convert into `select` events. For convenience, you can `select` the block either at the `'start'` or `'end'` (`'start'` is default).

  ```ts
  raise({
    type: 'select.block',
    at: [{_key: firstBlockKey}],
    select: 'start',
  })
  ```

### Patch Changes

- [#1644](https://github.com/portabletext/editor/pull/1644) [`5c766f0`](https://github.com/portabletext/editor/commit/5c766f034a41a913f6022d47c47afcebaf9658a4) Thanks [@christianhg](https://github.com/christianhg)! - fix(`insert.blocks`): edge cases related to target selection

## 2.8.4

### Patch Changes

- [#1638](https://github.com/portabletext/editor/pull/1638) [`d7f34d4`](https://github.com/portabletext/editor/commit/d7f34d4191d3248c69ef14125670db89517772d5) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.8.1

- [#1641](https://github.com/portabletext/editor/pull/1641) [`97288ec`](https://github.com/portabletext/editor/commit/97288ec7f1b80962e44cea7c00c42f2b22fb47aa) Thanks [@christianhg](https://github.com/christianhg)! - fix: improve history stack heuristics

  Sending custom Behavior events will now create distinct steps in the history stack:

  ```ts
  // Creates one step in the history stack
  editor.send({type: 'custom.insert block', text: 'foo'})
  // Creates another step in the history stack
  editor.send({type: 'custom.insert block', text: 'bar'})
  ```

- [#1643](https://github.com/portabletext/editor/pull/1643) [`4ccb9ab`](https://github.com/portabletext/editor/commit/4ccb9ab5b5433073901b33dd9fcdcb2350f1bf0c) Thanks [@christianhg](https://github.com/christianhg)! - fix: `send` inside `effect` now has access to `focus`/`blur` events

  ```ts
  defineBehavior({
    on: 'decorator.add',
    actions: [
      ({event}) => [
        forward(event),
        effect(({send}) => {
          send({type: 'blur'})
        }),
      ],
    ],
  })
  ```

- Updated dependencies [[`d7f34d4`](https://github.com/portabletext/editor/commit/d7f34d4191d3248c69ef14125670db89517772d5)]:
  - @portabletext/block-tools@3.5.5
  - @portabletext/sanity-bridge@1.1.9

## 2.8.3

### Patch Changes

- Updated dependencies [[`ff6aef7`](https://github.com/portabletext/editor/commit/ff6aef7fbd4a4f82947d9513e68ef581784de298)]:
  - @portabletext/block-tools@3.5.4

## 2.8.2

### Patch Changes

- [#1629](https://github.com/portabletext/editor/pull/1629) [`b032b9e`](https://github.com/portabletext/editor/commit/b032b9eda6666d97812db42f74e8ae295c42ea7e) Thanks [@christianhg](https://github.com/christianhg)! - fix: raise `annotation.add` from `PortableTextEditor.addAnnotation`

## 2.8.1

### Patch Changes

- [#1630](https://github.com/portabletext/editor/pull/1630) [`2b9d291`](https://github.com/portabletext/editor/commit/2b9d291571328d2ae7d98c5a5055bdef0229bfcf) Thanks [@christianhg](https://github.com/christianhg)! - fix(`getSelectedValue`): avoid looping through value

## 2.8.0

### Minor Changes

- [#1623](https://github.com/portabletext/editor/pull/1623) [`760a68d`](https://github.com/portabletext/editor/commit/760a68dd6a42fc6cbe4c9c012ad5c19b839a0474) Thanks [@christianhg](https://github.com/christianhg)! - feat(`isActiveAnnotation`): add configurable `mode`

- [#1593](https://github.com/portabletext/editor/pull/1593) [`9db3c37`](https://github.com/portabletext/editor/commit/9db3c378ff1e497c6f481ee21e5551c4f9b4241f) Thanks [@christianhg](https://github.com/christianhg)! - feat: allow overlapping annotations through Behaviors

### Patch Changes

- [#1623](https://github.com/portabletext/editor/pull/1623) [`d8b9bd0`](https://github.com/portabletext/editor/commit/d8b9bd0e3cc81a17c64ef325678fb96fee3f0cdd) Thanks [@christianhg](https://github.com/christianhg)! - fix(\`sliceBlocks\`): parse blocks when slicing

- [#1623](https://github.com/portabletext/editor/pull/1623) [`7874f53`](https://github.com/portabletext/editor/commit/7874f53772b401958d52d596736305a5ef2248b5) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused `markDefs` when parsing blocks

- [#1622](https://github.com/portabletext/editor/pull/1622) [`6539bfc`](https://github.com/portabletext/editor/commit/6539bfc45ef0f31d38d475a2461725529b24f2f3) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.6.1

- [#1627](https://github.com/portabletext/editor/pull/1627) [`99adbd2`](https://github.com/portabletext/editor/commit/99adbd25abaf86f7a71e085bc8813506c7409a58) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency immer to ^10.1.3

- [#1626](https://github.com/portabletext/editor/pull/1626) [`86d9cbb`](https://github.com/portabletext/editor/commit/86d9cbb00b4fcd445ec83e80c427e00dc78db0b8) Thanks [@christianhg](https://github.com/christianhg)! - fix: improve `insert.span` by internally routing it through `insert.block`

- [#1626](https://github.com/portabletext/editor/pull/1626) [`9d59889`](https://github.com/portabletext/editor/commit/9d59889de28eebcb6fcac1d73328d28d392ea2c4) Thanks [@christianhg](https://github.com/christianhg)! - fix: improve `insert.inline object` by internally routing it through `insert.block`

- Updated dependencies [[`6539bfc`](https://github.com/portabletext/editor/commit/6539bfc45ef0f31d38d475a2461725529b24f2f3)]:
  - @portabletext/block-tools@3.5.3
  - @portabletext/sanity-bridge@1.1.8

## 2.7.2

### Patch Changes

- Updated dependencies [[`24bd38d`](https://github.com/portabletext/editor/commit/24bd38ddf84d4317ed2f3205ca8333f276dfc8c7)]:
  - @portabletext/block-tools@3.5.2

## 2.7.1

### Patch Changes

- [#1619](https://github.com/portabletext/editor/pull/1619) [`1028284`](https://github.com/portabletext/editor/commit/1028284f77b3b29229ff8d8ac537f188be1df3bb) Thanks [@christianhg](https://github.com/christianhg)! - fix: `react-hooks/refs` warnings

- [#1619](https://github.com/portabletext/editor/pull/1619) [`1028284`](https://github.com/portabletext/editor/commit/1028284f77b3b29229ff8d8ac537f188be1df3bb) Thanks [@christianhg](https://github.com/christianhg)! - fix: make `focused`/`selected` state inside spans consistent

## 2.7.0

### Minor Changes

- [#1613](https://github.com/portabletext/editor/pull/1613) [`249f558`](https://github.com/portabletext/editor/commit/249f558298b525e732da9799b08d12eb271ae0cd) Thanks [@stipsan](https://github.com/stipsan)! - Update React Compiler to RC3

### Patch Changes

- [#1618](https://github.com/portabletext/editor/pull/1618) [`ddf8f7e`](https://github.com/portabletext/editor/commit/ddf8f7eadf5211d7288c2f0ef52b7a467ce81ffb) Thanks [@christianhg](https://github.com/christianhg)! - fix: `isOverlappingSelection` edge case

## 2.6.9

### Patch Changes

- [#1608](https://github.com/portabletext/editor/pull/1608) [`61f7f2d`](https://github.com/portabletext/editor/commit/61f7f2d1d90280801d4c248e337e8456ce1a6027) Thanks [@christianhg](https://github.com/christianhg)! - simplify emitted patches when deleting empty text block

- [#1608](https://github.com/portabletext/editor/pull/1608) [`a19f91b`](https://github.com/portabletext/editor/commit/a19f91bc8af459272550a560754c3a20222066f3) Thanks [@christianhg](https://github.com/christianhg)! - fix: emit mutations at a minimum every 1s

- [#1608](https://github.com/portabletext/editor/pull/1608) [`a6e9e81`](https://github.com/portabletext/editor/commit/a6e9e8179b6ea1b3212f266d3e35e6007bd2ed0b) Thanks [@christianhg](https://github.com/christianhg)! - fix: batch more mutations

## 2.6.8

### Patch Changes

- [#1605](https://github.com/portabletext/editor/pull/1605) [`e13374a`](https://github.com/portabletext/editor/commit/e13374abffbeb1a30c1ae1bc9be237d273b8c341) Thanks [@christianhg](https://github.com/christianhg)! - `data-list-index` edge cases

- [#1606](https://github.com/portabletext/editor/pull/1606) [`bb9f648`](https://github.com/portabletext/editor/commit/bb9f648bdd3046799e25a4825390114db8b0da8e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency xstate to ^5.21.0

## 2.6.7

### Patch Changes

- Updated dependencies [[`240da56`](https://github.com/portabletext/editor/commit/240da56da08164dd4c10c832e6e9044fb08244b7)]:
  - @portabletext/block-tools@3.5.1

## 2.6.6

### Patch Changes

- Updated dependencies [[`80a8e51`](https://github.com/portabletext/editor/commit/80a8e51bf5489edd20d56ea4e0c2ae1f55e3672d)]:
  - @portabletext/block-tools@3.5.0

## 2.6.5

### Patch Changes

- [#1594](https://github.com/portabletext/editor/pull/1594) [`8ebc392`](https://github.com/portabletext/editor/commit/8ebc39284ac3c286c73046e99fef4e77193d4608) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.6.0

- [#1596](https://github.com/portabletext/editor/pull/1596) [`ab013ed`](https://github.com/portabletext/editor/commit/ab013ed93b60b797a7818dfaef1fc6f721acb3a0) Thanks [@christianhg](https://github.com/christianhg)! - keep `IS_FOCUSED` `false` as long as the editor is read-only

- Updated dependencies [[`8ebc392`](https://github.com/portabletext/editor/commit/8ebc39284ac3c286c73046e99fef4e77193d4608)]:
  - @portabletext/block-tools@3.4.1
  - @portabletext/sanity-bridge@1.1.7

## 2.6.4

### Patch Changes

- [#1588](https://github.com/portabletext/editor/pull/1588) [`0e9f4f9`](https://github.com/portabletext/editor/commit/0e9f4f90aaa53446151af073503b7e3cc094c03e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update slate to v0.118.1

- [#1592](https://github.com/portabletext/editor/pull/1592) [`c92318b`](https://github.com/portabletext/editor/commit/c92318b4dc8d3aaaad2f9b885ea47c6ec9be871a) Thanks [@christianhg](https://github.com/christianhg)! - Support Mod+Backspace to delete line

- Updated dependencies [[`6938b25`](https://github.com/portabletext/editor/commit/6938b259164cd294b4f27a5e80e7aa12fd094822), [`7da6d79`](https://github.com/portabletext/editor/commit/7da6d790eab1566de522f65bf98410cc778fd303), [`d6c6235`](https://github.com/portabletext/editor/commit/d6c6235354e61975b7cea8284db3be3fc9fd85a7)]:
  - @portabletext/block-tools@3.4.0
  - @portabletext/schema@1.2.0
  - @portabletext/sanity-bridge@1.1.6

## 2.6.3

### Patch Changes

- [#1584](https://github.com/portabletext/editor/pull/1584) [`9cc2421`](https://github.com/portabletext/editor/commit/9cc2421c72122af4e2e85b10d61c7996676c6a86) Thanks [@christianhg](https://github.com/christianhg)! - Broaden the type of `PortableTextEditable.ref`

## 2.6.2

### Patch Changes

- Updated dependencies [[`b1acd3f`](https://github.com/portabletext/editor/commit/b1acd3f6e118195b3cbbc46c8dde619116ef4774)]:
  - @portabletext/sanity-bridge@1.1.5
  - @portabletext/block-tools@3.3.3

## 2.6.1

### Patch Changes

- [#1580](https://github.com/portabletext/editor/pull/1580) [`c747a78`](https://github.com/portabletext/editor/commit/c747a786f5a90355ca9bebcd0bcaa02f238e9f42) Thanks [@christianhg](https://github.com/christianhg)! - Add miss `PortableTextEditableProps.ref` type

## 2.6.0

### Minor Changes

- [#1578](https://github.com/portabletext/editor/pull/1578) [`abe7a58`](https://github.com/portabletext/editor/commit/abe7a58e60a9781144d07e93878c3e9f97a3a8f4) Thanks [@christianhg](https://github.com/christianhg)! - Validate text block fields against fields on the schema

### Patch Changes

- Updated dependencies [[`1121f93`](https://github.com/portabletext/editor/commit/1121f9306b10481d10954f95211eed2ca20446f3)]:
  - @portabletext/schema@1.1.0
  - @portabletext/block-tools@3.3.2
  - @portabletext/sanity-bridge@1.1.4

## 2.5.0

### Minor Changes

- [`5f4e282`](https://github.com/portabletext/editor/commit/5f4e282740f638bf37dadc2c836d791fafe956fb) Thanks [@christianhg](https://github.com/christianhg)! - feat: support `PortableTextEditable` callback ref

### Patch Changes

- [#1570](https://github.com/portabletext/editor/pull/1570) [`1c074b9`](https://github.com/portabletext/editor/commit/1c074b97ff2506988f7dbf4822112d13ff3c0893) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/to-html to ^2.0.17

- [#1573](https://github.com/portabletext/editor/pull/1573) [`09d4e05`](https://github.com/portabletext/editor/commit/09d4e05520b62cc4aa016da7a1d72b2590d6af92) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/to-html to v3

- [#1577](https://github.com/portabletext/editor/pull/1577) [`53cc628`](https://github.com/portabletext/editor/commit/53cc628e6a22345ecf2f62a698e1fe179bcc819d) Thanks [@stipsan](https://github.com/stipsan)! - Widen workspace peer dependency range

## 2.4.3

### Patch Changes

- [#1563](https://github.com/portabletext/editor/pull/1563) [`22d35fa`](https://github.com/portabletext/editor/commit/22d35fa95e04f31ff83930f9705619ff20055ba8) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/to-html to ^2.0.16

- [#1565](https://github.com/portabletext/editor/pull/1565) [`f74068d`](https://github.com/portabletext/editor/commit/f74068df49714be0c35640e910401c15ea008980) Thanks [@christianhg](https://github.com/christianhg)! - fix(`isOverlappingSelection`): return `false` for unknown selection

## 2.4.2

### Patch Changes

- [#1561](https://github.com/portabletext/editor/pull/1561) [`1e8ef70`](https://github.com/portabletext/editor/commit/1e8ef7083314fa47dcd9ef4d8befb68951941d77) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/to-html to ^2.0.15

## 2.4.1

### Patch Changes

- [#1542](https://github.com/portabletext/editor/pull/1542) [`7f1d5a2`](https://github.com/portabletext/editor/commit/7f1d5a2e7576e51cba249721e9279d1b42f8bd99) Thanks [@stipsan](https://github.com/stipsan)! - Update LICENSE year from 2024 to 2025

- Updated dependencies [[`7f1d5a2`](https://github.com/portabletext/editor/commit/7f1d5a2e7576e51cba249721e9279d1b42f8bd99)]:
  - @portabletext/block-tools@3.3.1
  - @portabletext/patches@1.1.7
  - @portabletext/sanity-bridge@1.1.3
  - @portabletext/schema@1.0.1

## [2.4.0](https://github.com/portabletext/editor/compare/editor-v2.3.8...editor-v2.4.0) (2025-08-19)

### Features

- add `serialize.data` and `deserialize.data` events ([8d8565b](https://github.com/portabletext/editor/commit/8d8565b90b68e945e69e7d46bd57d4d98f2cef80))
- pass `send` method to the `effect(() => {})` callback ([464e26e](https://github.com/portabletext/editor/commit/464e26e44c9d8ebb10636dd117b52a05fe903d29))

### Bug Fixes

- **behaviors:** limit what Behaviors an executed `raise` action can reach ([182cf75](https://github.com/portabletext/editor/commit/182cf75e71e1e92bf36479f7482aeddf53f413f2))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 3.3.0

## [2.3.8](https://github.com/portabletext/editor/compare/editor-v2.3.7...editor-v2.3.8) (2025-08-15)

### Bug Fixes

- reduce peer deps duplication and set min node 22 version ([#1532](https://github.com/portabletext/editor/issues/1532)) ([41aae56](https://github.com/portabletext/editor/commit/41aae568c208a3512683280319dbb018d13286da))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 3.2.1
  - devDependencies
    - @portabletext/sanity-bridge bumped to 1.1.2
  - peerDependencies
    - @portabletext/sanity-bridge bumped to 1.1.2

## [2.3.7](https://github.com/portabletext/editor/compare/editor-v2.3.6...editor-v2.3.7) (2025-08-15)

### Bug Fixes

- **deps:** move `@portabletext/sanity-bridge` to peer deps ([fd955f3](https://github.com/portabletext/editor/commit/fd955f3765a0d5700778d9c268dd40906b6a1902))
- **deps:** remove `@portabletext/toolkit` ([20a9352](https://github.com/portabletext/editor/commit/20a935231c20016c39eb65aabc1a22cfe5c2f5ad))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 3.2.0

## [2.3.6](https://github.com/portabletext/editor/compare/editor-v2.3.5...editor-v2.3.6) (2025-08-14)

### Bug Fixes

- **deps:** update sanity monorepo to ^4.4.0 ([6ba20dd](https://github.com/portabletext/editor/commit/6ba20dd704a244f4da157e1b543f89a6b4cb89db))
- **deps:** update sanity monorepo to ^4.4.1 ([697ec61](https://github.com/portabletext/editor/commit/697ec61fb74ad08ab0693377d483ab8765e2b8bd))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 3.1.0
    - @portabletext/sanity-bridge bumped to 1.1.1

## [2.3.5](https://github.com/portabletext/editor/compare/editor-v2.3.4...editor-v2.3.5) (2025-08-13)

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/sanity-bridge bumped to 1.1.0

## [2.3.4](https://github.com/portabletext/editor/compare/editor-v2.3.3...editor-v2.3.4) (2025-08-13)

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/sanity-bridge bumped to 1.0.0
    - @portabletext/schema bumped to 1.0.0

## [2.3.3](https://github.com/portabletext/editor/compare/editor-v2.3.2...editor-v2.3.3) (2025-08-12)

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 3.0.0

## [2.3.2](https://github.com/portabletext/editor/compare/editor-v2.3.1...editor-v2.3.2) (2025-08-11)

### Bug Fixes

- avoid passing Schema Definition through `@sanity/compile` ([5339ff2](https://github.com/portabletext/editor/commit/5339ff2bfb51a7e7d6fbafc47974ec47b38d15c5))

## [2.3.1](https://github.com/portabletext/editor/compare/editor-v2.3.0...editor-v2.3.1) (2025-08-11)

### Bug Fixes

- preserve first list item when deleting list from the start ([db8631a](https://github.com/portabletext/editor/commit/db8631a0e0f1df325ca0be2a983b3f68517496cb))

## [2.3.0](https://github.com/portabletext/editor/compare/editor-v2.2.0...editor-v2.3.0) (2025-08-08)

### Features

- **`delete`:** improve events when merging two text blocks ([f65959d](https://github.com/portabletext/editor/commit/f65959d2bc6c1e89673dcfc5c0d2be7c16affdb9))

## [2.2.0](https://github.com/portabletext/editor/compare/editor-v2.1.11...editor-v2.2.0) (2025-08-08)

### Features

- make the editor less aggressive when it comes to assigning new keys ([8960c07](https://github.com/portabletext/editor/commit/8960c07a40c9931d87ed4382c02f61cc00d7a9e1))

### Bug Fixes

- edge case with splitting expanded selection ([142c00a](https://github.com/portabletext/editor/commit/142c00abe76e3b66f873537f715a161a818e45a4))
- ensure unique child and markDefs keys when merging text blocks ([1c1f046](https://github.com/portabletext/editor/commit/1c1f0464e325c20ec7506b4cb39659381f99fddd))
- **split:** avoid splitting when selecting across blocks ([348e017](https://github.com/portabletext/editor/commit/348e017990090c596607789b800cc929cfd55ea3))

## [2.1.11](https://github.com/portabletext/editor/compare/editor-v2.1.10...editor-v2.1.11) (2025-08-06)

### Bug Fixes

- **deps:** update dependency xstate to ^5.20.2 ([4254da2](https://github.com/portabletext/editor/commit/4254da2409c0817bc119179592059dab47f4677b))

## [2.1.10](https://github.com/portabletext/editor/compare/editor-v2.1.9...editor-v2.1.10) (2025-08-06)

### Bug Fixes

- more `data-list-index` edge cases ([2f7df55](https://github.com/portabletext/editor/commit/2f7df5574dd50160d6004e75f940ab11de36f9f7))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 2.0.8

## [2.1.9](https://github.com/portabletext/editor/compare/editor-v2.1.8...editor-v2.1.9) (2025-08-05)

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 2.0.7

## [2.1.8](https://github.com/portabletext/editor/compare/editor-v2.1.7...editor-v2.1.8) (2025-08-05)

### Bug Fixes

- **deps:** update sanity monorepo to ^4.3.0 ([d3baa56](https://github.com/portabletext/editor/commit/d3baa561bbb6a1cafdaf08c98b21f0f68d04dfdf))
- **sync machine:** don't sync if we have pending local changes ([8a347fb](https://github.com/portabletext/editor/commit/8a347fb268363887972b31cc20ef3ed82556b9e3))
- **sync machine:** use `deleteText` rather than `Transforms.delete` ([a527d06](https://github.com/portabletext/editor/commit/a527d069714fee67db19beb599738142db781622))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 2.0.6

## [2.1.7](https://github.com/portabletext/editor/compare/editor-v2.1.6...editor-v2.1.7) (2025-08-04)

### Bug Fixes

- ensure correct selection when inserting node as part of `insertText` on Android ([bc43a1e](https://github.com/portabletext/editor/commit/bc43a1e8ad44a67d2e86443986cee7a87083194b))

## [2.1.6](https://github.com/portabletext/editor/compare/editor-v2.1.5...editor-v2.1.6) (2025-08-04)

### Bug Fixes

- remove `use-effect-event` ([ec38d0a](https://github.com/portabletext/editor/commit/ec38d0af1008d20400c881d86ee986b581d9b027))

## [2.1.5](https://github.com/portabletext/editor/compare/editor-v2.1.4...editor-v2.1.5) (2025-08-04)

### Bug Fixes

- **`data-list-index`:** only reset if previous list has different type, but same level ([b0c6ffa](https://github.com/portabletext/editor/commit/b0c6ffaf2aafa10fd6d0f90ece511531f8a9e2e7))

## [2.1.4](https://github.com/portabletext/editor/compare/editor-v2.1.3...editor-v2.1.4) (2025-08-04)

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 2.0.5

## [2.1.3](https://github.com/portabletext/editor/compare/editor-v2.1.2...editor-v2.1.3) (2025-08-04)

### Bug Fixes

- **`list item.add`:** avoid setting `level` if `listItem` is unknown ([bb6f55d](https://github.com/portabletext/editor/commit/bb6f55d5af225a66386ea2ffb73c6b0480eaa4ba))
- **`list item.add`:** preserve existing `level` ([1fdf676](https://github.com/portabletext/editor/commit/1fdf676e4ed3a70e9f8a24a664118d14c3c7f89f))
- **deps:** update dependency slate to v0.118.0 ([a4f9ef4](https://github.com/portabletext/editor/commit/a4f9ef46d4f3f6175dc3c13a9df7895f3c8a4a14))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 2.0.4
  - devDependencies
    - racejar bumped to 1.2.12

## [2.1.2](https://github.com/portabletext/editor/compare/editor-v2.1.1...editor-v2.1.2) (2025-08-04)

### Bug Fixes

- remove the need for `useEffectEvent` ([cbcc764](https://github.com/portabletext/editor/commit/cbcc764ab03bd98ec63a673351652d25959f4731))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 2.0.3

## [2.1.1](https://github.com/portabletext/editor/compare/editor-v2.1.0...editor-v2.1.1) (2025-08-04)

### Bug Fixes

- **deps:** downgrade `use-effect-event` ([c7163bf](https://github.com/portabletext/editor/commit/c7163bfef3bbaff6ab20633196c0885e1f3e9d6a))
- **deps:** update react monorepo ([8c09d21](https://github.com/portabletext/editor/commit/8c09d212832797a10abcd0c3bc3cea30a3cb610a))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 2.0.2
  - devDependencies
    - racejar bumped to 1.2.11

## [2.1.0](https://github.com/portabletext/editor/compare/editor-v2.0.0...editor-v2.1.0) (2025-08-04)

### Features

- consider range decorations changed if `payload` has changed ([#1448](https://github.com/portabletext/editor/issues/1448)) ([5795a31](https://github.com/portabletext/editor/commit/5795a31611b39245ebce486b7b8105e3b1bfdadf))

### Bug Fixes

- **deps:** update sanity monorepo to ^4.2.0 ([103216b](https://github.com/portabletext/editor/commit/103216b9040661d30d466c46f2186bbf0a9a60b4))
- only merge into empty list item when at the beginning of block ([b0bb992](https://github.com/portabletext/editor/commit/b0bb9928f64abb7950bc75cdb3b382db06cd3fa9))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 2.0.1

## [2.0.0](https://github.com/portabletext/editor/compare/editor-v1.58.0...editor-v2.0.0) (2025-07-17)

### ⚠ BREAKING CHANGES

- require sanity studio v4 ([#1415](https://github.com/portabletext/editor/issues/1415))

### Features

- require sanity studio v4 ([#1415](https://github.com/portabletext/editor/issues/1415)) ([bc7441a](https://github.com/portabletext/editor/commit/bc7441a1cf14b67261f794a23b8793108afb5213))

### Bug Fixes

- **deps:** update dependency use-effect-event to v2 ([#1444](https://github.com/portabletext/editor/issues/1444)) ([7bdffcd](https://github.com/portabletext/editor/commit/7bdffcdd5c45955a465d42d7bb6dd364866e6284))
- **deps:** Update slate to ^0.117.4 ([#1436](https://github.com/portabletext/editor/issues/1436)) ([a183fef](https://github.com/portabletext/editor/commit/a183fef5be1194024a5e2928952735814cb3077f))
- use `rolldown` instead of `api-extractor` for dts generation ([#1445](https://github.com/portabletext/editor/issues/1445)) ([6dd6b51](https://github.com/portabletext/editor/commit/6dd6b51729b53479e9dd16fedbc8fc9bda73e6c1))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 2.0.0
    - @portabletext/keyboard-shortcuts bumped to 1.1.1
    - @portabletext/patches bumped to 1.1.6

## [1.58.0](https://github.com/portabletext/editor/compare/editor-v1.57.5...editor-v1.58.0) (2025-07-11)

### Features

- **selectors:** add `getSelection(Start|End)Child` ([9f72a04](https://github.com/portabletext/editor/commit/9f72a04e13698b3fb5e75261f6c72c67038cdc1f))

### Bug Fixes

- **types:** export `PortableTextTextBlock` ([5d0cb83](https://github.com/portabletext/editor/commit/5d0cb83835ff164959a05cb2328974c906cc602a))

## [1.57.5](https://github.com/portabletext/editor/compare/editor-v1.57.4...editor-v1.57.5) (2025-07-10)

### Bug Fixes

- **`delete`:** deleting selection hanging around block object ([afec606](https://github.com/portabletext/editor/commit/afec6060c095656da0a403fcf51fc1f9d578a75b))
- **deps:** update sanity monorepo to ^3.98.1 ([6fc3671](https://github.com/portabletext/editor/commit/6fc367160ac3ffcb88176fc4d06a99f5c78f5247))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.38

## [1.57.4](https://github.com/portabletext/editor/compare/editor-v1.57.3...editor-v1.57.4) (2025-07-10)

### Bug Fixes

- improve `EditorSelection`-&gt;Slate Range conversion ([915aaeb](https://github.com/portabletext/editor/commit/915aaeb4b46ac09ca4ba38c3ff21eab9614587e5))
- remove circular dependencies ([88d4df0](https://github.com/portabletext/editor/commit/88d4df08587ef4706aaed7c11f8e2e5fb920aca4))

## [1.57.3](https://github.com/portabletext/editor/compare/editor-v1.57.2...editor-v1.57.3) (2025-07-09)

### Bug Fixes

- use `@portabletext/keyboard-shortcuts` ([54d55e8](https://github.com/portabletext/editor/commit/54d55e81c4f517cc7eb7e9212dc92305904f0935))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/keyboard-shortcuts bumped to 1.1.0

## [1.57.2](https://github.com/portabletext/editor/compare/editor-v1.57.1...editor-v1.57.2) (2025-07-08)

### Bug Fixes

- **deps:** allow studio v4 in peer dep ranges ([#1414](https://github.com/portabletext/editor/issues/1414)) ([00b9512](https://github.com/portabletext/editor/commit/00b9512b554420f1f0c8577cda8f6f206326549f))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.37

## [1.57.1](https://github.com/portabletext/editor/compare/editor-v1.57.0...editor-v1.57.1) (2025-07-08)

### Bug Fixes

- **deps:** update dependency xstate to ^5.20.1 ([81533cd](https://github.com/portabletext/editor/commit/81533cd131126967230a57f7c4bc3c4611c5aec5))
- **deps:** update sanity monorepo to ^3.98.0 ([6d57e9b](https://github.com/portabletext/editor/commit/6d57e9b83830e7e45b93ae77466afe53e8a06ef0))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.36
  - devDependencies
    - racejar bumped to 1.2.10

## [1.57.0](https://github.com/portabletext/editor/compare/editor-v1.56.0...editor-v1.57.0) (2025-07-08)

### Features

- **`EditorSchema`:** support field titles ([6446f72](https://github.com/portabletext/editor/commit/6446f72343f0902113a2d1109a325184497d90ea))
- introduce `@portabletext/toolbar` and `@portabletext/keyboard-shortcuts` ([f263bae](https://github.com/portabletext/editor/commit/f263bae16a659b52a18bb8e0ec8b600e30756330))

## [1.56.0](https://github.com/portabletext/editor/compare/editor-v1.55.16...editor-v1.56.0) (2025-07-07)

### Features

- improve Core List Behaviors ([3db1772](https://github.com/portabletext/editor/commit/3db1772a83e1d616ab6412d8a9508c40e8b9cb14))

### Bug Fixes

- **deps:** update sanity monorepo to ^3.97.1 ([e8627eb](https://github.com/portabletext/editor/commit/e8627ebbaf8b097414aec0282a8c22f883f8e2ff))
- preserve annotations when inserting text block into text block ([ecf104f](https://github.com/portabletext/editor/commit/ecf104f5daa2b9dade183c837b439c95776cd9b8))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.35

## [1.55.16](https://github.com/portabletext/editor/compare/editor-v1.55.15...editor-v1.55.16) (2025-07-04)

### Bug Fixes

- **`PortableTextEditor.delete`:** issue with deleting the last block ([8f02185](https://github.com/portabletext/editor/commit/8f02185e21eab7d5ac26048bc4ce6cb0c5869c2d))

## [1.55.15](https://github.com/portabletext/editor/compare/editor-v1.55.14...editor-v1.55.15) (2025-07-04)

### Bug Fixes

- **`drag.drop`:** select drop position before deleting drag origin ([d4e6dc4](https://github.com/portabletext/editor/commit/d4e6dc485b68c0d43e48bde4074fdf02d38c39d5))
- make internal `EditorSelection`-&gt;Slate Range logic more robust ([ad294e8](https://github.com/portabletext/editor/commit/ad294e8c4c96f05fc0a8c35032a4a36292f9263f))

## [1.55.14](https://github.com/portabletext/editor/compare/editor-v1.55.13...editor-v1.55.14) (2025-07-03)

### Bug Fixes

- correctly assert active marks on expanded selections ([5a2a093](https://github.com/portabletext/editor/commit/5a2a093d5f2536bda3919f34b5e65b7734b0851a))
- move experimental `decoratorState` to `EditorSnapshot` ([674b61f](https://github.com/portabletext/editor/commit/674b61f313d1afb4f66a4da5ecb9e4a8d8508087))

## [1.55.13](https://github.com/portabletext/editor/compare/editor-v1.55.12...editor-v1.55.13) (2025-07-03)

### Bug Fixes

- avoid imperative emit in XState which causes warnings ([9bc4ac0](https://github.com/portabletext/editor/commit/9bc4ac018058268863105ef2e9bd7b3b04dff399))

## [1.55.12](https://github.com/portabletext/editor/compare/editor-v1.55.11...editor-v1.55.12) (2025-07-02)

### Bug Fixes

- **`patches`:** make sure you can `unset` the last block by path ([b030c70](https://github.com/portabletext/editor/commit/b030c70d3161f31c9a0f0ffe96326190cc0d9682))
- **deps:** update sanity monorepo to ^3.96.0 ([c0d7527](https://github.com/portabletext/editor/commit/c0d7527f1e4aef1c3e999d1e3286ac60ca4037a5))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.34

## [1.55.11](https://github.com/portabletext/editor/compare/editor-v1.55.10...editor-v1.55.11) (2025-06-30)

### Bug Fixes

- **`renderBlock`:** pass parsed text block value ([b136238](https://github.com/portabletext/editor/commit/b136238de34588278687c8dca46d0f6138d1b4ed))

## [1.55.10](https://github.com/portabletext/editor/compare/editor-v1.55.9...editor-v1.55.10) (2025-06-30)

### Bug Fixes

- **deps:** update dependency slate-react to v0.117.3 ([9b3d1b5](https://github.com/portabletext/editor/commit/9b3d1b5c2a406b597c0059b7c6b14fa9ea55251a))
- **history:** don't merge steps with different IDs ([7ead8a0](https://github.com/portabletext/editor/commit/7ead8a05c1e38ce7d826174f29f8c307dc736ccb))

## [1.55.9](https://github.com/portabletext/editor/compare/editor-v1.55.8...editor-v1.55.9) (2025-06-28)

### Bug Fixes

- **`renderInlineObject`:** avoid stale `focused` state ([ebce50b](https://github.com/portabletext/editor/commit/ebce50b58def31a04c320bb24f9f3e03ac29c3f9))
- **perf:** check if rendered element is text block before other element types ([16188bb](https://github.com/portabletext/editor/commit/16188bbbe77acbb1adf4cf3d28162198548ff6ec))
- **perf:** only sort Behaviors if the set changes ([169290c](https://github.com/portabletext/editor/commit/169290ca2f2a7de803c5eb3724ace123e4784ec9))

## [1.55.8](https://github.com/portabletext/editor/compare/editor-v1.55.7...editor-v1.55.8) (2025-06-27)

### Bug Fixes

- **perf:** skip building index maps on text operations ([222f854](https://github.com/portabletext/editor/commit/222f854a2e85720f8e91d60debe98c889476501f))

## [1.55.7](https://github.com/portabletext/editor/compare/editor-v1.55.6...editor-v1.55.7) (2025-06-27)

### Bug Fixes

- add deprecation messages ([c33bf65](https://github.com/portabletext/editor/commit/c33bf65a251229244fa8dedc3c673ed69f1e6d67))
- **deps:** update sanity monorepo to ^3.95.0 ([a1605c6](https://github.com/portabletext/editor/commit/a1605c6a4c7a5c51e210881b1a76892b0c0ff24b))
- **deps:** Update slate to v0.117.2 ([3344c7c](https://github.com/portabletext/editor/commit/3344c7cfc2a722e67ba588029364489c02ec13d1))
- manually handle undo/redo keyboard shortcuts ([07502fa](https://github.com/portabletext/editor/commit/07502faf462eb5cbf109a6db2e75d56b5e16289c))
- remove circular dependencies ([939f569](https://github.com/portabletext/editor/commit/939f569a3d39b44198f70be61158784d512792c6))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.33

## [1.55.6](https://github.com/portabletext/editor/compare/editor-v1.55.5...editor-v1.55.6) (2025-06-26)

### Bug Fixes

- **types:** export `InsertPlacement` ([e1745f4](https://github.com/portabletext/editor/commit/e1745f45cea567be279b141fb8dae2f402362425))
- **types:** export individual schema definitions ([5bc33ca](https://github.com/portabletext/editor/commit/5bc33caacd85b3d3494bcceb759fa50d5c4b244b))
- **types:** export individual schema types ([6cd4741](https://github.com/portabletext/editor/commit/6cd47417d54e4b0da2f6f9168eab02d850faa624))
- **types:** narrow schema field types ([ee21558](https://github.com/portabletext/editor/commit/ee21558d201ce882c27c1ccedc394e2a709536ff))

## [1.55.5](https://github.com/portabletext/editor/compare/editor-v1.55.4...editor-v1.55.5) (2025-06-25)

### Bug Fixes

- **perf:** use dedicated function for slicing text blocks ([c165c8a](https://github.com/portabletext/editor/commit/c165c8adc32adecd21c2846d95e2f4aeb6205af7))

## [1.55.4](https://github.com/portabletext/editor/compare/editor-v1.55.3...editor-v1.55.4) (2025-06-25)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.94.2 ([cf34861](https://github.com/portabletext/editor/commit/cf3486130db235ba01cb77e8a42ecbaedf76e8ea))
- **regression:** allow splitting all text blocks in the middle ([bd65785](https://github.com/portabletext/editor/commit/bd6578507aa5e0ec1869366010ff9c9594a1deea))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.32
  - devDependencies
    - racejar bumped to 1.2.9

## [1.55.3](https://github.com/portabletext/editor/compare/editor-v1.55.2...editor-v1.55.3) (2025-06-24)

### Bug Fixes

- **behaviors:** allow `execute` of abstract events ([9934881](https://github.com/portabletext/editor/commit/9934881e6ad4b33c06eb646b37120539d88c8f15))

## [1.55.2](https://github.com/portabletext/editor/compare/editor-v1.55.1...editor-v1.55.2) (2025-06-24)

### Bug Fixes

- **perf:** reuse index map instances ([50c74e6](https://github.com/portabletext/editor/commit/50c74e6ade221cfaef69a63d901ff2175910d477))
- **perf:** speed up Slate path conversion ([0c70f91](https://github.com/portabletext/editor/commit/0c70f9134287ed4645152abc85ae84bb5c1ed70b))

## [1.55.1](https://github.com/portabletext/editor/compare/editor-v1.55.0...editor-v1.55.1) (2025-06-24)

### Dependencies

- The following workspace dependencies were updated
  - devDependencies
    - racejar bumped to 1.2.8

## [1.55.0](https://github.com/portabletext/editor/compare/editor-v1.54.5...editor-v1.55.0) (2025-06-23)

### Features

- add `data-list-index` on text blocks ([9cb651d](https://github.com/portabletext/editor/commit/9cb651d4e66fb8137fc67f549fb5deb820a11533))

### Bug Fixes

- deprecate `getListIndex` ([6c2e678](https://github.com/portabletext/editor/commit/6c2e678c17b43dff989f067087d4ccf2db8be20b))
- **perf:** add `EditorSnapshot.blockIndexMap` for faster look-ups ([496c0d8](https://github.com/portabletext/editor/commit/496c0d857748f3558930c6c1b5be8c946b22510d))
- **perf:** calculate block indeces and list indices in one pass ([762304d](https://github.com/portabletext/editor/commit/762304d473729cad2363ff91746145bf6c3050bf))

## [1.54.5](https://github.com/portabletext/editor/compare/editor-v1.54.4...editor-v1.54.5) (2025-06-22)

### Bug Fixes

- **deps:** update dependency @xstate/react to v6 ([8969fe1](https://github.com/portabletext/editor/commit/8969fe16600e338b631618d9d37205fe6aa40c75))
- **deps:** Update xstate ([93f7203](https://github.com/portabletext/editor/commit/93f7203285b7d8211901a744aa4a454c286578f8))

## [1.54.4](https://github.com/portabletext/editor/compare/editor-v1.54.3...editor-v1.54.4) (2025-06-22)

### Bug Fixes

- **deps:** Update slate ([9199786](https://github.com/portabletext/editor/commit/91997862559f67831e48fda22447d3e63778a372))
- make Range Decorations work again after Slate upgrade ([272aa63](https://github.com/portabletext/editor/commit/272aa636fa5a7b907674b825b4b16feb8736f060))

## [1.54.3](https://github.com/portabletext/editor/compare/editor-v1.54.2...editor-v1.54.3) (2025-06-20)

### Bug Fixes

- **types:** export `FieldDefinition` ([59abb33](https://github.com/portabletext/editor/commit/59abb33499e433f8649d344b3e436bcaaf9f4781))

## [1.54.2](https://github.com/portabletext/editor/compare/editor-v1.54.1...editor-v1.54.2) (2025-06-20)

### Bug Fixes

- **`renderBlock`:** avoid stale `focused` state ([a9dbda4](https://github.com/portabletext/editor/commit/a9dbda4900260d8b22a35fb6cb3056956bad0a9e))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/patches bumped to 1.1.5

## [1.54.1](https://github.com/portabletext/editor/compare/editor-v1.54.0...editor-v1.54.1) (2025-06-19)

### Bug Fixes

- Revert "fix(perf): avoid unnecessary calls to `onChange()`" ([df64b80](https://github.com/portabletext/editor/commit/df64b80ee62defbe7c3c2a659d424aea78d79b8d))

## [1.54.0](https://github.com/portabletext/editor/compare/editor-v1.53.1...editor-v1.54.0) (2025-06-19)

### Features

- add `annotation.set` event ([2f2e2e0](https://github.com/portabletext/editor/commit/2f2e2e029d6a7f9e93c675a7a4fbf73713b77624))
- add `child.set` event matching the behavior of `block.set` ([63f4fc8](https://github.com/portabletext/editor/commit/63f4fc8276ba8aa4826e2e0ee091e020cf5fd092))
- add `child.unset` event matching `block.unset` ([d727fe4](https://github.com/portabletext/editor/commit/d727fe43b1ec92b74d65cb9d1c4c83b4d59463fb))
- expose `editor.dom` utilities ([bf9b847](https://github.com/portabletext/editor/commit/bf9b8476ef02235215bfb97ec91f28fd3b08bca6))

### Bug Fixes

- **`dom`:** catch thrown errors ([7322f51](https://github.com/portabletext/editor/commit/7322f51b94966488ce8a9118de914e93b855d4eb))
- avoid Slate-&gt;PT transformation on each patch ([bbc9d51](https://github.com/portabletext/editor/commit/bbc9d518627272c7dca2cc65647be8410f82b431))
- **behaviors:** allow `forward` in combination with `effect` ([81f2612](https://github.com/portabletext/editor/commit/81f2612f52224cc3df9aabbdcdd44776d5b7368e))
- **perf:** avoid unnecessary calls to `onChange()` ([afd9e0a](https://github.com/portabletext/editor/commit/afd9e0a14378eec2d7fc8e59d02e47867907aef5))
- remove selection provider ([ad94d17](https://github.com/portabletext/editor/commit/ad94d17be387bd2252aef2453f2a3283ec7d8195))
- **types:** export `BlockPath` ([40e4889](https://github.com/portabletext/editor/commit/40e488907fae38e1893f9b84c9898e5621f24797))
- **types:** export `ChildPath` ([e260458](https://github.com/portabletext/editor/commit/e260458982fab5a30f58006a0d42e65e9fbec6da))
- **types:** export `PortableTextObject` ([a545084](https://github.com/portabletext/editor/commit/a545084fed87b4c6f09149d230d33e41b6f6c4e1))

### Dependencies

- The following workspace dependencies were updated
  - devDependencies
    - racejar bumped to 1.2.7

## [1.53.1](https://github.com/portabletext/editor/compare/editor-v1.53.0...editor-v1.53.1) (2025-06-18)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#1141](https://github.com/portabletext/editor/issues/1141)) ([44c085c](https://github.com/portabletext/editor/commit/44c085cc014ed1db6dba85da959790c0badf6eb0))
- **deps:** update sanity monorepo to ^3.93.0 ([c2b2785](https://github.com/portabletext/editor/commit/c2b2785c964d54a011677f3e75de35353b577f04))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.31

## [1.53.0](https://github.com/portabletext/editor/compare/editor-v1.52.8...editor-v1.53.0) (2025-06-13)

### Features

- allow splitting text block with an inline object selected ([203ecf7](https://github.com/portabletext/editor/commit/203ecf78f6c5710129c7f9b552856a7e7d03215d))

### Bug Fixes

- **`split`:** avoid extra newline when splitting expanded selection starting on block object ([807d48a](https://github.com/portabletext/editor/commit/807d48ada21afcd6c61f27ad6981a4df3ee1aee0))
- **`split`:** remove built-in opinions on splitting objects ([4a5128f](https://github.com/portabletext/editor/commit/4a5128f465c31697b89db353462a45ad0a050753))
- raise `insert.break` when hitting Enter on inline object ([41d7f78](https://github.com/portabletext/editor/commit/41d7f7802e558afd829733a4dcce37b81487269e))

## [1.52.8](https://github.com/portabletext/editor/compare/editor-v1.52.7...editor-v1.52.8) (2025-06-13)

### Bug Fixes

- allow `renderListItem`/`renderStyle` without `renderBlock` ([7faa49c](https://github.com/portabletext/editor/commit/7faa49cb3923802e668c5b2c38ed4e4cc2d056a9))

## [1.52.7](https://github.com/portabletext/editor/compare/editor-v1.52.6...editor-v1.52.7) (2025-06-12)

### Bug Fixes

- manually select empty editor on initial focus ([e311a43](https://github.com/portabletext/editor/commit/e311a43bbf8f5dd556c90ce8cfab6363d99e9d1f))

### Dependencies

- The following workspace dependencies were updated
  - devDependencies
    - racejar bumped to 1.2.6

## [1.52.6](https://github.com/portabletext/editor/compare/editor-v1.52.5...editor-v1.52.6) (2025-06-12)

### Bug Fixes

- emit selection last ([e59d4bc](https://github.com/portabletext/editor/commit/e59d4bc2aaac5f3e39bff084dfa80a1974da2ffa))
- improve `PortableTextEditor.isAnnotationActive` using Selector ([ce1a08f](https://github.com/portabletext/editor/commit/ce1a08f1e8d6116a29fdae6b3f491cd9193ecc8a))
- improve `PortableTextEditor.isMarkActive` for expanded selection ([85d1595](https://github.com/portabletext/editor/commit/85d159539f251ac89807af3cc46799d9a7497d5f))

## [1.52.5](https://github.com/portabletext/editor/compare/editor-v1.52.4...editor-v1.52.5) (2025-06-12)

### Bug Fixes

- always emit `selection` event after `focused` event ([73331c9](https://github.com/portabletext/editor/commit/73331c90119f324a62e83b7632833babd84c221c))

## [1.52.4](https://github.com/portabletext/editor/compare/editor-v1.52.3...editor-v1.52.4) (2025-06-11)

### Bug Fixes

- Revert "fix(deps): update dependency use-effect-event to v2" ([519f10c](https://github.com/portabletext/editor/commit/519f10c59720e7d561f95a4195540a07d54ef0a9))

## [1.52.3](https://github.com/portabletext/editor/compare/editor-v1.52.2...editor-v1.52.3) (2025-06-11)

### Bug Fixes

- avoid moving selection to the top after initial focus ([431c0cf](https://github.com/portabletext/editor/commit/431c0cf01a5347ba02f93a636bb1d0f527489f0f))

## [1.52.2](https://github.com/portabletext/editor/compare/editor-v1.52.1...editor-v1.52.2) (2025-06-11)

### Bug Fixes

- **`delete.block`:** guard against an empty editor state ([a29b164](https://github.com/portabletext/editor/commit/a29b1641d721c6dad44ecbd7979fde7163fcbb99))
- remove unneeded normalization logic ([1f54f07](https://github.com/portabletext/editor/commit/1f54f077471d0c78eb4f5c7af1f7cf9b0c789273))

## [1.52.1](https://github.com/portabletext/editor/compare/editor-v1.52.0...editor-v1.52.1) (2025-06-11)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.92.0 ([8aebf95](https://github.com/portabletext/editor/commit/8aebf95a4dfe6afa16708a56586c39fc7a934029))
- **perf:** bypass parsing of editor node ([e3b1e17](https://github.com/portabletext/editor/commit/e3b1e17fd0ac74cff4ff330b58c9c61d5f7615a8))
- **perf:** don't parse during render ([f4e0934](https://github.com/portabletext/editor/commit/f4e09349938fcd85d7b757d83a40ae7c38e59056))
- **perf:** limit type guard parsing ([1da47f8](https://github.com/portabletext/editor/commit/1da47f8c366fb69774a5671f87bbbe28ee8dadb2))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.30

## [1.52.0](https://github.com/portabletext/editor/compare/editor-v1.51.0...editor-v1.52.0) (2025-06-10)

### Features

- **behaviors:** improve dnd configurability and add new `dom` API ([2731c3f](https://github.com/portabletext/editor/commit/2731c3f45108d103d13e2f1b5b4189d1a62d92a0))

## [1.51.0](https://github.com/portabletext/editor/compare/editor-v1.50.8...editor-v1.51.0) (2025-06-10)

### Features

- **`insert.blocks`:** support `select` option ([c9d5735](https://github.com/portabletext/editor/commit/c9d5735a42d60e1a541f231e3c3fa7b474cd6fb7))

### Bug Fixes

- **`insert.block`:** issue with splitting text blocks after Slate upgrade ([2ef05b1](https://github.com/portabletext/editor/commit/2ef05b17a7025edb21f8c99bd2ac10f39349b33e))
- **deps:** update dependency slate to v0.115.1 ([5357d15](https://github.com/portabletext/editor/commit/5357d154f5148bd859357c82ee74a60d56785988))
- **deps:** update dependency use-effect-event to v2 ([#1222](https://github.com/portabletext/editor/issues/1222)) ([63e4551](https://github.com/portabletext/editor/commit/63e4551a8575ece56b8be41de28812abd1a70b0b))
- **deps:** update sanity monorepo to ^3.91.0 ([87993d6](https://github.com/portabletext/editor/commit/87993d620967cc6dba5e75e284fd7393652a3733))
- **deps:** Update xstate ([7a6875e](https://github.com/portabletext/editor/commit/7a6875ebe8cb9880b775eff3a2148196709ecf84))
- remove `EditorSnapshot.beta.hasTag` ([440f110](https://github.com/portabletext/editor/commit/440f110ae516714fa50d8259bedd1298dac78769))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.29

## [1.50.8](https://github.com/portabletext/editor/compare/editor-v1.50.7...editor-v1.50.8) (2025-05-29)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.90.0 ([2c4f256](https://github.com/portabletext/editor/commit/2c4f25688fa18f84f1d8f50fc05ee343c1432ff2))
- improve internal and external types ([e490f29](https://github.com/portabletext/editor/commit/e490f295df95f4f90456dd59f4908e7c8daac598))
- **selectors:** simplify `getListState` as `getListIndex` ([e0d81bd](https://github.com/portabletext/editor/commit/e0d81bd80197912a02bbd8aef42814e58639e538))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.28
    - @portabletext/patches bumped to 1.1.4

## [1.50.7](https://github.com/portabletext/editor/compare/editor-v1.50.6...editor-v1.50.7) (2025-05-26)

### Bug Fixes

- **`event.patches`:** improve `set`ing and `unset`ing child properties ([ebe0275](https://github.com/portabletext/editor/commit/ebe027552dc173bdf44b548396cc79cd0437f275))
- **`update value`:** avoid double placeholder when clearing lonely block object ([ecf0d9d](https://github.com/portabletext/editor/commit/ecf0d9dc9ab105cbf61b825a9495fcfa0a51f424))
- **`util.isSelectionCollapsed`:** compare paths correctly ([e3c3000](https://github.com/portabletext/editor/commit/e3c30007d4b09f9ca197bd5a36ec0c211da8650f))
- **behaviors:** remove Slate `TextUnit` type dependency ([a8f36d2](https://github.com/portabletext/editor/commit/a8f36d291a65ba82359b48576925085a5af6d5cc))
- **behaviors:** turn `delete.(backward|forward)` into an Abstract Events ([7ab5af4](https://github.com/portabletext/editor/commit/7ab5af40240d8651114e1373b3bc02e633ce37c5))
- **behaviors:** turn `delete.block` into an Abstract Event ([84abff3](https://github.com/portabletext/editor/commit/84abff30f7d48241cfec473be729d29369c2092b))

## [1.50.6](https://github.com/portabletext/editor/compare/editor-v1.50.5...editor-v1.50.6) (2025-05-22)

### Bug Fixes

- **`insert.block`:** issue with inserting into empty editor ([2289dfd](https://github.com/portabletext/editor/commit/2289dfdd9bc1985be19e35990e1365a43a4441e4))

## [1.50.5](https://github.com/portabletext/editor/compare/editor-v1.50.4...editor-v1.50.5) (2025-05-21)

### Bug Fixes

- mark `activeAnnotations` and `activeDecorators` as `[@beta](https://github.com/beta)` ([aadcf36](https://github.com/portabletext/editor/commit/aadcf366437afee05c98aed48e53cc2a5db38b22))
- **perf:** calculate `MarkState` once per snapshot ([77aff48](https://github.com/portabletext/editor/commit/77aff4844605d312df3b8e9130abaacd12af152c))
- **perf:** calculate `MarkState` once Slate Operation ([4de7395](https://github.com/portabletext/editor/commit/4de7395ab8a83679630c69fad1996b68ee3e418b))
- scenario with toggling same decorator at the edge of annotation ([33b8938](https://github.com/portabletext/editor/commit/33b893824d4ce3b4ef3b3d9c920ae3fc7a74f134))

## [1.50.4](https://github.com/portabletext/editor/compare/editor-v1.50.3...editor-v1.50.4) (2025-05-21)

### Bug Fixes

- `PortableTextEditor.onChange` emission ([161c990](https://github.com/portabletext/editor/commit/161c990463378aa6a462a4763de22879c35235ee))
- **perf:** avoid on-the-fly Slate-&gt;Portable Text conversions for `snapshot`s ([ec89f03](https://github.com/portabletext/editor/commit/ec89f033979502c94c785d022b9886f131fd0621))

## [1.50.3](https://github.com/portabletext/editor/compare/editor-v1.50.2...editor-v1.50.3) (2025-05-21)

### Bug Fixes

- deprecate loading events ([f44d692](https://github.com/portabletext/editor/commit/f44d692f45f9a53421c19382b96d72ccd9c13826))
- deprecate old `unset` change ([94354b7](https://github.com/portabletext/editor/commit/94354b78d5c07041510c83a8ade89aab29838ee2))
- **deps:** update dependency debug to ^4.4.1 ([106f220](https://github.com/portabletext/editor/commit/106f2201ac86fc069838fd77f1d8a7f05e526331))
- **deps:** update sanity monorepo to ^3.89.0 ([23d9cb8](https://github.com/portabletext/editor/commit/23d9cb80d99705c055e8746e1b4fd438ed414640))
- **deps:** Update xstate ([966ee5c](https://github.com/portabletext/editor/commit/966ee5cc64bd689070048617f2f9b7d281306cc4))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.27

## [1.50.2](https://github.com/portabletext/editor/compare/editor-v1.50.1...editor-v1.50.2) (2025-05-16)

### Bug Fixes

- remove premature deprecation ([d77cd42](https://github.com/portabletext/editor/commit/d77cd42d0ce20a99868e36396653f0e474bd2d32))

## [1.50.1](https://github.com/portabletext/editor/compare/editor-v1.50.0...editor-v1.50.1) (2025-05-16)

### Bug Fixes

- **`insert.blocks`:** issue with inserting into empty editor ([164f2ff](https://github.com/portabletext/editor/commit/164f2ffb1833946253c8190c495e46e78c512f89))
- deprecate `snapshop` on `pacthes` event ([063bdd5](https://github.com/portabletext/editor/commit/063bdd54d5d0f9560c3e2a1afbf6b954b351e02f))

## [1.50.0](https://github.com/portabletext/editor/compare/editor-v1.49.13...editor-v1.50.0) (2025-05-15)

### Features

- add `data-(level|list-item|style)` on text blocks ([43d6ef1](https://github.com/portabletext/editor/commit/43d6ef15e5c73415cb21211421b4ea1a5052f4ae))
- **selectors:** add `getListState` ([dae0438](https://github.com/portabletext/editor/commit/dae0438112b9748bda2d9152ecf88749c8fc766a))

### Bug Fixes

- improve `BlockRenderProps.path` type ([98d5a5c](https://github.com/portabletext/editor/commit/98d5a5c0438b2de34f59da396edbb2f590a73046))

## [1.49.13](https://github.com/portabletext/editor/compare/editor-v1.49.12...editor-v1.49.13) (2025-05-14)

### Bug Fixes

- mitigate double `selection` event ([a6711ce](https://github.com/portabletext/editor/commit/a6711cedfb2ea52ffdaafeb3bf617d8409145f0e))

## [1.49.12](https://github.com/portabletext/editor/compare/editor-v1.49.11...editor-v1.49.12) (2025-05-14)

### Bug Fixes

- deprecate unused `error` event ([0cc55b7](https://github.com/portabletext/editor/commit/0cc55b71592b4ffd3a0e898443c9f6498d895114))

## [1.49.11](https://github.com/portabletext/editor/compare/editor-v1.49.10...editor-v1.49.11) (2025-05-14)

### Bug Fixes

- defer `mutation` events when read-only ([f3f4b56](https://github.com/portabletext/editor/commit/f3f4b56a5f66a02c7824d923a96ea1fbf5330910))
- deprecate `EditorChange`s that are no longer emitted ([66d7cde](https://github.com/portabletext/editor/commit/66d7cde62085358f236120aac5a7431faf6e5359))
- remove unused `update schema` and `update key generator` events ([64b4f23](https://github.com/portabletext/editor/commit/64b4f232b8b3f020e8472a8d5022298c99f4fbde))

## [1.49.10](https://github.com/portabletext/editor/compare/editor-v1.49.9...editor-v1.49.10) (2025-05-14)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.88.3 ([966a18e](https://github.com/portabletext/editor/commit/966a18edd164ac26fd3465dc1c4c16994e7bbc17))
- **patching:** account for initial setup patches from another editor ([2b76964](https://github.com/portabletext/editor/commit/2b76964504b93870ac6d78213871f1f268b3f499))
- **value sync:** make read-only detection more reliable ([b1ff292](https://github.com/portabletext/editor/commit/b1ff2924bd2c5308b6670c0bd0036d05258af8db))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.26
  - devDependencies
    - racejar bumped to 1.2.5

## [1.49.9](https://github.com/portabletext/editor/compare/editor-v1.49.8...editor-v1.49.9) (2025-05-13)

### Bug Fixes

- **`PortableTextEditor`:** start Actors on mount ([081f49a](https://github.com/portabletext/editor/commit/081f49a837556a64574a62ec1853c5c3e71d5b04))
- add `data-read-only` on `PortableTextEditable` ([65435b9](https://github.com/portabletext/editor/commit/65435b9434c8b6f5256ccb064d22696beaf38365))
- **patching:** avoid duplicate block on initial block insertion ([647d5e7](https://github.com/portabletext/editor/commit/647d5e7e44ab2191d26c8e5dda305ac669ae8ee7))
- **patching:** mitigate error when `unset`ing the editor ([0591e61](https://github.com/portabletext/editor/commit/0591e6118923dff87fce1aa7df8af271ca256df9))
- properly update sync actor's read-only state ([d07ce86](https://github.com/portabletext/editor/commit/d07ce864f5272b211cd03559c247f2737f1a3df3))
- simplify setup and handle event unsubscriptions ([dff811c](https://github.com/portabletext/editor/commit/dff811ca5414aaeb65e4d088f8d1ec719dd7012d))
- stop actors when unmounting ([fbc6930](https://github.com/portabletext/editor/commit/fbc6930222ad4724b767fbe87c8d6766cdd4b86c))

## [1.49.8](https://github.com/portabletext/editor/compare/editor-v1.49.7...editor-v1.49.8) (2025-05-12)

### Bug Fixes

- remove `Synchronizer` ([44719c8](https://github.com/portabletext/editor/commit/44719c82a7546272f7dc8a3d5e728558387ba6dc))

## [1.49.7](https://github.com/portabletext/editor/compare/editor-v1.49.6...editor-v1.49.7) (2025-05-12)

### Bug Fixes

- **value sync:** mitigate rerenders causing double-sync ([22af396](https://github.com/portabletext/editor/commit/22af396baeaad07d06e3db05a0eb38e90efc12ae))

## [1.49.6](https://github.com/portabletext/editor/compare/editor-v1.49.5...editor-v1.49.6) (2025-05-10)

### Bug Fixes

- **value sync:** mitigate race condition ([b04e70e](https://github.com/portabletext/editor/commit/b04e70e4e6c9f24a07d95c9ca7803e89c263a36d))

## [1.49.5](https://github.com/portabletext/editor/compare/editor-v1.49.4...editor-v1.49.5) (2025-05-10)

### Bug Fixes

- **value sync:** mitigate race condition ([774b4d3](https://github.com/portabletext/editor/commit/774b4d30ee4c2e838157673535ff96dce84eb9ba))
- **value sync:** simplify sync machine ([dc24e8f](https://github.com/portabletext/editor/commit/dc24e8f71b4e955e376df3b983b6e46df6c54d77))

## [1.49.4](https://github.com/portabletext/editor/compare/editor-v1.49.3...editor-v1.49.4) (2025-05-09)

### Bug Fixes

- **value sync:** only await when needed ([6f8c753](https://github.com/portabletext/editor/commit/6f8c753d9015b83285fdf7235918c48de1ba2018))

## [1.49.3](https://github.com/portabletext/editor/compare/editor-v1.49.2...editor-v1.49.3) (2025-05-09)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.88.2 ([ef30039](https://github.com/portabletext/editor/commit/ef3003905679a12d34135ece7ec119bbb59946ca))
- **types:** move `Editor` and friends to separate file ([9cc17a7](https://github.com/portabletext/editor/commit/9cc17a713b2e025a7007e4becb6284ed8ab3091b))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.25

## [1.49.2](https://github.com/portabletext/editor/compare/editor-v1.49.1...editor-v1.49.2) (2025-05-07)

### Bug Fixes

- don't validate fields in render callbacks ([4b3b6d5](https://github.com/portabletext/editor/commit/4b3b6d58a0ba7d003862ccd85643e9bf6f8d6174))
- don't validate fields when dragging internally ([37113bf](https://github.com/portabletext/editor/commit/37113bfd07cba8463e721ea0dbfdc1575a0bb41a))

## [1.49.1](https://github.com/portabletext/editor/compare/editor-v1.49.0...editor-v1.49.1) (2025-05-07)

### Bug Fixes

- avoid hardcoded `'span'` type ([85c081f](https://github.com/portabletext/editor/commit/85c081f85c0d552ff7b84d0d357b662b643ad989))
- **deps:** update sanity monorepo to ^3.88.0 ([e0dc666](https://github.com/portabletext/editor/commit/e0dc666cc5a7ae851dc7ea1ad242ba6aebbff97b))
- move relevant inline object DOM props up ([4d836ad](https://github.com/portabletext/editor/commit/4d836ad3e0591302ebc57beec5068e4265da1a22))
- move span data attributes to the correct DOM node ([5ce6303](https://github.com/portabletext/editor/commit/5ce6303268d6810085664e5748f87f491f956a8c))
- remove manual `key` on leafs and elements ([7b592cd](https://github.com/portabletext/editor/commit/7b592cd3ab407a486fd41364cb146cd9d43d876e))
- remove unneeded `data-testid` ([ab1afb2](https://github.com/portabletext/editor/commit/ab1afb2db812dfd983a3cbc3fee87775c20fe3fc))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.24

## [1.49.0](https://github.com/portabletext/editor/compare/editor-v1.48.15...editor-v1.49.0) (2025-05-05)

### Features

- add helpful data attributes to rendered elements ([f4cae07](https://github.com/portabletext/editor/commit/f4cae070ed97ec3495aab7c3f704367821faeedf))

### Bug Fixes

- **converters:** use correct selection when serializing drag payloads ([b1dfd39](https://github.com/portabletext/editor/commit/b1dfd39ce083a19064fd8426d283a432e14d8323))

## [1.48.15](https://github.com/portabletext/editor/compare/editor-v1.48.14...editor-v1.48.15) (2025-05-05)

### Bug Fixes

- **behaviors:** make sure Core Behaviors always have lowest priority ([62b7742](https://github.com/portabletext/editor/commit/62b7742c71abc93401715489e6fffb8cf071a210))

## [1.48.14](https://github.com/portabletext/editor/compare/editor-v1.48.13...editor-v1.48.14) (2025-05-03)

### Bug Fixes

- add try...catch around patching ([6d0c35e](https://github.com/portabletext/editor/commit/6d0c35e05d9197f5fbfb04405c6bff6cccd007b9))
- **behaviors:** give Core Behaviors lowest priority ([869f7e0](https://github.com/portabletext/editor/commit/869f7e0e2f7eec5db6ac6f4ed86914e7b9cbb241))
- **behaviors:** remove `CoreBehaviorsPlugin` export ([38a5887](https://github.com/portabletext/editor/commit/38a58872ed6b3745a83cc5d86e1b60b90caa772a))
- handle try...catch for all Operations ([4ff4d39](https://github.com/portabletext/editor/commit/4ff4d39236f465055a78074ee5c70c89c89e1320))

## [1.48.13](https://github.com/portabletext/editor/compare/editor-v1.48.12...editor-v1.48.13) (2025-05-02)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.87.1 ([65bdc36](https://github.com/portabletext/editor/commit/65bdc36b80ce4e582ba0f838acd6baf5c78554d8))
- guard against more errors while performing events ([88d3823](https://github.com/portabletext/editor/commit/88d38238639f274e5b63a744bf61c69a2bfa5eec))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.23

## [1.48.12](https://github.com/portabletext/editor/compare/editor-v1.48.11...editor-v1.48.12) (2025-05-02)

### Bug Fixes

- guard against `guard` errors ([8056054](https://github.com/portabletext/editor/commit/80560549ca5e0f38b584d7bdc637dc723c1d9264))

## [1.48.11](https://github.com/portabletext/editor/compare/editor-v1.48.10...editor-v1.48.11) (2025-05-02)

### Bug Fixes

- **behaviors:** remove `behaviors` array and unsupported behaviors ([f051dbd](https://github.com/portabletext/editor/commit/f051dbd19f8832bda940d42f80c7c97d5f9e15b6))

## [1.48.10](https://github.com/portabletext/editor/compare/editor-v1.48.9...editor-v1.48.10) (2025-05-02)

### Bug Fixes

- defer incoming patches if the editor is syncing ([99fcece](https://github.com/portabletext/editor/commit/99fcecec32c5822ff8d1cba1d01476500ddf98d6))

## [1.48.9](https://github.com/portabletext/editor/compare/editor-v1.48.8...editor-v1.48.9) (2025-05-01)

### Bug Fixes

- **deps:** add @sanity/types to peerDependencies ([036eb77](https://github.com/portabletext/editor/commit/036eb777f9d3ac1fe1c8f8c29c61c4ed5899ea5b))

## [1.48.8](https://github.com/portabletext/editor/compare/editor-v1.48.7...editor-v1.48.8) (2025-05-01)

### Bug Fixes

- remove runtime dependency on `@sanity/types` ([86ccc25](https://github.com/portabletext/editor/commit/86ccc25dd9c6b7ec4cab6e99444b35a4bb024491))

## [1.48.7](https://github.com/portabletext/editor/compare/editor-v1.48.6...editor-v1.48.7) (2025-05-01)

### Bug Fixes

- **`delete`:** don't delete when having a collapsed span selection ([62cf59b](https://github.com/portabletext/editor/commit/62cf59bc5c4a3a2084e3affec72f87307966deb4))
- deprecate `DecoratorShortcutPlugin`/`MarkdownPlugin`/`OneLinePlugin` ([fad538f](https://github.com/portabletext/editor/commit/fad538fb6c7adaeb3876bb698e36f8a7c447c083))

## [1.48.6](https://github.com/portabletext/editor/compare/editor-v1.48.5...editor-v1.48.6) (2025-05-01)

### Bug Fixes

- **behaviors:** simplify event logs ([7b342e7](https://github.com/portabletext/editor/commit/7b342e7a804e3d0b4751016730fb8611d9118ef3))
- **deps:** update dependency slate-react to v0.114.2 ([62c7186](https://github.com/portabletext/editor/commit/62c7186a0f3cc7c1cf526718c2535b7b88f5a8ee))

## [1.48.5](https://github.com/portabletext/editor/compare/editor-v1.48.4...editor-v1.48.5) (2025-04-30)

### Bug Fixes

- **behaviors:** prevent native events on `execute` ([90dc13b](https://github.com/portabletext/editor/commit/90dc13bdcd67ebd325d3c978b0c7ac11509f845f))

## [1.48.4](https://github.com/portabletext/editor/compare/editor-v1.48.3...editor-v1.48.4) (2025-04-30)

### Bug Fixes

- **deps:** upgrade to react compiler RC ([#1112](https://github.com/portabletext/editor/issues/1112)) ([3229149](https://github.com/portabletext/editor/commit/3229149fd065ba2d8e3591b44dd584282424bd39))

## [1.48.3](https://github.com/portabletext/editor/compare/editor-v1.48.2...editor-v1.48.3) (2025-04-30)

### Bug Fixes

- **deps:** update dependency slate-dom to ^0.114.0 ([0126134](https://github.com/portabletext/editor/commit/012613406b34ca9cd869a116e858722e1423e573))
- **deps:** update sanity monorepo to ^3.87.0 ([facf2cf](https://github.com/portabletext/editor/commit/facf2cf6a0451788f4d5be7cbcc40ce4e7fe5a00))
- **deps:** Update slate to v0.114.0 ([7676255](https://github.com/portabletext/editor/commit/7676255cfbc838354945753e3c54d757afe77cf0))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.22

## [1.48.2](https://github.com/portabletext/editor/compare/editor-v1.48.1...editor-v1.48.2) (2025-04-28)

### Bug Fixes

- **behaviors:** prevent native events in all cases except `forward` ([642f75b](https://github.com/portabletext/editor/commit/642f75b2f93d4f50b3336a3f5bc4754bbd34bb54))

## [1.48.1](https://github.com/portabletext/editor/compare/editor-v1.48.0...editor-v1.48.1) (2025-04-28)

### Bug Fixes

- **one-line plugin:** avoid reducing empty array ([22111cb](https://github.com/portabletext/editor/commit/22111cbc4762ccfaab7c2fea236ea559531d9cf5))

## [1.48.0](https://github.com/portabletext/editor/compare/editor-v1.47.15...editor-v1.48.0) (2025-04-28)

### Features

- **behaviors:** simplify event propagation by introducing `forward(event)` ([10d37ba](https://github.com/portabletext/editor/commit/10d37ba3e54c845a718232087f22940e9f2e1444))

## [1.47.15](https://github.com/portabletext/editor/compare/editor-v1.47.14...editor-v1.47.15) (2025-04-25)

### Bug Fixes

- provide `Editor` from a global Context ([15f8c42](https://github.com/portabletext/editor/commit/15f8c4281d8eb70ce3e2e21dd878950c5a637dd2))

## [1.47.14](https://github.com/portabletext/editor/compare/editor-v1.47.13...editor-v1.47.14) (2025-04-24)

### Bug Fixes

- **`insert.blocks`:** allow omission of block `_key`s ([8f7c2cb](https://github.com/portabletext/editor/commit/8f7c2cb5646a5abbcee6ab8769a6908a93af1da4))
- **deps:** update sanity monorepo to ^3.86.1 ([7161552](https://github.com/portabletext/editor/commit/7161552c1d9b9d274dc884d93553fb069ba0f3f5))
- hide the concept of "abstract" events from debug logs ([9a46656](https://github.com/portabletext/editor/commit/9a4665616923876a9f59645aeb7e9816950f0201))
- log if synthetic or custom events were raised or executed ([d32bdad](https://github.com/portabletext/editor/commit/d32bdada0f9a67b20b91f7096c8af5b20cc1ff9e))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.21

## [1.47.13](https://github.com/portabletext/editor/compare/editor-v1.47.12...editor-v1.47.13) (2025-04-23)

### Bug Fixes

- **behaviors:** disallow `execute` of Custom Events ([3d35d28](https://github.com/portabletext/editor/commit/3d35d282d623140b87b1ea220aedcd562c1aadc0))
- **behaviors:** hide the concept of Abstract Events ([a2035de](https://github.com/portabletext/editor/commit/a2035de5ba861370c3a419a4e357b6a5a47788d2))
- **deps:** update sanity monorepo to ^3.86.0 ([8c0c285](https://github.com/portabletext/editor/commit/8c0c28559f3ca634c8a4b94d88b42789dd831ac7))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.20

## [1.47.12](https://github.com/portabletext/editor/compare/editor-v1.47.11...editor-v1.47.12) (2025-04-22)

### Bug Fixes

- **`insert.block`:** issues with inserting on expanded selection ([890e30c](https://github.com/portabletext/editor/commit/890e30c7df83c2b7ea1b249f3bbea709ee820702))
- **behaviors:** define 'breaking entire content' as a Core Behavior ([8be9b52](https://github.com/portabletext/editor/commit/8be9b52127b02d864ea0744f39f35a74948ffd3b))
- **behaviors:** rename `split.block` to `split` ([8668142](https://github.com/portabletext/editor/commit/86681420c48be88a65175820b40d4bb16006aaa4))
- ensure corrent selection when breaking entire-block selection ([cc45d25](https://github.com/portabletext/editor/commit/cc45d258fb8834681c4c0436ca5857bff01d9c50))
- **one-line plugin:** remove unneeded `split` Behavior ([28102f2](https://github.com/portabletext/editor/commit/28102f2f0e7e0b88e69390f9d926e858cc70ee90))

## [1.47.11](https://github.com/portabletext/editor/compare/editor-v1.47.10...editor-v1.47.11) (2025-04-21)

### Bug Fixes

- **behaviors:** turn `split.block` into an Abstract Event ([0b83080](https://github.com/portabletext/editor/commit/0b83080cc69f24c8ea15a54f6acefae83aa0ec99))

## [1.47.10](https://github.com/portabletext/editor/compare/editor-v1.47.9...editor-v1.47.10) (2025-04-19)

### Dependencies

- The following workspace dependencies were updated
  - devDependencies
    - racejar bumped to 1.2.4

## [1.47.9](https://github.com/portabletext/editor/compare/editor-v1.47.8...editor-v1.47.9) (2025-04-18)

### Bug Fixes

- mitigate range decoration runtime errors ([432a792](https://github.com/portabletext/editor/commit/432a792e2fcdfa9cd5ce47799a923a3bf60e9983))

## [1.47.8](https://github.com/portabletext/editor/compare/editor-v1.47.7...editor-v1.47.8) (2025-04-16)

### Bug Fixes

- avoid potentially splitting placeholder ([2a27d1b](https://github.com/portabletext/editor/commit/2a27d1ba4109b893edb6addc6a7d147621a8c8b4))

## [1.47.7](https://github.com/portabletext/editor/compare/editor-v1.47.6...editor-v1.47.7) (2025-04-16)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.85.1 ([2aa02fc](https://github.com/portabletext/editor/commit/2aa02fc54643839815964d14bdb76b599d9a4315))
- simplify and memo `internalEditor` setup ([fdb0a82](https://github.com/portabletext/editor/commit/fdb0a8238354e833a7508666958787f0d4bea827))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.19

## [1.47.6](https://github.com/portabletext/editor/compare/editor-v1.47.5...editor-v1.47.6) (2025-04-15)

### Bug Fixes

- **block parsing:** strip unknown fields from spans ([4c05295](https://github.com/portabletext/editor/commit/4c052950d6648621499d1711e80957d59c5e4033))
- **block parsing:** strip unknown fields from text blocks ([1c5daa8](https://github.com/portabletext/editor/commit/1c5daa823d36e7a4a6a7606c3ea5130e1cccd2c2))

## [1.47.5](https://github.com/portabletext/editor/compare/editor-v1.47.4...editor-v1.47.5) (2025-04-14)

### Bug Fixes

- **revert:** add back initial focus selection ([1fa3262](https://github.com/portabletext/editor/commit/1fa3262490df9eb057353377b879cbe1832b21c9))

## [1.47.4](https://github.com/portabletext/editor/compare/editor-v1.47.3...editor-v1.47.4) (2025-04-14)

### Bug Fixes

- **behaviors:** make all default actions go through `performAction` ([da9ede4](https://github.com/portabletext/editor/commit/da9ede4eabb75eee8d4086aba20cfbdfafce8c3e))
- don't call `onChange` during normalization ([b9721bd](https://github.com/portabletext/editor/commit/b9721bd62ace47ae7a8944a47bb17dcd18fa5781))
- handle `blur`/`focus` events outside Behaviors ([f7ee633](https://github.com/portabletext/editor/commit/f7ee633b43eb097fa74759a7f0c923512be8dd01))

## [1.47.3](https://github.com/portabletext/editor/compare/editor-v1.47.2...editor-v1.47.3) (2025-04-14)

### Bug Fixes

- emit selection _after_ focus ([94f1563](https://github.com/portabletext/editor/commit/94f156332569796932528487c013bc1b01b8875c))

## [1.47.2](https://github.com/portabletext/editor/compare/editor-v1.47.1...editor-v1.47.2) (2025-04-14)

### Bug Fixes

- **editable:** simplify schema access ([60bc14f](https://github.com/portabletext/editor/commit/60bc14fec2afbe372b4eac36f78f915f25fd5579))

## [1.47.1](https://github.com/portabletext/editor/compare/editor-v1.47.0...editor-v1.47.1) (2025-04-11)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.84.0 ([e714ae6](https://github.com/portabletext/editor/commit/e714ae6c7bc4d89c30274b47fe631b19e76f71bb))
- simplify `EditorSchema` ([b07d32d](https://github.com/portabletext/editor/commit/b07d32d2f9de599327137285dd965958c2b79ba1))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.18

## [1.47.0](https://github.com/portabletext/editor/compare/editor-v1.46.0...editor-v1.47.0) (2025-04-10)

### Features

- **behaviors:** add `move.backward` and `move.forward` events ([0f77f47](https://github.com/portabletext/editor/commit/0f77f476a12edb05879512a3517110517736b2a3))

## [1.46.0](https://github.com/portabletext/editor/compare/editor-v1.45.4...editor-v1.46.0) (2025-04-09)

### Features

- **behaviors:** replace Synthetic Event Actions with `execute(...)` ([08300ec](https://github.com/portabletext/editor/commit/08300ec3d3104e8776e20e96b4895f9bcba65f5a))

## [1.45.4](https://github.com/portabletext/editor/compare/editor-v1.45.3...editor-v1.45.4) (2025-04-09)

### Bug Fixes

- **behaviors:** provide each action set with a new snapshot ([655634e](https://github.com/portabletext/editor/commit/655634e2f31d9b2f3dae87b8f26f05a7ffc88ef8))
- **behaviors:** remove deprecated `context` ([b7445e9](https://github.com/portabletext/editor/commit/b7445e943109ffa702872ba7c73177b8eed99cc9))

## [1.45.3](https://github.com/portabletext/editor/compare/editor-v1.45.2...editor-v1.45.3) (2025-04-08)

### Bug Fixes

- avoid fields with `undefined` values on objects ([313b46e](https://github.com/portabletext/editor/commit/313b46e7c805aafbe2cb7d8117490a7c7df55a55))
- **deps:** update sanity monorepo to ^3.83.0 ([0b67d87](https://github.com/portabletext/editor/commit/0b67d8780b680960c6bcf0f651ae9aa97e27c356))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.17

## [1.45.2](https://github.com/portabletext/editor/compare/editor-v1.45.1...editor-v1.45.2) (2025-04-08)

### Bug Fixes

- allow `insert.text` without a selection ([39d77e1](https://github.com/portabletext/editor/commit/39d77e16c56a04ca8ffae5c182df25731f7b4515))
- turn `delete.text` into an abstract event ([992bbce](https://github.com/portabletext/editor/commit/992bbce514f087f4572ad1800186385d13248e55))

## [1.45.1](https://github.com/portabletext/editor/compare/editor-v1.45.0...editor-v1.45.1) (2025-04-07)

### Bug Fixes

- **markdown behaviors:** fix hr paste regex ([e565043](https://github.com/portabletext/editor/commit/e5650436ccf935e5ee962c6ca336fda6e24190e7))

## [1.45.0](https://github.com/portabletext/editor/compare/editor-v1.44.16...editor-v1.45.0) (2025-04-07)

### Features

- introduce `fields` on schema types defined using `defineSchema` ([eb7a01c](https://github.com/portabletext/editor/commit/eb7a01c3ae26be92c947f6cb83b38f5057a67b35))

### Bug Fixes

- **behaviors:** align and use `at` to specify event location ([c6aa8eb](https://github.com/portabletext/editor/commit/c6aa8eb68f90286795c24e8f285dcf9076983373))

## [1.44.16](https://github.com/portabletext/editor/compare/editor-v1.44.15...editor-v1.44.16) (2025-04-06)

### Bug Fixes

- turn `insert.break` into an abstract event ([40e89d6](https://github.com/portabletext/editor/commit/40e89d64ce3ab8a30f558aec6e955a3842301d30))
- turn `insert.soft break` into an abstract event ([2b6e75d](https://github.com/portabletext/editor/commit/2b6e75d9063536038f07af932178d60afc78e35f))

## [1.44.15](https://github.com/portabletext/editor/compare/editor-v1.44.14...editor-v1.44.15) (2025-04-05)

### Bug Fixes

- **deserialize:** avoid running ignored Converters ([3f3d0f3](https://github.com/portabletext/editor/commit/3f3d0f324d41db8a1fbb948b090d19cdf70908d2))

## [1.44.14](https://github.com/portabletext/editor/compare/editor-v1.44.13...editor-v1.44.14) (2025-04-04)

### Bug Fixes

- parse blocks in `text/html`/`text/plain` converters ([354bef2](https://github.com/portabletext/editor/commit/354bef283ce11dea2efb44ff7b7cd91c94fcb4b2))

## [1.44.13](https://github.com/portabletext/editor/compare/editor-v1.44.12...editor-v1.44.13) (2025-04-04)

### Bug Fixes

- **schema definition:** improve default fields workaround ([6b75a53](https://github.com/portabletext/editor/commit/6b75a537a9eb09a14a3d527b513675a21c0c9928))

## [1.44.12](https://github.com/portabletext/editor/compare/editor-v1.44.11...editor-v1.44.12) (2025-04-03)

### Bug Fixes

- allow `mouse.click` events when read-only ([dde2b41](https://github.com/portabletext/editor/commit/dde2b41b7eaa11dfe5cd7e5a76538e6a1442c928))
- allow ordinary mouse events when no `EventPosition` is found ([54a9480](https://github.com/portabletext/editor/commit/54a9480ef822332065b872c828eca6824494ccc9))
- **clipboard.copy:** read selection from Slate directly ([1551cfe](https://github.com/portabletext/editor/commit/1551cfe3e43e1ed4c137a57fd024f421549b6477))
- don't calculate `EventPosition` while setting up ([c42ca62](https://github.com/portabletext/editor/commit/c42ca6288d8638d81e2dd4231e6bda7bd06f9d40))

## [1.44.11](https://github.com/portabletext/editor/compare/editor-v1.44.10...editor-v1.44.11) (2025-04-03)

### Bug Fixes

- **sync:** only delete text from non-empty spans ([77db64c](https://github.com/portabletext/editor/commit/77db64c3700f9b27e46b55b3a215ed5c8ceba93e))

## [1.44.10](https://github.com/portabletext/editor/compare/editor-v1.44.9...editor-v1.44.10) (2025-04-02)

### Bug Fixes

- allow skipping range decoration setup ([5689d8a](https://github.com/portabletext/editor/commit/5689d8ab4f30ee09693bf6b7ed7e7fe38f5234a0))

## [1.44.9](https://github.com/portabletext/editor/compare/editor-v1.44.8...editor-v1.44.9) (2025-04-02)

### Bug Fixes

- **behaviors:** allow sending all `AbstractBehaviorEvent`s ([1c65fcb](https://github.com/portabletext/editor/commit/1c65fcb3adfa68381118a00f234972d48de75f19))

## [1.44.8](https://github.com/portabletext/editor/compare/editor-v1.44.7...editor-v1.44.8) (2025-04-02)

### Bug Fixes

- make `decorate` more reliable ([ae24e3b](https://github.com/portabletext/editor/commit/ae24e3b742971443ac5975a17f7a2ac2ecd0e99b))
- trigger rerender when initial range decorations are set up ([b576609](https://github.com/portabletext/editor/commit/b57660973b58b771799208dbbf681a3e2089fdb1))

## [1.44.7](https://github.com/portabletext/editor/compare/editor-v1.44.6...editor-v1.44.7) (2025-04-01)

### Bug Fixes

- trigger rerender when range decorations change ([349eb51](https://github.com/portabletext/editor/commit/349eb515260da5b4bfce244c664728e6620385f3))

## [1.44.6](https://github.com/portabletext/editor/compare/editor-v1.44.5...editor-v1.44.6) (2025-04-01)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#930](https://github.com/portabletext/editor/issues/930)) ([7aadacd](https://github.com/portabletext/editor/commit/7aadacd5191355a8d348a34c4775d081a5e76449))

## [1.44.5](https://github.com/portabletext/editor/compare/editor-v1.44.4...editor-v1.44.5) (2025-04-01)

### Bug Fixes

- **perf:** only create `decorate` function once ([a8ea1b5](https://github.com/portabletext/editor/commit/a8ea1b535e20dd5d641297b74716152614242eab))

## [1.44.4](https://github.com/portabletext/editor/compare/editor-v1.44.3...editor-v1.44.4) (2025-04-01)

### Bug Fixes

- try-catch unsafe code ([1ec9dff](https://github.com/portabletext/editor/commit/1ec9dff8b493f1fac3d0f403f95172446337ed46))

## [1.44.3](https://github.com/portabletext/editor/compare/editor-v1.44.2...editor-v1.44.3) (2025-04-01)

### Bug Fixes

- **deps:** update react monorepo ([18b6c3e](https://github.com/portabletext/editor/commit/18b6c3eaca5380705c435efe1b0aa74f9a3aff1d))
- **perf:** avoid expensive `fromSlateValue` when calculating Slate Range ([c0905f8](https://github.com/portabletext/editor/commit/c0905f8a8de8b23711f4eaa623654b8be036b754))
- try-catch unsafe code ([7d62f67](https://github.com/portabletext/editor/commit/7d62f671f23fe7612a6ee231ffc0017f5a48c24c))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.16

## [1.44.2](https://github.com/portabletext/editor/compare/editor-v1.44.1...editor-v1.44.2) (2025-03-28)

### Bug Fixes

- better `Behavior` type docs ([8c08736](https://github.com/portabletext/editor/commit/8c08736ed21110c61dfb90ed0bd47299a6b41827))
- **perf:** improve internal `getFocusBlock` ([9040fd8](https://github.com/portabletext/editor/commit/9040fd8c3be110a193e66eaabe77ea6a3e5056e4))
- turn `move.block (down|up)` into abstract events ([684f68a](https://github.com/portabletext/editor/commit/684f68a9f1443c1755bc698254cd2ef980a6dfe8))

## [1.44.1](https://github.com/portabletext/editor/compare/editor-v1.44.0...editor-v1.44.1) (2025-03-27)

### Bug Fixes

- turn `(annotation|decorator).toggle` into external/internal events ([02a42c2](https://github.com/portabletext/editor/commit/02a42c29debcd64ea8a7a468413ea13755513ac2))

## [1.44.0](https://github.com/portabletext/editor/compare/editor-v1.43.1...editor-v1.44.0) (2025-03-26)

### Features

- **selectors:** add `getSelectedTextBlocks` ([aa00d91](https://github.com/portabletext/editor/commit/aa00d91a22c179ddb3c34b370b320363fcf032df))

### Bug Fixes

- make all deserialize/serialize related events internal ([1b52cb2](https://github.com/portabletext/editor/commit/1b52cb2c43190fc02df49e078024a864dac57499))
- pasting one text block on a text block ([2522381](https://github.com/portabletext/editor/commit/25223813aa6b515adf220d509940e12587b40498))
- turn `insert.blocks`/`select.(next|previous) block` into external/internal events ([7b2a7e5](https://github.com/portabletext/editor/commit/7b2a7e5247f353360c2170ee4d16388a02e05667))
- turn `list item.*` events into external/internal events ([bf36a8d](https://github.com/portabletext/editor/commit/bf36a8d3535e429f937d2a833d446da848e13b6c))
- turn `style.*` events into external/internal events ([71a34db](https://github.com/portabletext/editor/commit/71a34db0a336f22082607418ea9f674b2a28bb3a))

## [1.43.1](https://github.com/portabletext/editor/compare/editor-v1.43.0...editor-v1.43.1) (2025-03-26)

### Bug Fixes

- speed up initial value sync ([984fbf9](https://github.com/portabletext/editor/commit/984fbf949870db16c0bbebf0db77b257e534bf61))

## [1.43.0](https://github.com/portabletext/editor/compare/editor-v1.42.1...editor-v1.43.0) (2025-03-25)

### Features

- support sensible Shift+Paste Behavior by default ([38d28ba](https://github.com/portabletext/editor/commit/38d28ba331037a487d6840de542c5d9ebcd62659))

### Bug Fixes

- **`getActiveAnnotations`:** account for selection right before annotation ([9339969](https://github.com/portabletext/editor/commit/9339969888ee4d03e22feefdd1d35f2e802c35a7))
- add debug logs for Behavior Actions ([66b8308](https://github.com/portabletext/editor/commit/66b83081f49144c5bbfcc55ca350a86a7df4c028))
- **deps:** update sanity monorepo to ^3.81.0 ([ec993c4](https://github.com/portabletext/editor/commit/ec993c466cfed2db3b478098e91cc6fa3399338b))
- make raised Behavior events recursive ([04fcbbb](https://github.com/portabletext/editor/commit/04fcbbbd1f2ca64da061bc8df324e75772c074a5))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.15

## [1.42.1](https://github.com/portabletext/editor/compare/editor-v1.42.0...editor-v1.42.1) (2025-03-25)

### Bug Fixes

- **performance:** bail out of empty action sets ([37f2cd6](https://github.com/portabletext/editor/commit/37f2cd69e1bd97c9eb1ffc31751231472acf7ca9))

## [1.42.0](https://github.com/portabletext/editor/compare/editor-v1.41.4...editor-v1.42.0) (2025-03-24)

### Features

- **plugins:** export `CoreBehaviorsPlugin` ([40a3b6b](https://github.com/portabletext/editor/commit/40a3b6b24a93ac28507c2fa89f72226596a3d5f3))

### Bug Fixes

- remove internal `options` from `insert.text` event ([431c56c](https://github.com/portabletext/editor/commit/431c56c05abd547c5ba5f1a4cecd703f10c4f1a9))

## [1.41.4](https://github.com/portabletext/editor/compare/editor-v1.41.3...editor-v1.41.4) (2025-03-22)

### Bug Fixes

- **dnd:** prevent `drag.dragover` default behavior using Behavior ([8e390bd](https://github.com/portabletext/editor/commit/8e390bd08c506ee7c931d919cfdd4d801421de5f))
- **dnd:** remove unnecessary event prevention ([0df9c60](https://github.com/portabletext/editor/commit/0df9c603769fbd378e1026477a369aabf835e1b3))
- **dnd:** select as part of default `drag.drop` Behavior ([27050ac](https://github.com/portabletext/editor/commit/27050ace8ef1474b6da7f153321944c7bc8b481d))

## [1.41.3](https://github.com/portabletext/editor/compare/editor-v1.41.2...editor-v1.41.3) (2025-03-21)

### Bug Fixes

- drag selection for inline object in expanded selection ([e0289be](https://github.com/portabletext/editor/commit/e0289be83cd4b51592dc14537c6d465812f67cb4))

## [1.41.2](https://github.com/portabletext/editor/compare/editor-v1.41.1...editor-v1.41.2) (2025-03-21)

### Bug Fixes

- **dnd:** edge case with inline objects and block objects sharing name ([6881a7c](https://github.com/portabletext/editor/commit/6881a7c93c7d8c326ae811f1c99c780c2ff33e1a))
- mitigate potential error when removing drag ghost ([da324d8](https://github.com/portabletext/editor/commit/da324d8b22da55174f777e1935a804be3a979e19))

## [1.41.1](https://github.com/portabletext/editor/compare/editor-v1.41.0...editor-v1.41.1) (2025-03-21)

### Bug Fixes

- **drag events:** remove aggressive usage of `preventDefault` and early returns ([3f6c449](https://github.com/portabletext/editor/commit/3f6c4498c93bb8ded94202ecb765f7b954dc2f49))

## [1.41.0](https://github.com/portabletext/editor/compare/editor-v1.40.4...editor-v1.41.0) (2025-03-21)

### Features

- **utils:** add `getSelection(Start|End)Point` ([cdb5045](https://github.com/portabletext/editor/commit/cdb504553390b2062933320856473640a7fee05f))

### Bug Fixes

- account for long editors when calculating `EventPositionBlock` ([bf7a0c8](https://github.com/portabletext/editor/commit/bf7a0c803e12db44c8413f0a99a0ad2c40b33dfb))
- add back default `[Name]` serialization of objects when dragging ([92c9651](https://github.com/portabletext/editor/commit/92c9651f42fc3b5817b8e808a4438f53c377d124))
- adjust selection when dragging starts ([50e74f7](https://github.com/portabletext/editor/commit/50e74f7b353c151f7e607363692cfaa007d99e35))
- always prevent Slate from handling drag events ([60c717f](https://github.com/portabletext/editor/commit/60c717f3a7aa51d2b0d9e979fa12b51c990815af))
- ensure Slate can find a position within drop indicators ([591c94e](https://github.com/portabletext/editor/commit/591c94e8365e10c30c978062adcfd425ee981951))
- make `EventPosition`s more resilient ([4f63395](https://github.com/portabletext/editor/commit/4f63395ceea1f5c553c1199f624b38523e324310))
- prevent cursor from moving if dragging over drag origin ([872ba8b](https://github.com/portabletext/editor/commit/872ba8ba2f77338a7189c11d2b6867b676ba05ea))
- reuese `EventPosition` to mitigate potential `findEventRange` error ([2193276](https://github.com/portabletext/editor/commit/21932761ec9c92678f9423051c84390490b45116))

### Dependencies

- The following workspace dependencies were updated
  - devDependencies
    - racejar bumped to 1.2.3

## [1.40.4](https://github.com/portabletext/editor/compare/editor-v1.40.3...editor-v1.40.4) (2025-03-20)

### Bug Fixes

- **`insert.blocks`:** account for text blocks inserted on block object ([f4ff9b7](https://github.com/portabletext/editor/commit/f4ff9b777368941c395509d7ff30d1eec35f6bb7))
- adjust `EventPosition` if event node and selection are mismatching ([3f8ec05](https://github.com/portabletext/editor/commit/3f8ec058ab5ba5588303062fce566c7bbd3aa205))
- drag selection edge case ([259cc0a](https://github.com/portabletext/editor/commit/259cc0ae50dcb9784b3a8e434750767e534da52d))

## [1.40.3](https://github.com/portabletext/editor/compare/editor-v1.40.2...editor-v1.40.3) (2025-03-19)

### Bug Fixes

- **`delete.block`:** rename `blockPath` to `at` ([8fb9a76](https://github.com/portabletext/editor/commit/8fb9a7614e37e0698f7e0a7bb7734842c4c994ea))
- **`insert.block`:** allow omitting the `_key` ([78df7e5](https://github.com/portabletext/editor/commit/78df7e51daabf8ffcbf49f9c81661a7caad2c629))
- allow listening to all Behavior event namespaces ([b639fce](https://github.com/portabletext/editor/commit/b639fce78e393f84db8b994c58e9ddc03c73f749))
- **deps:** update sanity monorepo to ^3.80.1 ([d12edbe](https://github.com/portabletext/editor/commit/d12edbe0d11516621934b20cf6b904b1e93db275))
- remove `insert.text block` event and action ([75df505](https://github.com/portabletext/editor/commit/75df5059b5848715c053882861fed99e723f305a))
- turn `insert.block object` into an `ExternalBehaviorEvent` ([28750ff](https://github.com/portabletext/editor/commit/28750ff52f369ed13f93d4bdce21f30c15509f81))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.14

## [1.40.2](https://github.com/portabletext/editor/compare/editor-v1.40.1...editor-v1.40.2) (2025-03-18)

### Bug Fixes

- edge case related to toggling decorators ([e5f1e67](https://github.com/portabletext/editor/commit/e5f1e6760423523b31fdb318743e3bc965916634))

## [1.40.1](https://github.com/portabletext/editor/compare/editor-v1.40.0...editor-v1.40.1) (2025-03-18)

### Bug Fixes

- allow dragging block objects in Firefox ([13f74e0](https://github.com/portabletext/editor/commit/13f74e03b59f5ea71e1ac529ccd80fb3fa19c754))
- fail `application/x-portable-text` serialization if no blocks are selected ([a1de3ab](https://github.com/portabletext/editor/commit/a1de3abf7f83760ac0193196754d858226d81da0))
- raise `input.*` instead of `deserialize` ([23b86e1](https://github.com/portabletext/editor/commit/23b86e13827ee5204e6acd84c8c22eee279d3cf0))
- remove default `[Name]` serialization of objects ([6228c6c](https://github.com/portabletext/editor/commit/6228c6ccd5b9fb22a58553a35e8e60726976ee86))

## [1.40.0](https://github.com/portabletext/editor/compare/editor-v1.39.1...editor-v1.40.0) (2025-03-17)

### Features

- support drag images no matter which block is dragged ([2d6dce8](https://github.com/portabletext/editor/commit/2d6dce8a6c63d626df39d5091d11496ede2b056a))
- **utils:** add `blockOffsetToBlockSelectionPoint` ([3824bb2](https://github.com/portabletext/editor/commit/3824bb23ff378310385dcf62563ca30b185d06a4))
- **utils:** add `blockOffsetToSelectionPoint` ([5576ac5](https://github.com/portabletext/editor/commit/5576ac5367d04dd4c53563b214b4baff0c49ed72))
- **utils:** add `isEqualSelections` ([3f31a1b](https://github.com/portabletext/editor/commit/3f31a1ba5df36be3967a87d0423f44dda1a1cfba))
- **utils:** add `selectionPointToBlockOffset` ([c64887e](https://github.com/portabletext/editor/commit/c64887e2dc2f87deec46bf511ab8e72301e8d147))

### Bug Fixes

- **`decorator.add`:** account for selections starting/ending on block object ([5eb2e1f](https://github.com/portabletext/editor/commit/5eb2e1f4d7d4dbeacc1b532355ec5ebf85528fce))
- **default behaviors:** delete internal dropped blocks before inserting ([ccb05eb](https://github.com/portabletext/editor/commit/ccb05eb43d373145ca851c2c49456e8c848ada4e))
- **deps:** update react compiler dependencies 🤖 ✨ ([#901](https://github.com/portabletext/editor/issues/901)) ([2701993](https://github.com/portabletext/editor/commit/27019937582b671b33feb2c551bdf2d5b57ba39f))
- **dnd:** calculate the correct drag selection ([c3edab4](https://github.com/portabletext/editor/commit/c3edab4f7f69f093cdfbbf3bc72a7ab9bf96341b))
- **dnd:** compute manual drag ghost when dragging inline objects ([2bcfb4e](https://github.com/portabletext/editor/commit/2bcfb4ee8d00c80e3a23643f29a1e7201a4afbca))
- **dnd:** inline object drag selection edge case ([6e30b87](https://github.com/portabletext/editor/commit/6e30b8715bbab5ef73fc6c33a6e602a8174d6331))
- hide \_internal Editor prop ([6f6eddc](https://github.com/portabletext/editor/commit/6f6eddc7c83a74c2b7a5563afa110f8c396052ca))
- only arrow-create empty text block above/below block object for collapsed selections ([a462f03](https://github.com/portabletext/editor/commit/a462f0374be7f170990d51d3d32dd1109c5e5262))
- only click-create empty text block above/below block object for collapsed selections ([20bb726](https://github.com/portabletext/editor/commit/20bb72605e3f8b15d20809a9aba507d8db34e568))
- only toggle decorator on collapsed selection if span is selected ([843bcb5](https://github.com/portabletext/editor/commit/843bcb5fc834e32eab0b73e856d3dcad047f8408))
- remove irrelevant EventPosition props on drag.startstart and clipboard.\* events ([f30d7fe](https://github.com/portabletext/editor/commit/f30d7fe7ddfbd9006acffeb8110a7d260e2699a8))
- use unique objects for inline children when generating Slate value ([a30cc9e](https://github.com/portabletext/editor/commit/a30cc9ed476a8e24b0037ea9c822648049bbfcba))
- **utils:** account for block objects in `blockOffsetsToSelection` ([912d2b7](https://github.com/portabletext/editor/commit/912d2b7ac42a611680d8c907ae224702a33e4e9c))

## [1.39.1](https://github.com/portabletext/editor/compare/editor-v1.39.0...editor-v1.39.1) (2025-03-13)

### Bug Fixes

- account for InputEvents holding DataTransfer objects ([5b4d718](https://github.com/portabletext/editor/commit/5b4d718cca84d5b171001ccbab9f8041058b4ed0))

## [1.39.0](https://github.com/portabletext/editor/compare/editor-v1.38.1...editor-v1.39.0) (2025-03-12)

### Features

- **behaviors:** allow listening for `mouse.*` events ([3f81e0e](https://github.com/portabletext/editor/commit/3f81e0eefd05217b3481fa764dae3ec1494721c0))
- **behaviors:** clipboard events are now consistent with other native events ([667f6d3](https://github.com/portabletext/editor/commit/667f6d3b367441851fcd994bac1287b33d2990a1))
- **behaviors:** establish `originEvent` pattern on native events ([fd761e8](https://github.com/portabletext/editor/commit/fd761e8abde72daac9f0b067af3bcef75b80a3ac))
- **behaviors:** keyboard events are now consistent with other native events ([c3603d1](https://github.com/portabletext/editor/commit/c3603d12a5cf67f76bee04f40192080860551b0a))

## [1.38.1](https://github.com/portabletext/editor/compare/editor-v1.38.0...editor-v1.38.1) (2025-03-12)

### Bug Fixes

- don't spam console during drag ([9b5c0d8](https://github.com/portabletext/editor/commit/9b5c0d8177bb04380a984e18ef79ff82e5ec2e94))

## [1.38.0](https://github.com/portabletext/editor/compare/editor-v1.37.0...editor-v1.38.0) (2025-03-12)

### Features

- **`insert.block`:** allow specifying selection of inserted block ([c074363](https://github.com/portabletext/editor/commit/c07436371e94115227ad5815a24557c666a32f16))
- **behaviors:** add `mouse.click` event ([c70f455](https://github.com/portabletext/editor/commit/c70f45542f24991c1df79ad2f6fadadb1c3eb1d4))
- first-class dnd ([14b61a7](https://github.com/portabletext/editor/commit/14b61a773b62e768fd5b03463315806685588f42))

### Bug Fixes

- **`insert.block`:** account for inserting block object on inline object ([6ec15bd](https://github.com/portabletext/editor/commit/6ec15bdd2d95a760db3e03385adf6943f8bb90b9))
- **`insert.block`:** account for inserting text block on inline object ([b5c2432](https://github.com/portabletext/editor/commit/b5c2432db2c6909edb3b74017f95ac497eae279c))
- **`insert.blocks`:** improve logic by using `insert.block` under the hood ([298b90c](https://github.com/portabletext/editor/commit/298b90c34413e07c889f7b7602694438fad8b07a))
- **`insert.blocks`:** parse blocks before inserting ([5848ed0](https://github.com/portabletext/editor/commit/5848ed0c5d8430508a68bafb94276f96dae353e7))
- **`insert.break`:** always split ([56892d0](https://github.com/portabletext/editor/commit/56892d0a68a01a63e29917d3569293de5ebb4020))
- **deps:** downgrade `react-compiler-runtime` ([ffb7297](https://github.com/portabletext/editor/commit/ffb72979bce69c8e786fbad3aa288dbd44c40ca5))
- **deps:** update react compiler dependencies 🤖 ✨ ([c17f415](https://github.com/portabletext/editor/commit/c17f41510675a140d18b71f0ff30821ff2f5f6d6))
- **deps:** update sanity monorepo to ^3.78.1 ([2902cf0](https://github.com/portabletext/editor/commit/2902cf06674a136d4145fc2fff108b581e6d0efa))
- **deps:** update sanity monorepo to ^3.79.0 ([f2a1768](https://github.com/portabletext/editor/commit/f2a1768c82af579f60126a8c5c4c5fc28dda929f))
- **insert.block:** don't manipulate the current selection ([521a019](https://github.com/portabletext/editor/commit/521a019b5ed5667cb3f6f89affa87e5d35da8bbf))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.13
  - devDependencies
    - racejar bumped to 1.2.2

## [1.37.0](https://github.com/portabletext/editor/compare/editor-v1.36.6...editor-v1.37.0) (2025-03-06)

### Features

- add `readOnly` to `EditorContext` ([190bd0c](https://github.com/portabletext/editor/commit/190bd0cdd18137ba1e86a7cc5eb2119008581a75))
- **selectors:** add `getFocusInlineObject` ([c7c5016](https://github.com/portabletext/editor/commit/c7c5016228b4073c196b6dfcbec197a80d21a915))
- **selectors:** add `isSelectingEntireBlocks` ([08b9668](https://github.com/portabletext/editor/commit/08b966823ae2209379791cd39bcd35b15846e66d))

### Bug Fixes

- **`delete` action:** delete without selecting beforehand ([b3ea0aa](https://github.com/portabletext/editor/commit/b3ea0aad19d242f0cf1598b28d33b7b9ab576fe8))
- **`insert.blocks`:** account for edge cases related to inline objects ([b4b5426](https://github.com/portabletext/editor/commit/b4b542620a37586547271f090558def28fc066e7))
- **`insert.blocks`:** insert after block objects if placement is `auto` ([c91e8a1](https://github.com/portabletext/editor/commit/c91e8a1fa4a2f639dc2334df1a1e058addf32314))
- **`isOverlappingSelection`:** account for more edge cases ([d051978](https://github.com/portabletext/editor/commit/d0519788e6e8669c1687dfe39cf9d32f75070efc))
- **`isOverlappingSelection`:** account for more edge cases ([dc9adf8](https://github.com/portabletext/editor/commit/dc9adf8e51c174042600d46ecda19d8fa4d023a9))
- **`isPointAfterSelection`:** don't reverse selection if not backward ([b69fbc7](https://github.com/portabletext/editor/commit/b69fbc763a2fa63c49605291a3e2ac4318a7a131))
- **`isPointBeforeSelection`:** don't reverse selection if not backward ([0dd79a3](https://github.com/portabletext/editor/commit/0dd79a3731788729104811113a53623d47b8bf33))
- **behavior actions:** don't pass entire context to actions ([e82b23d](https://github.com/portabletext/editor/commit/e82b23dadd8ec823724323637ea3e50626cead88))
- **deps:** update sanity monorepo to ^3.78.0 ([7bcaac8](https://github.com/portabletext/editor/commit/7bcaac8977d97567905fcf3f577f2c271472f09d))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.12

## [1.36.6](https://github.com/portabletext/editor/compare/editor-v1.36.5...editor-v1.36.6) (2025-03-03)

### Bug Fixes

- **insert.blocks:** support and require placement of insertion ([d157f17](https://github.com/portabletext/editor/commit/d157f1744da59809e4eb25a4419fa550beba40d7))
- **insert.blocks:** support insertion without a selection ([291365d](https://github.com/portabletext/editor/commit/291365d2de84b0b69816869781509bfd42e25cd2))

## [1.36.5](https://github.com/portabletext/editor/compare/editor-v1.36.4...editor-v1.36.5) (2025-03-03)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#863](https://github.com/portabletext/editor/issues/863)) ([ecad51c](https://github.com/portabletext/editor/commit/ecad51c80ec5d2f79255e6a8f27d50e935bb6b3d))

### Dependencies

- The following workspace dependencies were updated
  - devDependencies
    - racejar bumped to 1.2.1

## [1.36.4](https://github.com/portabletext/editor/compare/editor-v1.36.3...editor-v1.36.4) (2025-02-28)

### Bug Fixes

- **types:** rename `BehaviorActionIntend`-&gt;`BehaviorAction` ([907cf8c](https://github.com/portabletext/editor/commit/907cf8c8883d93e70a6ab3b7b1536a4296be3f8e))

## [1.36.3](https://github.com/portabletext/editor/compare/editor-v1.36.2...editor-v1.36.3) (2025-02-28)

### Bug Fixes

- avoid hijacking Shift+Enter `key.down` event ([087bea2](https://github.com/portabletext/editor/commit/087bea29ccd7259c079d35491fa36f82ceee1e12))

## [1.36.2](https://github.com/portabletext/editor/compare/editor-v1.36.1...editor-v1.36.2) (2025-02-28)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.77.2 ([1f9792e](https://github.com/portabletext/editor/commit/1f9792ea6468e2ca13c819b0abe94041b5238a27))
- **text/html converter:** fail if no blocks were deserialized ([6be9830](https://github.com/portabletext/editor/commit/6be98301b94d40e959b24882ff20153712a0bfad))
- **text/plain converter:** fail if no blocks were deserialized ([6921d73](https://github.com/portabletext/editor/commit/6921d736b17ffd0a064b38a9804c7760521e3572))
- **types:** don't reexport behavior types ([0e8b47f](https://github.com/portabletext/editor/commit/0e8b47fee156210655b481023a106130abd859c1))
- **types:** fix typedoc issues ([a7706bd](https://github.com/portabletext/editor/commit/a7706bd8a5e8fbbeef7b0c21599caea6616f4915))
- **types:** remove cyclic dependencies ([d718b2d](https://github.com/portabletext/editor/commit/d718b2da6624b4a90c4cb8e27b6987f9fe9bdb4f))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.11

## [1.36.1](https://github.com/portabletext/editor/compare/editor-v1.36.0...editor-v1.36.1) (2025-02-25)

### Bug Fixes

- mitigate syncing getting stuck if value changed while syncing ([cfa7523](https://github.com/portabletext/editor/commit/cfa7523cab8cd160086fdddde1f3d9b7a5e58ca3))

## [1.36.0](https://github.com/portabletext/editor/compare/editor-v1.35.4...editor-v1.36.0) (2025-02-25)

### Features

- **behaviors:** allow listening for all events using `"*"` ([baaf310](https://github.com/portabletext/editor/commit/baaf3107be5bad8fcd0436e79932cdda6db85bb6))
- **plugins:** export `DecoratorShortcutPlugin` ([3dc9d1a](https://github.com/portabletext/editor/commit/3dc9d1af7f7da7bddc5b801bad0c23fc147f1cfa))

### Bug Fixes

- deprecate `PortableTextEditor.(undo|redo)` ([73fd0b0](https://github.com/portabletext/editor/commit/73fd0b0d6de9fc3cf0f723608912af67d05644c1))
- **deps:** update sanity monorepo to ^3.77.1 ([3704f06](https://github.com/portabletext/editor/commit/3704f069fce69fd9c6956fa14d557223ee56e01a))
- only warn on `(deserialization|serialization).failure` ([b28369c](https://github.com/portabletext/editor/commit/b28369c4216fecb4320c73d17c4fe89ded111a15))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.10

## [1.35.4](https://github.com/portabletext/editor/compare/editor-v1.35.3...editor-v1.35.4) (2025-02-24)

### Bug Fixes

- bulk mutations by action ID ([3cc2e69](https://github.com/portabletext/editor/commit/3cc2e69fee91196a0036dd0c3c3a9d71843cede5))
- replace mutation debounce with a typing debounce ([9114aa3](https://github.com/portabletext/editor/commit/9114aa3a2fd1f93348b89da5d04429d82650aadc))

## [1.35.3](https://github.com/portabletext/editor/compare/editor-v1.35.2...editor-v1.35.3) (2025-02-24)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#831](https://github.com/portabletext/editor/issues/831)) ([6c27e5a](https://github.com/portabletext/editor/commit/6c27e5a3e3f8d5745dd43621e81664461a92702e))

## [1.35.2](https://github.com/portabletext/editor/compare/editor-v1.35.1...editor-v1.35.2) (2025-02-24)

### Bug Fixes

- avoid mutation emission getting stuck ([71f66d4](https://github.com/portabletext/editor/commit/71f66d4dd95f546c3ecf0d91234404cac955960e))
- **deps:** update dependency rxjs to ^7.8.2 ([be33cc7](https://github.com/portabletext/editor/commit/be33cc7c42e3c3609b8fd6f38167f6f736023b1b))

## [1.35.1](https://github.com/portabletext/editor/compare/editor-v1.35.0...editor-v1.35.1) (2025-02-21)

### Bug Fixes

- deprecate `EditorEventListener` ([3c83e84](https://github.com/portabletext/editor/commit/3c83e84d6ec656a5dd8dd8b29319bd1198b73d51))
- don't refresh keys when dragging internally ([14ec982](https://github.com/portabletext/editor/commit/14ec982d6545b243f6eb55badf9bc658096c7abf))

## [1.35.0](https://github.com/portabletext/editor/compare/editor-v1.34.1...editor-v1.35.0) (2025-02-21)

### Features

- **behavior:** provide `EditorSnapshot` in guards and actions ([7922708](https://github.com/portabletext/editor/commit/79227080dde8bb739ba0a5ee7eb15e2dc6fa1a3a))
- **markdown plugin:** add `code` shortcut support ([522afb9](https://github.com/portabletext/editor/commit/522afb945bebed964d75dce9a9294293e7d18302))
- **markdown plugin:** add ~~strike-through~~ shortcut support ([cc718d3](https://github.com/portabletext/editor/commit/cc718d335f916c6284f93294b3a879be29fbeede))

### Bug Fixes

- **deps:** update sanity monorepo to ^3.76.1 ([03e26b9](https://github.com/portabletext/editor/commit/03e26b9939ef0bb8e1679927c5261a60859cf2fd))
- **deps:** update sanity monorepo to ^3.76.3 ([149a654](https://github.com/portabletext/editor/commit/149a6548afed5464f289fd2f2a6fce453873f7d3))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.9

## [1.34.1](https://github.com/portabletext/editor/compare/editor-v1.34.0...editor-v1.34.1) (2025-02-18)

### Bug Fixes

- add missing `originEvent` on `serialization.failure` ([9f7ce71](https://github.com/portabletext/editor/commit/9f7ce718dd96fee97932720d883d46c43e301aca))
- allow serializing dragged data ([a503272](https://github.com/portabletext/editor/commit/a5032729d553bfe26f05121157d2cb7f0fbe6cfd))

## [1.34.0](https://github.com/portabletext/editor/compare/editor-v1.33.6...editor-v1.34.0) (2025-02-18)

### Features

- **utils:** add `childSelectionPointToBlockOffset` ([a30afea](https://github.com/portabletext/editor/commit/a30afea94535c12caf050f21e360e91c33b48726))

### Bug Fixes

- **`decorator.add`:** use `offsets` rather than `selection` ([3911b20](https://github.com/portabletext/editor/commit/3911b20fde1dbc269e7ca73e623c3520aa263a48))
- **markdown emphasis:** account for variable `insert.text` text length ([9fb8d31](https://github.com/portabletext/editor/commit/9fb8d31366df63b2c5ba99e80612fe95b52a5267))
- **markdown emphasis:** guard against inline objects in prefixes/suffixes ([37e5a06](https://github.com/portabletext/editor/commit/37e5a0659ce56e5dd4b366095fb71abae003b6bb))
- **markdown emphasis:** remove decorator from caret after emphasis ([7665f29](https://github.com/portabletext/editor/commit/7665f2939711dddd4e5d10023048b1d38844cec8))

## [1.33.6](https://github.com/portabletext/editor/compare/editor-v1.33.5...editor-v1.33.6) (2025-02-17)

### Bug Fixes

- **`block.set`:** remove reliance on knowing block type ([eaa9f0c](https://github.com/portabletext/editor/commit/eaa9f0cfafbcd817a9265f8ce8e83110225aec08))
- **`block.unset`:** remove reliance on knowing block type ([12d01fc](https://github.com/portabletext/editor/commit/12d01fc7a69068fb82396fb230651f3cb9393d58))
- **behaviors:** remove `text block.(set|unset)` ([be9d834](https://github.com/portabletext/editor/commit/be9d834a3671a6ab297aade5458543885daea51b))
- **deps:** update sanity monorepo to ^3.75.1 ([144b978](https://github.com/portabletext/editor/commit/144b978191b78a48f944b0e885c11f6263ec7ba4))
- improve block parsing ([5a14b0e](https://github.com/portabletext/editor/commit/5a14b0e7fe04d66774f4b32156c55dd23e05853f))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.8

## [1.33.5](https://github.com/portabletext/editor/compare/editor-v1.33.4...editor-v1.33.5) (2025-02-17)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#806](https://github.com/portabletext/editor/issues/806)) ([e4961d8](https://github.com/portabletext/editor/commit/e4961d8249a23aac675af90880c28f22a37aae3c))

## [1.33.4](https://github.com/portabletext/editor/compare/editor-v1.33.3...editor-v1.33.4) (2025-02-14)

### Bug Fixes

- **`sliceBlock`:** issue with slicing a single block ([ee42fa2](https://github.com/portabletext/editor/commit/ee42fa238ee3c5d427c6056613ee659f9b6ea1ec))

## [1.33.3](https://github.com/portabletext/editor/compare/editor-v1.33.2...editor-v1.33.3) (2025-02-13)

### Bug Fixes

- **`blockOffsetToSpanSelectionPoint`:** account for the direction of the offset ([b55d3f2](https://github.com/portabletext/editor/commit/b55d3f26919c3e62a217b045b2fcf885e0c0b945))
- **`getSelectionText`:** account for more edge cases ([9a73f62](https://github.com/portabletext/editor/commit/9a73f624448812cdaaea773996143072e49afb87))

## [1.33.2](https://github.com/portabletext/editor/compare/editor-v1.33.1...editor-v1.33.2) (2025-02-12)

### Bug Fixes

- make sure Mod+Backspace can delete line backwards ([da95223](https://github.com/portabletext/editor/commit/da9522342c451e8b1ffe6ac055cf537a49310a2a))

## [1.33.1](https://github.com/portabletext/editor/compare/editor-v1.33.0...editor-v1.33.1) (2025-02-12)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.75.0 ([8f9bd9b](https://github.com/portabletext/editor/commit/8f9bd9bccdb0ba824885a592be3c497280af288b))
- **markdown emphasis:** fix edge case producing wrong match ([48361cf](https://github.com/portabletext/editor/commit/48361cf968fd1eac0d7e3ca94331de03cd1da7f6))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.7

## [1.33.0](https://github.com/portabletext/editor/compare/editor-v1.32.0...editor-v1.33.0) (2025-02-11)

### Features

- **`decorator.add`:** allow manual `selection` ([1d1daaa](https://github.com/portabletext/editor/commit/1d1daaa589df023e7563ac95ce39b1be13fda7b9))
- **markdown plugin:** add bold/italic shortcut support ([1051546](https://github.com/portabletext/editor/commit/1051546e8017c5ddd6d41b98f1d522e5821d0d0c))
- **selectors:** add `getAnchor(Block|Child|Span|TextBlock)` ([e860e22](https://github.com/portabletext/editor/commit/e860e220459668d074e2b6f58991f102b670f3fd))
- **selectors:** add `getTrimmedSelection` ([0f71c5f](https://github.com/portabletext/editor/commit/0f71c5f0bc668c6851a239abb582b6aadf67741c))
- **utils:** add `blockOffsetsToSelection` ([09de8d8](https://github.com/portabletext/editor/commit/09de8d8557632ab7097a08238ec8a830518d9ac1))

### Bug Fixes

- **`delete.text`:** trim inline objects on the selection edge ([ef387b4](https://github.com/portabletext/editor/commit/ef387b4dc1019db2bc8aae14d9cbe4658ad095ca))
- **markdown behaviors:** respect preceding inline objects ([31d06ab](https://github.com/portabletext/editor/commit/31d06abd5afc4e982cdd203a555ade5eb7fb961c))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/patches bumped to 1.1.3

## [1.32.0](https://github.com/portabletext/editor/compare/editor-v1.31.2...editor-v1.32.0) (2025-02-10)

### Features

- **behaviors:** add `history.redo`/`history.undo` events and actions ([9e1e78d](https://github.com/portabletext/editor/commit/9e1e78d838d515a4ba196bdb533e4e78807eb23d))
- **behaviors:** merge action sets into single undo steps ([7d1d24b](https://github.com/portabletext/editor/commit/7d1d24b7fe185af0f802837c97469aec5d132a6b))

## [1.31.2](https://github.com/portabletext/editor/compare/editor-v1.31.1...editor-v1.31.2) (2025-02-10)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#786](https://github.com/portabletext/editor/issues/786)) ([938ac18](https://github.com/portabletext/editor/commit/938ac180435dafef851ffdb6f4984f09e0a10573))

## [1.31.1](https://github.com/portabletext/editor/compare/editor-v1.31.0...editor-v1.31.1) (2025-02-10)

### Dependencies

- The following workspace dependencies were updated
  - devDependencies
    - racejar bumped to 1.2.0

## [1.31.0](https://github.com/portabletext/editor/compare/editor-v1.30.6...editor-v1.31.0) (2025-02-07)

### Features

- **selectors:** add `getCaretWordSelection` and more ([763e64a](https://github.com/portabletext/editor/commit/763e64a98a7779fc3c3696d7601df423ffc3f05d))

### Bug Fixes

- avoid error when adding annotation ad the end of a block ([501fc0f](https://github.com/portabletext/editor/commit/501fc0f8684b12779d27a1a5425e739acfe47a69))

## [1.30.6](https://github.com/portabletext/editor/compare/editor-v1.30.5...editor-v1.30.6) (2025-02-06)

### Bug Fixes

- **deps:** update dependency @portabletext/to-html to ^2.0.14 ([e44c098](https://github.com/portabletext/editor/commit/e44c098b69874ebd0ef84aa197d8ec561947ffe3))

## [1.30.5](https://github.com/portabletext/editor/compare/editor-v1.30.4...editor-v1.30.5) (2025-02-06)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.74.1 ([bc4b1bc](https://github.com/portabletext/editor/commit/bc4b1bcb15e66d9ff49771944c20e4c9eccae45d))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.6

## [1.30.4](https://github.com/portabletext/editor/compare/editor-v1.30.3...editor-v1.30.4) (2025-02-05)

### Bug Fixes

- **selector.getSelectedSpans:** don't include spans at the edge of a selection ([9f50557](https://github.com/portabletext/editor/commit/9f505579036e1280ac4aeb4cf16b78adcde65e9b))

## [1.30.3](https://github.com/portabletext/editor/compare/editor-v1.30.2...editor-v1.30.3) (2025-02-05)

### Bug Fixes

- add debug statements to sync machine ([1b88141](https://github.com/portabletext/editor/commit/1b88141b8df307aa9aac80dbfc18a5ca23cbd8b7))
- **deps:** update sanity monorepo to ^3.73.0 ([8825ef6](https://github.com/portabletext/editor/commit/8825ef6ad652c1227f404eb222b8bcda2638c4c8))
- **deps:** update sanity monorepo to ^3.74.0 ([1a3296e](https://github.com/portabletext/editor/commit/1a3296e506f06a23a2a7a82c9ecec45bfac41f39))
- make sure value sync is retried when busy ([02213d1](https://github.com/portabletext/editor/commit/02213d1b792664488d6a75019170f3599e906be2))
- remove noisy debug statement ([7078fcd](https://github.com/portabletext/editor/commit/7078fcd91934488c42eb6d4ff24135a659db258a))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.5
  - devDependencies
    - racejar bumped to 1.1.3

## [1.30.2](https://github.com/portabletext/editor/compare/editor-v1.30.1...editor-v1.30.2) (2025-02-04)

### Bug Fixes

- fall back to custom insert.soft break action ([bf7e467](https://github.com/portabletext/editor/commit/bf7e467d425136c029f7d02d8950a51b8ca43824))
- make line breaks work on WebKit ([9d40139](https://github.com/portabletext/editor/commit/9d401392bbd58bcef7dbc0510b87988b2fe47f5e))
- remove `coreBehavior` export ([1c801dd](https://github.com/portabletext/editor/commit/1c801dd79ea0ccc330d109bafa726bb178cd635a))

## [1.30.1](https://github.com/portabletext/editor/compare/editor-v1.30.0...editor-v1.30.1) (2025-02-03)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([4b48c5b](https://github.com/portabletext/editor/commit/4b48c5b41df1b9002abd430dc5d6c5bf98587a26))

## [1.30.0](https://github.com/portabletext/editor/compare/editor-v1.29.0...editor-v1.30.0) (2025-02-03)

### Features

- **selectors:** add `isOverlappingSelection` ([906f577](https://github.com/portabletext/editor/commit/906f577708c269e05535ae23853ceff71eda2f11))

### Bug Fixes

- add more deprecation messages to `PortableTextEditor` methods ([aaf0736](https://github.com/portabletext/editor/commit/aaf073619e022ebec7cbfde84f8fef4696252b93))
- make sure you can set block object properties using patches ([268dec9](https://github.com/portabletext/editor/commit/268dec92e30a0e5c6ba7a49acac627b92db08d0e))

## [1.29.0](https://github.com/portabletext/editor/compare/editor-v1.28.0...editor-v1.29.0) (2025-02-03)

### Features

- **behaviors:** add `delete` event and action ([d8673cd](https://github.com/portabletext/editor/commit/d8673cd5d7554f29e305ba657fc1e7f40e916a58))
- **plugins:** add `BehaviorPlugin` ([cf45c53](https://github.com/portabletext/editor/commit/cf45c5373012f986ae3c67ac397ac02c58ccb828))
- **plugins:** add `OneLinePlugin` ([e31fd23](https://github.com/portabletext/editor/commit/e31fd232afe4ba0c2c929da6046f2a2ee05d7528))
- **selectors:** add `getSelection(Start|End)Point` ([9dfca56](https://github.com/portabletext/editor/commit/9dfca5604ce47e36a10cb624610b7966c8269841))
- **utils:** add `isSpan/isTextBlock/mergeTextBlocks/splitTextBlock` ([97d08bf](https://github.com/portabletext/editor/commit/97d08bf6bbdb600be30c4965fc4159be9ab63987))

### Bug Fixes

- **behaviors:** don't hijack `insert.soft break` ([111b66f](https://github.com/portabletext/editor/commit/111b66f9fbcb32f9bdd95528cfb19a438e6b7695))
- **behaviors:** raise `insert.blocks` on `deserialization.success` ([324c64b](https://github.com/portabletext/editor/commit/324c64ba1e917c6cd5af583c9432ca69873b1803))

## [1.28.0](https://github.com/portabletext/editor/compare/editor-v1.27.0...editor-v1.28.0) (2025-01-31)

### Features

- **selectors:** add `getActiveAnnotations` ([2c86729](https://github.com/portabletext/editor/commit/2c8672957958c04ce7bfed61d631fabeeb1f7558))
- **selectors:** add `getSelection` ([950df9f](https://github.com/portabletext/editor/commit/950df9f6e7210bf57fa238cf02611cb861766c8d))
- **selectors:** add `getValue` ([b43e54d](https://github.com/portabletext/editor/commit/b43e54dcdd3efa48947f8286f94680ab8c103ad2))

### Bug Fixes

- add deprecation messages to `PortableTextEditor` methods ([e21a591](https://github.com/portabletext/editor/commit/e21a591483c52bc23577c14602485570dc01bd8c))
- avoid crash on `insert.break` before inline object ([a759bd4](https://github.com/portabletext/editor/commit/a759bd4a1cdfa6c0b56b377a5042cd7f8f2ec8a1))
- **deps:** update dependency slate-dom to ^0.112.2 ([50cf13a](https://github.com/portabletext/editor/commit/50cf13a7c60b05239726f49551a1cfa61423652c))
- remove confusing default annotation component ([9c0c903](https://github.com/portabletext/editor/commit/9c0c9033139735894716b2fbf29826ad9d1b161f))
- render default inline object as a span ([8fb51ae](https://github.com/portabletext/editor/commit/8fb51ae540b18008d21e237335538bbf7cb7e009))

## [1.27.0](https://github.com/portabletext/editor/compare/editor-v1.26.3...editor-v1.27.0) (2025-01-29)

### Features

- ship initial `@portabletext/editor/plugins` ([c026557](https://github.com/portabletext/editor/commit/c0265574960cfcdfcf0244dcb84397de8d9555e1))

### Bug Fixes

- avoid clearing initial placeholder value ([072d729](https://github.com/portabletext/editor/commit/072d729c31d4aaf9782a7c2708edeb59f1d4eedd))
- **deps:** update sanity monorepo to ^3.72.1 ([8a82ff8](https://github.com/portabletext/editor/commit/8a82ff8a838d2ee7759060a81fbd819b64061a9c))
- mark `mutation` and `patches` events `[@public](https://github.com/public)` ([17eea93](https://github.com/portabletext/editor/commit/17eea932bc6e923ffeed2a08af98452098c1217d))
- mark `PickFromUnion`/`OmitFromUnion` `[@internal](https://github.com/internal)` ([76dd35b](https://github.com/portabletext/editor/commit/76dd35bf0ce181d885b7a139d6eadf35f1ba7ee8))
- remove `[@internal](https://github.com/internal)` type exports ([8c74ea3](https://github.com/portabletext/editor/commit/8c74ea3c3a2029c5d58b247bb0dad1cc27a43386))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.4

## [1.26.3](https://github.com/portabletext/editor/compare/editor-v1.26.2...editor-v1.26.3) (2025-01-27)

### Bug Fixes

- allow safe behaviors while syncing ([cd2813a](https://github.com/portabletext/editor/commit/cd2813ae0b4c1633e25911b4cc5bac7a504a1b6d))

## [1.26.2](https://github.com/portabletext/editor/compare/editor-v1.26.1...editor-v1.26.2) (2025-01-27)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#735](https://github.com/portabletext/editor/issues/735)) ([f3ce24d](https://github.com/portabletext/editor/commit/f3ce24d52b70c55e668cda64a1477e7b091168a6))

### Dependencies

- The following workspace dependencies were updated
  - devDependencies
    - racejar bumped to 1.1.2

## [1.26.1](https://github.com/portabletext/editor/compare/editor-v1.26.0...editor-v1.26.1) (2025-01-24)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.71.2 ([5c815ce](https://github.com/portabletext/editor/commit/5c815ce18ce0e7445cedf09749161d768fe51cc7))
- make text block parsing more lax ([7032886](https://github.com/portabletext/editor/commit/703288667ca038c79baa156f253535189856f59f))
- only generate new `_key`s when necessary ([4552bd4](https://github.com/portabletext/editor/commit/4552bd4b017b9d8782ee5a2c5f37eb0dc9893db7))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.3

## [1.26.0](https://github.com/portabletext/editor/compare/editor-v1.25.0...editor-v1.26.0) (2025-01-23)

### Features

- **behaviors:** add `block.(set|unset)` events and actions ([f804157](https://github.com/portabletext/editor/commit/f804157fb2f2bfa6d099dc20086980ac0487eafd))
- **behaviors:** add `insert.block` event and action ([0fd745b](https://github.com/portabletext/editor/commit/0fd745b9358c4622056a3541e44c3b92cb018b0c))
- **core behaviors:** raise `insert.text` event from `insert.sort break` Behavior ([c35b7bd](https://github.com/portabletext/editor/commit/c35b7bd284278f3d7eee89c4fd0382a0c4bbbfc9))
- move `insert.break` at start/end of text block to core Behaviors ([56ff60b](https://github.com/portabletext/editor/commit/56ff60bd1e3c1eb71379b31448fb066d6e3edd49))
- **selectors:** add `isAtThe(End|Start)OfBlock` ([470d533](https://github.com/portabletext/editor/commit/470d53390074878485f2e25d2d8697ee8a22e8c6))
- **utils:** add `getBlockEndPoint` ([e9d208f](https://github.com/portabletext/editor/commit/e9d208f89eb31ae8106f9517d16afdbacdd1ff2f))
- **utils:** add `isEqualSelectionPoints` ([d8c3941](https://github.com/portabletext/editor/commit/d8c394131b6da6b62960ee88a34292d925fae3ad))

### Bug Fixes

- fix issue with inserting block before/after empty block in empty editor ([3622e7d](https://github.com/portabletext/editor/commit/3622e7de303e493a7730b0fc9b524b6cf7db48ae))
- **selectors:** account for no selection in `isSelectionCollapsed` ([e3e5766](https://github.com/portabletext/editor/commit/e3e5766a3b323193ebf0577e2a46b1ee73230ffe))

## [1.25.0](https://github.com/portabletext/editor/compare/editor-v1.24.0...editor-v1.25.0) (2025-01-22)

### Features

- **behaviors:** promote `annotation.toggle` to an event ([8383b3b](https://github.com/portabletext/editor/commit/8383b3bf14106c889d75c86a34311e699e38312e))
- **behaviors:** promote `decorator.(add|remove)` to events ([079b4e4](https://github.com/portabletext/editor/commit/079b4e48ab5ec3103fe619099823486115de82d4))
- **behaviors:** promote `delete.block` to an event ([df466a3](https://github.com/portabletext/editor/commit/df466a3c19cef002c943dd6da9530e80ab7af232))
- **behaviors:** promote `delete.text` to an event ([435de66](https://github.com/portabletext/editor/commit/435de66c00e811b9d4241aa3b6d7d50fd47d2c45))
- **behaviors:** promote `insert.span` to an event ([7b3b2c3](https://github.com/portabletext/editor/commit/7b3b2c34876a852a29499391fe85dd1f092c5011))
- **behaviors:** promote `insert.text block` to an event ([3c78ed2](https://github.com/portabletext/editor/commit/3c78ed2906feed58bc08bbbb2e55ddb5f1742400))
- **behaviors:** promote `list item.(add|remove)` to events ([63cbaca](https://github.com/portabletext/editor/commit/63cbacac38bc95c0e986f35547572a3d8a6d678e))
- **behaviors:** promote `move.*` actions to events ([485e189](https://github.com/portabletext/editor/commit/485e189b0569748a2af40d7d16c4d09fc5ab035a))
- **behaviors:** promote `select.*` actions to events ([81f3858](https://github.com/portabletext/editor/commit/81f385805631b21bb75b3b3c77454437da2b0cb9))
- **behaviors:** promote `style.(add|remove)` to events ([6a5f1f6](https://github.com/portabletext/editor/commit/6a5f1f6a5e645f1d2e1083dd3c6eb447ab0dab8e))
- **behaviors:** promote `text block.*` actions to events ([b9057da](https://github.com/portabletext/editor/commit/b9057daaa1c90fa90802964002f55411be6a6efa))
- **core behaviors:** raise `annotation.(add|remove)` events ([3ff7498](https://github.com/portabletext/editor/commit/3ff74985d90d2552f2f796a2582679442ce280ae))
- **core behaviors:** raise `decorator.(add|remove)` events ([ce99235](https://github.com/portabletext/editor/commit/ce99235d4faadb144acc057016cd75499754a911))
- **core behaviors:** raise `delete.block` and `select` ([ab5fb23](https://github.com/portabletext/editor/commit/ab5fb23c119fcc73cd3bfa777558dc3469505270))
- **core behaviors:** raise `insert.text block` and `select.previous block` events ([17bc728](https://github.com/portabletext/editor/commit/17bc72801b8b40bc812a8e117e2bb2dc39cfa511))
- **core behaviors:** raise `list item.(add|remove)` events ([2b1fdb7](https://github.com/portabletext/editor/commit/2b1fdb7658c360ec82cff41fc82711f9eb07c193))
- **core behaviors:** raise `style.(add|remove)` events ([6f5acb8](https://github.com/portabletext/editor/commit/6f5acb85d5a928cc58ed2929b32bbe981e540fb1))
- **core behaviors:** raise `text block.*` events ([6c4b581](https://github.com/portabletext/editor/commit/6c4b581695a81628e13b84845fcd29de8b3be4de))

### Bug Fixes

- **behaviors:** add missing events to `editor.send(...)` ([03f3192](https://github.com/portabletext/editor/commit/03f31922f25805947277f089132b8372ab280b39))
- **deps:** update sanity monorepo to ^3.71.1 ([6234d33](https://github.com/portabletext/editor/commit/6234d33cd970e2a7f8b9397848181e5c9c8685fc))
- **EditorEventListener:** only emit external events ([f5df2e3](https://github.com/portabletext/editor/commit/f5df2e307c3d38b448e3f3a89084721dd5ba3839))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.2

## [1.24.0](https://github.com/portabletext/editor/compare/editor-v1.23.0...editor-v1.24.0) (2025-01-22)

### Features

- **behaviors:** add `data transfer.set` event and action ([be40256](https://github.com/portabletext/editor/commit/be402565a6b69569b46f677bd5b19f54fe1bb2e9))
- **behaviors:** add `deserialize`/`deserialization.(failure|success)` events ([e7e0327](https://github.com/portabletext/editor/commit/e7e0327383937f6277e90b74043bbd7d484278f1))
- **behaviors:** add `insert.blocks` event and action ([eb3d40f](https://github.com/portabletext/editor/commit/eb3d40fee67be6d904def56fda7bbc3ec9e94535))
- **behaviors:** add `serialize`/`serialization.(failure|success)` events ([7381a27](https://github.com/portabletext/editor/commit/7381a27990e281a813b153e9cc5f382d497b2009))

### Bug Fixes

- **behaviors:** add `reason` to `(de)serialization.failure` events ([e925306](https://github.com/portabletext/editor/commit/e925306ebb2915337c1fe975371dde8967135e10))
- **behaviors:** allow `selection` events when read-only ([3fed8d4](https://github.com/portabletext/editor/commit/3fed8d464c7d6c6821e11f5630cd61befab4a43b))
- **behaviors:** handle `copy/deserialize` events when read-only ([f92006d](https://github.com/portabletext/editor/commit/f92006dfd1955c79541a7c5b482c17a15c7166bf))
- **converters:** implement `application/json` deserialization ([d32e582](https://github.com/portabletext/editor/commit/d32e582366d967f1c1626756d8b57ed324767d72))
- **deps:** update dependency @sanity/diff-match-patch to ^3.2.0 ([371ac30](https://github.com/portabletext/editor/commit/371ac30d5ae8d3eece2fa9789a227a34ae35afc6))
- **deps:** update dependency slate-react to v0.112.1 ([7f34dab](https://github.com/portabletext/editor/commit/7f34dab6a2d914d61632da32c51e2e4da75505f1))
- **deps:** update sanity monorepo to ^3.71.0 ([8527763](https://github.com/portabletext/editor/commit/85277637914a4f9b00e79346874fbe9b3a35eac8))
- improve default `application/x-portable-text` deserialization ([fb36703](https://github.com/portabletext/editor/commit/fb3670364bd54611377742def115d223172a988c))
- improve default `text/html` serialization ([f0c1380](https://github.com/portabletext/editor/commit/f0c138079dc5f94c1b0de721aa39248253648071))
- remove unused `application/x-portable-text-event-origin` ([d018a88](https://github.com/portabletext/editor/commit/d018a88c76f85871a48ab4b51bac0739b6ca43e8))
- **serialize:** remove `drag` `originEvent` ([6610f24](https://github.com/portabletext/editor/commit/6610f2466278b83c3744dce8ecb63be421fa6e43))
- **sliceBlocks:** better inline object handling ([1007296](https://github.com/portabletext/editor/commit/100729683b05be67a81f71a15fc0b86cc96bcd83))
- **sliceBlocks:** handle starting on a non-text block ([b6e936d](https://github.com/portabletext/editor/commit/b6e936d804adc2eced79f9fa52f67ecffba90d0d))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.1
    - @portabletext/patches bumped to 1.1.2

## [1.23.0](https://github.com/portabletext/editor/compare/editor-v1.22.0...editor-v1.23.0) (2025-01-20)

### Features

- allow updating `keyGenerator` using event ([b3b31dc](https://github.com/portabletext/editor/commit/b3b31dcd62549bb3a015f973dd399d93aae39236))

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#711](https://github.com/portabletext/editor/issues/711)) ([dc88d46](https://github.com/portabletext/editor/commit/dc88d4696bee390d1eac18296b251e3b0600a2bb))
- **utils:** improve `sliceBlocks` ([17e4eaa](https://github.com/portabletext/editor/commit/17e4eaac7c91f063bd84cfc9fe6177b1ba6be4ba))

## [1.22.0](https://github.com/portabletext/editor/compare/editor-v1.21.6...editor-v1.22.0) (2025-01-17)

### Features

- **selectors:** add `getSelectedSlice` ([401429e](https://github.com/portabletext/editor/commit/401429e112e8a87f24a85c4675c2ae3c629b883b))
- **utils:** add `sliceBlocks` ([d623151](https://github.com/portabletext/editor/commit/d623151e666e12a48619dc9aa58045e0baaad4d8))

### Bug Fixes

- avoid accidentally titling `image` `"Tmp Image"` ([1c0cb2c](https://github.com/portabletext/editor/commit/1c0cb2c4ead0814854b409040c863d66e1ee6323))

## [1.21.6](https://github.com/portabletext/editor/compare/editor-v1.21.5...editor-v1.21.6) (2025-01-15)

### Bug Fixes

- **deps:** update dependency debug to ^4.4.0 ([388a8fa](https://github.com/portabletext/editor/commit/388a8fa1c5ca36c5be0c1a2e1dbca5c958690d34))
- **deps:** update sanity monorepo to ^3.70.0 ([b345181](https://github.com/portabletext/editor/commit/b345181e424e8702f88f5d2f10a0ca7cbce0061e))
- **deps:** Update xstate ([35e12a1](https://github.com/portabletext/editor/commit/35e12a18fbeefc940ca89e442ffc9bce54d16050))
- forward `keyGenerator` to `block-tools` ([dedba0c](https://github.com/portabletext/editor/commit/dedba0cb40219fe239938acba1d04bee99b092c5))
- remove redundant calls to `normalizeBlock` ([e1bf217](https://github.com/portabletext/editor/commit/e1bf217499257bc581ca1220525ddf27a5500ad4))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.1.0

## [1.21.5](https://github.com/portabletext/editor/compare/editor-v1.21.4...editor-v1.21.5) (2025-01-14)

### Bug Fixes

- **editor:** align workspace package references ([ed09c5d](https://github.com/portabletext/editor/commit/ed09c5dac4db8db8cba2839beaa3a861b97a7f66))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.0.2

## [1.21.4](https://github.com/portabletext/editor/compare/editor-v1.21.3...editor-v1.21.4) (2025-01-14)

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/block-tools bumped to 1.0.1

## [1.21.3](https://github.com/portabletext/editor/compare/editor-v1.21.2...editor-v1.21.3) (2025-01-13)

### Bug Fixes

- **editor:** use `@portabletext/block-tools` ([01f70e6](https://github.com/portabletext/editor/commit/01f70e6b0dda909742129339630c2cedb1cc5db2))

## [1.21.2](https://github.com/portabletext/editor/compare/editor-v1.21.1...editor-v1.21.2) (2025-01-13)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([56f2eef](https://github.com/portabletext/editor/commit/56f2eefa12727077bc817f313e9a601cf551b836))
- **deps:** update react compiler dependencies 🤖 ✨ ([#684](https://github.com/portabletext/editor/issues/684)) ([573eb23](https://github.com/portabletext/editor/commit/573eb23f63d5527971e183b56ebf9af56057e8fc))

## [1.21.1](https://github.com/portabletext/editor/compare/editor-v1.21.0...editor-v1.21.1) (2025-01-10)

### Bug Fixes

- automatically recover from faulty operations ([710d079](https://github.com/portabletext/editor/commit/710d079cef45cdad9a1cfce6e0c9d066499f56ea))
- **behaviors:** fall back to built-in Slate `select` and `insertText` events ([ce182c2](https://github.com/portabletext/editor/commit/ce182c2221260f0e52a71ca76043123c2f4f97a4))
- guard against potential infinite loops ([aa5b43f](https://github.com/portabletext/editor/commit/aa5b43f29a2782ba95c8e863ada78a408db28f92))

## [1.21.0](https://github.com/portabletext/editor/compare/editor-v1.20.0...editor-v1.21.0) (2025-01-09)

### Features

- **behaviors:** allow raising of custom events ([4fb287c](https://github.com/portabletext/editor/commit/4fb287c00610088bb2016e59680224416299241b))
- **behaviors:** support custom behavior events ([3e61f6d](https://github.com/portabletext/editor/commit/3e61f6dc83baafa839e44756a69daa7c02a93495))
- **selectors:** add `isPointAfterSelection` ([83f50f7](https://github.com/portabletext/editor/commit/83f50f79e4330c89db9ca280828bf41dca697677))
- **selectors:** add `isPointBeforeSelection` ([e07875b](https://github.com/portabletext/editor/commit/e07875b072e9f90358f747c76a0e5991cbb7fd8d))
- ship initial `@portabletext/editor/utils` ([c0022ad](https://github.com/portabletext/editor/commit/c0022ad98b5871621717e336bfd308578f2294d4))

### Bug Fixes

- **deps:** update sanity monorepo to ^3.69.0 ([f9336b8](https://github.com/portabletext/editor/commit/f9336b81e06735c86e1fbb980282a5b805d5ecb4))
- export `PortableTextSpan` ([5dcb14a](https://github.com/portabletext/editor/commit/5dcb14aaf62586280c49fbb497ee67f0e5878a4b))
- **selectors:** fix issue with `getSelectionText` ([aa8e247](https://github.com/portabletext/editor/commit/aa8e2478eb71881ed8eb5099c8c03c60a05452c7))
- **utils:** make `spanSelectionPointToBlockOffset` more lax ([7593026](https://github.com/portabletext/editor/commit/759302641219a5ce79c5b077d3240f77f5521fd2))

## [1.20.0](https://github.com/portabletext/editor/compare/editor-v1.19.0...editor-v1.20.0) (2025-01-07)

### Features

- **behavior:** add `editor.registerBehavior` for ad-hoc behavior registering ([b482ad0](https://github.com/portabletext/editor/commit/b482ad0c86a1a5fe39789efd4074e3000496463d))

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([b58e9f9](https://github.com/portabletext/editor/commit/b58e9f900488593f94b97a7268aecd0305004f96))
- remove styled-components ([f7fcd53](https://github.com/portabletext/editor/commit/f7fcd534a43dc668c62b5294dfd780316dac73f8))
- temp downgrade compiler runtime ([1b2ecea](https://github.com/portabletext/editor/commit/1b2ecea0c488ea9edf68a915ce6b984095f181f9))

## [1.19.0](https://github.com/portabletext/editor/compare/editor-v1.18.7...editor-v1.19.0) (2025-01-03)

### Features

- **behavior:** add `raise` action for raising synthetic events ([3cd64ac](https://github.com/portabletext/editor/commit/3cd64ac994f2e384bd7782424bc6f6a98286a650))
- **behavior:** add `select` event ([b2dcb37](https://github.com/portabletext/editor/commit/b2dcb372f5d7796ac44b35a1ac961d81304e5689))

### Bug Fixes

- **behavior:** remove `annotation.toggle` and `decorator.(add|remove)` events ([3888535](https://github.com/portabletext/editor/commit/38885357f0bb17a7ad221bf7b132b5c97e7fdd64))
- **behavior:** remove `reselect` action ([eddd8b3](https://github.com/portabletext/editor/commit/eddd8b3aeddb12e2a29436ba23a39fce89294286))
- **selectors:** fix issue with `getSelectedSpans` selecting too much ([bd0f8c0](https://github.com/portabletext/editor/commit/bd0f8c03e84f0fd58193215409c1572f8e3f4f2a))

## [1.18.7](https://github.com/portabletext/editor/compare/editor-v1.18.6...editor-v1.18.7) (2024-12-30)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([2c6c8b0](https://github.com/portabletext/editor/commit/2c6c8b04415a476f78c5c1be2ec7d1091ac54ad8))
- **deps:** Update xstate ([293da67](https://github.com/portabletext/editor/commit/293da6771e372d45ed54b11362c4e40040de8e23))

## [1.18.6](https://github.com/portabletext/editor/compare/editor-v1.18.5...editor-v1.18.6) (2024-12-24)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([566120a](https://github.com/portabletext/editor/commit/566120a4c3b99bca6250ddc5255793bb37076365))

## [1.18.5](https://github.com/portabletext/editor/compare/editor-v1.18.4...editor-v1.18.5) (2024-12-20)

### Bug Fixes

- **deps:** update sanity monorepo to ^3.68.2 ([4a17f61](https://github.com/portabletext/editor/commit/4a17f616bba3c80b63c483f8f2e2ada9b6c69343))
- **deps:** update sanity monorepo to ^3.68.3 ([4b633fa](https://github.com/portabletext/editor/commit/4b633fa15521b4fd2a65a3f97b284f65be3678c7))
- **emoji picker:** only abort on Escape ([5a0ef7b](https://github.com/portabletext/editor/commit/5a0ef7b116d9dd2b5ff9145188411a8ed7741f28))
- guard against trying to select a block directly ([bbd3a22](https://github.com/portabletext/editor/commit/bbd3a22e6740416dcc5e0584b2305eeb682cc6f0))

## [1.18.4](https://github.com/portabletext/editor/compare/editor-v1.18.3...editor-v1.18.4) (2024-12-20)

### Bug Fixes

- **schema definition:** remove `icon` ([b83c1e4](https://github.com/portabletext/editor/commit/b83c1e47c6bced5df40b1503e1cdb3f5a505de5e))

## [1.18.3](https://github.com/portabletext/editor/compare/editor-v1.18.2...editor-v1.18.3) (2024-12-20)

### Bug Fixes

- **link behavior:** improve URL matching ([a019665](https://github.com/portabletext/editor/commit/a019665e0c5545e8e01c35ad7e8ca7128c97a547))

## [1.18.2](https://github.com/portabletext/editor/compare/editor-v1.18.1...editor-v1.18.2) (2024-12-19)

### Bug Fixes

- **link behavior:** improve URL matching ([2aacbc8](https://github.com/portabletext/editor/commit/2aacbc8a132ffcad6317406efe0a7fdc9c9e50b7))

## [1.18.1](https://github.com/portabletext/editor/compare/editor-v1.18.0...editor-v1.18.1) (2024-12-19)

### Bug Fixes

- **emoji picker:** direct-hit : selection ([5a9d57c](https://github.com/portabletext/editor/commit/5a9d57c41aba24ca2a4330e0a21ca3618b34d194))

## [1.18.0](https://github.com/portabletext/editor/compare/editor-v1.17.1...editor-v1.18.0) (2024-12-19)

### Features

- add `editor.getSnapshot()` ([f74cbea](https://github.com/portabletext/editor/commit/f74cbeae8ce9664d75fc0228eb8e701d5bed825a))

### Bug Fixes

- **deps:** update sanity monorepo to ^3.68.1 ([97e42e1](https://github.com/portabletext/editor/commit/97e42e1fe8670a36d04b02e5b5a7d461d791bb5d))
- offer `value` alternative to `snapshot` ([1e91d07](https://github.com/portabletext/editor/commit/1e91d079c971fe0d395af005bc192ea226797e36))
- **types:** deprecate `PortableTextEditor` and `usePortableTextEditor(Selection)()` ([01a4009](https://github.com/portabletext/editor/commit/01a400954c063bd13a5017fe039733babadd0e3b))
- **types:** mark Behavior API `beta` and all other new APIs `public` ([5fc4a1e](https://github.com/portabletext/editor/commit/5fc4a1e02b3088360caa622a1db5cfc6b6dae05d))

## [1.17.1](https://github.com/portabletext/editor/compare/editor-v1.17.0...editor-v1.17.1) (2024-12-18)

### Bug Fixes

- **deps:** update dependency @sanity/diff-match-patch to ^3.1.2 ([29af4b0](https://github.com/portabletext/editor/commit/29af4b00c2d2631d38252125a2312e8c5e4c83d1))
- **deps:** update sanity monorepo to ^3.68.0 ([23fc94c](https://github.com/portabletext/editor/commit/23fc94cb098a42ac4def3c8dc5bbc46bde63e774))
- **emoji picker:** only hijack ArrowUp/ArrowDown if we have matches ([f0356de](https://github.com/portabletext/editor/commit/f0356deba787ba6d5eef7948fe51065244f5d7e0))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/patches bumped from 1.1.0 to 1.1.1

## [1.17.0](https://github.com/portabletext/editor/compare/editor-v1.16.4...editor-v1.17.0) (2024-12-18)

### Features

- **behavior:** add experimental emoji picker behavior ([bbe5ebf](https://github.com/portabletext/editor/commit/bbe5ebf56ea387c9b27f6b30b47d4b5c2832820f))

## [1.16.4](https://github.com/portabletext/editor/compare/editor-v1.16.3...editor-v1.16.4) (2024-12-17)

### Bug Fixes

- **event:** allow `annotation.add` and `annotation.remove` ([64d54e3](https://github.com/portabletext/editor/commit/64d54e36d7380bcb5137a41c08b344264df2604d))

## [1.16.3](https://github.com/portabletext/editor/compare/editor-v1.16.2...editor-v1.16.3) (2024-12-16)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([f6845e9](https://github.com/portabletext/editor/commit/f6845e9fbda5df7471ac72bc6a04e40df1941a78))

## [1.16.2](https://github.com/portabletext/editor/compare/editor-v1.16.1...editor-v1.16.2) (2024-12-16)

### Bug Fixes

- **perf:** stream the initial value into the editor ([135288b](https://github.com/portabletext/editor/commit/135288b582527683390e416f9f64e0c709deaa37))

## [1.16.1](https://github.com/portabletext/editor/compare/editor-v1.16.0...editor-v1.16.1) (2024-12-16)

### Bug Fixes

- **event:** replace `toggle readOnly` with `update readOnly` ([0e6efbc](https://github.com/portabletext/editor/commit/0e6efbc70e5e23d4b36a9d4b897809fc00ceb546))

## [1.16.0](https://github.com/portabletext/editor/compare/editor-v1.15.3...editor-v1.16.0) (2024-12-13)

### Features

- add `activeDecorators` to `EditorContext` ([e38e020](https://github.com/portabletext/editor/commit/e38e020ce108864ec3f4a270ec5301cfb9f708d6))
- **selectors:** add `getActiveStyle` and `isActiveStyle` ([37ba256](https://github.com/portabletext/editor/commit/37ba2567b7d299e7263cf4ce513e6184a28d7a14))
- **selectors:** add `getSelectedSpans` ([55b5e9e](https://github.com/portabletext/editor/commit/55b5e9e0beb3340d0e9495629dacf026b0357991))
- **selectors:** add `isActiveAnnotation` ([6f7a172](https://github.com/portabletext/editor/commit/6f7a1725bf086646ff984a8349d89e1004a1046c))
- **selectors:** add `isActiveListItem` ([efd64bf](https://github.com/portabletext/editor/commit/efd64bfe1de4c8f1d401f91381179563fbcbe21c))
- **selectors:** add `isSelection(Collapsed|Expanded)` ([8440022](https://github.com/portabletext/editor/commit/8440022a8743d367ee73ae47427a19d7530f44bf))
- **selectors:** add higher-order `isDecoratorActive` ([4ce4e55](https://github.com/portabletext/editor/commit/4ce4e554de3c107689430c1fde08839beec9841d))

### Bug Fixes

- abort value sync if value hasn't changed ([1590795](https://github.com/portabletext/editor/commit/15907955f391367869ff4d8dd1399ff1f050c97f))
- **deps:** update sanity monorepo to ^3.67.0 ([3526fa5](https://github.com/portabletext/editor/commit/3526fa507a3dce51bb206ca0de045d26730881f3))
- **deps:** update sanity monorepo to ^3.67.1 ([1852219](https://github.com/portabletext/editor/commit/18522190a7eb3194c02b428cb2e2997e539715d0))
- make editor read-only while setting up ([3ff4318](https://github.com/portabletext/editor/commit/3ff431853e7c3a385698f30b2bba7e3f160feb87))
- **perf:** don't emit selection while setting up ([6f92cf2](https://github.com/portabletext/editor/commit/6f92cf29851441059be3e0e346a59b9a35601558))
- **perf:** don't sync range decorations while setting up ([af70759](https://github.com/portabletext/editor/commit/af7075954b035956413317fecb56fbbb67bc214d))
- **selectors:** account for non-span decorators in `isActiveDecorator` ([9e287da](https://github.com/portabletext/editor/commit/9e287da46755fd7bb05069757aaef277f46d40fa))
- **selectors:** rename `isDecoratorActive`-&gt;`isActiveDecorator` ([184f7f6](https://github.com/portabletext/editor/commit/184f7f6ddd86f14cf2ee294a9914b44c99540a7b))
- **selectors:** rename `selectionIsCollapsed`-&gt;`isSelectionCollapsed` ([6d880d0](https://github.com/portabletext/editor/commit/6d880d03440a531f37ccfc9afb9dbdbb6b72c047))

## [1.15.3](https://github.com/portabletext/editor/compare/editor-v1.15.2...editor-v1.15.3) (2024-12-09)

### Bug Fixes

- **behavior:** make `EditorSnapshot.selection` nullable ([a69f570](https://github.com/portabletext/editor/commit/a69f57023ddef599eecca3c30843e5a7a02c3216))
- **behavior:** namespace all `select.*` actions ([7c04667](https://github.com/portabletext/editor/commit/7c046673ec59682df6b8ec39e84476ccbe026b0c))
- **types:** reexport `PortableTextMemberSchemaTypes` as `EditorSchema` ([2d70782](https://github.com/portabletext/editor/commit/2d707825ef41a7f02cee9c3aacaafbe165a62193))

## [1.15.2](https://github.com/portabletext/editor/compare/editor-v1.15.1...editor-v1.15.2) (2024-12-09)

### Bug Fixes

- **behavior:** add `context`/`event` back in `BehaviorActionIntendSet` callback ([af9e9e4](https://github.com/portabletext/editor/commit/af9e9e462d4c14506d27c00d70cc3618eb241dde))
- **behavior:** export behaviors and behavior types from subpath ([618cc16](https://github.com/portabletext/editor/commit/618cc16a338298f4b0826c7c2c02864104069df4))
- **deps:** update react compiler dependencies 🤖 ✨ ([#540](https://github.com/portabletext/editor/issues/540)) ([fe3438a](https://github.com/portabletext/editor/commit/fe3438ace20a1f81b6a9238dcde7fb2244c8753f))

## [1.15.1](https://github.com/portabletext/editor/compare/editor-v1.15.0...editor-v1.15.1) (2024-12-08)

### Bug Fixes

- **deps:** Update slate to v0.112.0 ([6caa85a](https://github.com/portabletext/editor/commit/6caa85aae2ae287e48fd32c20a92e0bd01893df4))

## [1.15.0](https://github.com/portabletext/editor/compare/editor-v1.14.2...editor-v1.15.0) (2024-12-06)

### Features

- support React 19 ([#526](https://github.com/portabletext/editor/issues/526)) ([cb87f1b](https://github.com/portabletext/editor/commit/cb87f1bae5f4e172f20f65c01cbbb7bdf41d7a8d))

## [1.14.2](https://github.com/portabletext/editor/compare/editor-v1.14.1...editor-v1.14.2) (2024-12-06)

### Bug Fixes

- **deps:** Update sanity monorepo to ^3.66.1 ([#510](https://github.com/portabletext/editor/issues/510)) ([6d1f0d0](https://github.com/portabletext/editor/commit/6d1f0d0e5401ab8f326388179958ad53fb624a2a))
- **performance regression:** bail out quicker on native behavior events ([437e87e](https://github.com/portabletext/editor/commit/437e87e7efff54f6fea6157462a0391a4317f53e))

## [1.14.1](https://github.com/portabletext/editor/compare/editor-v1.14.0...editor-v1.14.1) (2024-12-06)

### Bug Fixes

- **editor-events:** emit `blurred/focused` instead of `blur/focus` ([30a93d4](https://github.com/portabletext/editor/commit/30a93d4af81f58559aee55d99b07db0284629221))

## [1.14.0](https://github.com/portabletext/editor/compare/editor-v1.13.0...editor-v1.14.0) (2024-12-06)

### Features

- add experimental `useEditorSelector` ([04a290c](https://github.com/portabletext/editor/commit/04a290c7ad7b2d4b156a6f18fbe411fcde920023))
- **behavior:** add 'move block down/up' actions ([d53a844](https://github.com/portabletext/editor/commit/d53a84466259297a187e5bddc1c3bc623c4690de))
- **behavior:** add `blur` event and action ([e4720e5](https://github.com/portabletext/editor/commit/e4720e5b2ee468fba2347239b0db3d5af59c55c0))
- **behavior:** add `insert.inline object` event and action ([39407b8](https://github.com/portabletext/editor/commit/39407b8dee8a8070f0bace569256b7a4e8062819))
- **behavior:** add `list item.toggle` event and `list item.(add|remove|toggle)` actions ([2152950](https://github.com/portabletext/editor/commit/2152950dc11d0ad638c7e67531608841bbe25ec7))
- **behavior:** add `noop` action ([0139a7c](https://github.com/portabletext/editor/commit/0139a7cf7d494eff2d524f175132d82213ff5243))
- **behavior:** add `style.toggle` event and `style.(add|remove|toggle)` actions ([12825bd](https://github.com/portabletext/editor/commit/12825bd4c2ea70ff259847a858b1a8368f539b8a))
- **behavior:** allow code editor behaviors to move multiple blocks ([5da6b4f](https://github.com/portabletext/editor/commit/5da6b4fa324a7ecbc7b722af905da41ee8905172))
- **behavior:** allow imperative `decorator.(add|remove|toggle)` ([bb5fbfd](https://github.com/portabletext/editor/commit/bb5fbfd0e2199c8997aa436783e73c7e2d07e54c))
- **behavior:** allow imperative `insert block object` ([eaeb5ed](https://github.com/portabletext/editor/commit/eaeb5ed1a413a34ba5f5421d9bdc8c3579201ea9))
- **behavior:** allow imperative `insert.inline object` ([3ddf73d](https://github.com/portabletext/editor/commit/3ddf73d1347f4b11ed8933622d1fd3ace16054bd))
- **behavior:** allow imperative `list item.toggle` ([3927074](https://github.com/portabletext/editor/commit/39270745a968f7973e1133f83957525dbac8cf79))
- **behavior:** allow imperative `style.toggle` ([174b64d](https://github.com/portabletext/editor/commit/174b64d002aed98e427bb26f0cb9305fed3a329d))
- export experimental `getActiveListItem` selector ([2fd7261](https://github.com/portabletext/editor/commit/2fd72612eb5df50712efef5e9c428db3855cb09a))

### Bug Fixes

- **behavior:** '(un)set block' actions now only accept one path ([35ed503](https://github.com/portabletext/editor/commit/35ed5030e517a219547b813327d4621436026ff0))
- **behavior:** mark `editable` as `_internal` ([a8156fc](https://github.com/portabletext/editor/commit/a8156fccc58ec0c8004c5c6a4e7706ade51c4b6b))
- **behavior:** merge `EditorContext` and `EditorState` into `EditorSnapshot` ([27ee5ac](https://github.com/portabletext/editor/commit/27ee5ac0e3df43589ecf0eaf53a1dca4c4ddb1a0))
- **behavior:** move `schema` from `EditorState` to `EditorContext` ([cc3d61b](https://github.com/portabletext/editor/commit/cc3d61bc4de423ae8bc49e8ec45cd6caad39773d))
- **behavior:** namespace all `delete.*` events and actions ([915d373](https://github.com/portabletext/editor/commit/915d373bd24e9e5f66208f1015bdef09382d4948))
- **behavior:** namespace all `insert.*` events and actions ([982cc9e](https://github.com/portabletext/editor/commit/982cc9ec66a56e98fa8d9a0bf3cabbad0b7d9250))
- **behavior:** namespace all `move.*` actions ([46b1249](https://github.com/portabletext/editor/commit/46b124996eb4e3ab559d5cd4ddadb96a80e85604))
- **behavior:** remove `noop` event ([763fdff](https://github.com/portabletext/editor/commit/763fdffde290e2f86db7e7cdaf5072c6a3ae7ad2))
- **behavior:** rename `(set|unset) block` to `text block.(set|unset)` ([0ef0396](https://github.com/portabletext/editor/commit/0ef039669e5256a73e23da3386f9026ad61c6981))
- **behavior:** rename `BehaviorContext`-&gt;`EditorState` ([88fd672](https://github.com/portabletext/editor/commit/88fd672716da84a6707b53cfb5eaf26388a97a1e))
- **behavior:** rename `blockPath`-&gt;`at` in 'move block' action ([4bb435e](https://github.com/portabletext/editor/commit/4bb435ee68687715e8180fe24674dad14143857b))
- **behavior:** rename `config`-&gt;`initialConfig` ([48718be](https://github.com/portabletext/editor/commit/48718be23346d084bc574db1ffd5bf88938634a3))
- **behavior:** rename `useEditorContext`-&gt;`useEditor` ([927e165](https://github.com/portabletext/editor/commit/927e1650b97506f3a59aa869a757f901b04df0bd))
- **behavior:** route legacy focus method through behaviors ([3d091c7](https://github.com/portabletext/editor/commit/3d091c791d6516b1e7f65bfbe404059711a5dc37))
- **behavior:** simplify `BehaviorActionIntendSet` callback ([a6f9a48](https://github.com/portabletext/editor/commit/a6f9a48f2c402024deac4fbec26855aefe858789))
- **deps:** update sanity monorepo to ^3.66.0 ([#505](https://github.com/portabletext/editor/issues/505)) ([58fa31e](https://github.com/portabletext/editor/commit/58fa31e623b4f8c2a3f25a0a8827a11dbfbb82c9))
- guard against nullable target block when producing move node patch ([eb7049f](https://github.com/portabletext/editor/commit/eb7049f80cd05de8f62077decf8726c6397bfcf3))
- **selectors:** export all experimental selectors ([cf042a7](https://github.com/portabletext/editor/commit/cf042a7e611db753a04f2d5e06c07e09aa4fbcef))
- switch to `"type": "module"` ([a8c7c78](https://github.com/portabletext/editor/commit/a8c7c789e750dfa4699d06b8b2311e42786d5210))

## [1.13.0](https://github.com/portabletext/editor/compare/editor-v1.12.3...editor-v1.13.0) (2024-12-03)

### Features

- **behavior:** add 'copy' event ([54db5e9](https://github.com/portabletext/editor/commit/54db5e978f36371e3e64453c97382a9c653208cd))
- **behavior:** add 'key.down' and 'key.up' events ([99d7335](https://github.com/portabletext/editor/commit/99d733520d48e34098ac7702720d7a3c96149616))
- **behavior:** add 'move block' action ([69a259e](https://github.com/portabletext/editor/commit/69a259e5f144df97833bfa2d222a36afb2deea46))
- **behavior:** add 'select previous block' and 'select next block' actions ([9b5fecb](https://github.com/portabletext/editor/commit/9b5fecb34deeab0805f2d8d0c2712ba205706e92))
- **behavior:** ship experimental code editor behaviors ([b97b218](https://github.com/portabletext/editor/commit/b97b218b9a696c71d1e1a517c5dd6e6d72a5d071))

### Bug Fixes

- **behavior:** allow guards to return falsy ([21cb638](https://github.com/portabletext/editor/commit/21cb638bf3baad74f6937bb79c73505c7e94958f))
- **behavior:** fix `selectionIsCollapsed` utility function ([dd67720](https://github.com/portabletext/editor/commit/dd67720c7418eb9120ad5d7e0f008766f55a9f59))
- **behavior:** rename `clipboardData`-&gt;`data` ([6e139c8](https://github.com/portabletext/editor/commit/6e139c80986585c9d93f61053eb0781e8d532f70))
- **behavior:** use React event as 'native' event ([35a9fcf](https://github.com/portabletext/editor/commit/35a9fcfc9822443da450fae802b5905d06ba6ede))
- make sure you can hit Enter on an expanded selection ([d2ebbbe](https://github.com/portabletext/editor/commit/d2ebbbe90e4f977970476c149bf0b74427c910ae))
- remove decorators from new block when splitting empty decorated block ([109b7c4](https://github.com/portabletext/editor/commit/109b7c41465813bb9b8b9e0780e6f695b00bc678))

## [1.12.3](https://github.com/portabletext/editor/compare/editor-v1.12.2...editor-v1.12.3) (2024-11-29)

### Bug Fixes

- **deps:** inline and simplify `isHotkey` dependency ([2040452](https://github.com/portabletext/editor/commit/2040452f1bd311748349a523a5cd30dd487299d6))

## [1.12.2](https://github.com/portabletext/editor/compare/editor-v1.12.1...editor-v1.12.2) (2024-11-28)

### Bug Fixes

- **markdown behavior:** fix ordered list matcher regex ([4ca9114](https://github.com/portabletext/editor/commit/4ca911413a63e013f4af9dee99886cc634170f0a))
- **markdown behavior:** make list toggling disregard spans ([3b996bd](https://github.com/portabletext/editor/commit/3b996bdab1414492bb02065ba1f9d708d178e725))

## [1.12.1](https://github.com/portabletext/editor/compare/editor-v1.12.0...editor-v1.12.1) (2024-11-28)

### Bug Fixes

- **behavior:** allow inserting blocks 'before' ([f66b3b6](https://github.com/portabletext/editor/commit/f66b3b6ea5e28660fd648b8a6159514b6f62f8de))
- **deps:** Update sanity monorepo to ^3.65.0 ([6062310](https://github.com/portabletext/editor/commit/60623109400a114a89a7d6f3f60fd1b58c1cf783))
- **deps:** Update sanity monorepo to ^3.65.1 ([ef4c370](https://github.com/portabletext/editor/commit/ef4c3700b53ae23d3958d9d1d407d826dd0f94c6))
- **markdown behavior:** allow inserting hr with trailing content ([c0eb8e0](https://github.com/portabletext/editor/commit/c0eb8e0bb4672cc17ef57c9e06f5bed0ba6a4112))

## [1.12.0](https://github.com/portabletext/editor/compare/editor-v1.11.3...editor-v1.12.0) (2024-11-26)

### Features

- **behavior:** add 'delete block' action ([bb111ea](https://github.com/portabletext/editor/commit/bb111ea65f22a4ccf671a0c6dce8c020f46ca87e))
- **behavior:** improve 'insert text block' action ([81c90e2](https://github.com/portabletext/editor/commit/81c90e207cf5d71a221e6146b1722ef523d4d776))
- **markdown behavior:** support pasting horisontal rules ([27fecc9](https://github.com/portabletext/editor/commit/27fecc960bd2d9b9b339cef3601f3409908500da))

### Bug Fixes

- **behavior:** add 'delete text' and remove 'delete' action ([29a2c95](https://github.com/portabletext/editor/commit/29a2c95c27fca2ad95cfd9bfb86c63c956384109))
- **markdown behavior:** ignore spans in auto blockquote/heading/llist behaviors ([a1cd1ee](https://github.com/portabletext/editor/commit/a1cd1eeac45939575bbb019febe115d401b1815a))

### Dependencies

- The following workspace dependencies were updated
  - devDependencies
    - racejar bumped to 1.0.0

## [1.11.3](https://github.com/portabletext/editor/compare/editor-v1.11.2...editor-v1.11.3) (2024-11-25)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#456](https://github.com/portabletext/editor/issues/456)) ([bb70432](https://github.com/portabletext/editor/commit/bb70432c97c3cc3bb5ba2b85e2629df5112ca531))

## [1.11.2](https://github.com/portabletext/editor/compare/editor-v1.11.1...editor-v1.11.2) (2024-11-22)

### Bug Fixes

- **deps:** Update sanity monorepo to ^3.64.3 ([ad0da8f](https://github.com/portabletext/editor/commit/ad0da8fad181adc9ff74b13abdb187297e76cf93))
- make sure a subsequent empty action set can't trigger a default action ([50f34b4](https://github.com/portabletext/editor/commit/50f34b47d40db908a57ffe7c6823b767fa2084c6))

## [1.11.1](https://github.com/portabletext/editor/compare/editor-v1.11.0...editor-v1.11.1) (2024-11-21)

### Bug Fixes

- **regression:** don't block operations when readOnly ([c35f646](https://github.com/portabletext/editor/commit/c35f646c13015c58136d7c6394acbb488d308f29))

## [1.11.0](https://github.com/portabletext/editor/compare/editor-v1.10.2...editor-v1.11.0) (2024-11-21)

### Features

- add `EditorProvider` and `EditorEventListener` ([55edcde](https://github.com/portabletext/editor/commit/55edcde2262e2b798b79cff33b594855f1ff8808))

### Bug Fixes

- **deps:** Update sanity monorepo to ^3.64.2 ([7b6d138](https://github.com/portabletext/editor/commit/7b6d1389165919745c9213a5d63f92e46ca59021))
- **useEditor:** allow configure of initial readOnly and remove Editor.readOnly ([edcee2c](https://github.com/portabletext/editor/commit/edcee2cfcbc7b3b31f824292dfc6ad6f1aca3cf5))
- **useEditor:** improve types and memoization ([41ef38a](https://github.com/portabletext/editor/commit/41ef38a9ea6132cf701d03bf193ed9a457ce609f))

## [1.10.2](https://github.com/portabletext/editor/compare/editor-v1.10.1...editor-v1.10.2) (2024-11-18)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#430](https://github.com/portabletext/editor/issues/430)) ([ea98c12](https://github.com/portabletext/editor/commit/ea98c12400a8a3a172dd20c93d4f828f0266461a))
- remove online/offline listener ([3395d62](https://github.com/portabletext/editor/commit/3395d62fc3e2a9a5bf6c79e49e522784a8ec7c94))

## [1.10.1](https://github.com/portabletext/editor/compare/editor-v1.10.0...editor-v1.10.1) (2024-11-18)

### Bug Fixes

- **experimental `useEditor`:** move value update handling to `editor` ([c064849](https://github.com/portabletext/editor/commit/c06484977a4e0055d5e25005eeebfe88f9214341))
- **experimental `useEditor`:** remove `editorRef` prop ([2b9c07c](https://github.com/portabletext/editor/commit/2b9c07c74c08c868d13540de3d37fc28a94649cf))
- guard against possibly undefined `window` ([34836ca](https://github.com/portabletext/editor/commit/34836caf038f66b413f4f8ec6e8c33084817224c))

## [1.10.0](https://github.com/portabletext/editor/compare/editor-v1.9.0...editor-v1.10.0) (2024-11-15)

### Features

- **markdown behavior:** support \* and \_ for horizontal rules ([1e13952](https://github.com/portabletext/editor/commit/1e139523cdeea7935cb3041d511d7532a2bb8de8))

### Bug Fixes

- **link behavior:** rename mapLinkAnnotation-&gt;linkAnnotation ([602ea1f](https://github.com/portabletext/editor/commit/602ea1f2065eae3ed4915e01d82c4561226b012a))
- **markdown behavior:** rename and clean up schema mappings ([23b1450](https://github.com/portabletext/editor/commit/23b1450024eea58a6bfeed96a9902548cc96cf4e))

## [1.9.0](https://github.com/portabletext/editor/compare/editor-v1.8.0...editor-v1.9.0) (2024-11-15)

### Features

- **behavior:** export small link behaviors plugin ([5ca657e](https://github.com/portabletext/editor/commit/5ca657eafc70ba7dd34ad57fd3ccd342c310f4ea))
- **behavior:** support 'insert span' action ([f5a8531](https://github.com/portabletext/editor/commit/f5a85311ab40d11a6470d6705aa7060d39b79c6c))
- **behavior:** support 'paste' action and event ([8844ae4](https://github.com/portabletext/editor/commit/8844ae456aecbc3e748f210208483b629e96a512))

### Bug Fixes

- **deps:** Update sanity monorepo to ^3.64.1 ([0e9ec3d](https://github.com/portabletext/editor/commit/0e9ec3da435bcc4f6cb612c585d70680d9e054c4))
- fix isMarkActive false positive when only selecting objects ([05cccad](https://github.com/portabletext/editor/commit/05cccada65eb8fab3b73a023eba700e86150b0e0))
- fix issue with expanded selection potentially removing selection ([fe01442](https://github.com/portabletext/editor/commit/fe01442b16c001330dd9ba4dd78d6bccf322dbeb))
- only prevent default paste event when necessary ([49303e2](https://github.com/portabletext/editor/commit/49303e22ef802d5edc52dac7b098a371fa42d58b))

## [1.8.0](https://github.com/portabletext/editor/compare/editor-v1.7.1...editor-v1.8.0) (2024-11-13)

### Features

- **behavior:** support 'insert block object' action ([d45b230](https://github.com/portabletext/editor/commit/d45b2305b4f40870e1cc490688c726cdaf42854c))
- **markdown behavior:** add automatic break behavior ([36821d7](https://github.com/portabletext/editor/commit/36821d7cb9f276401a68ef8389015918e0d918cb))

### Bug Fixes

- **markdown behavior:** make all schema mapping optional ([388ae38](https://github.com/portabletext/editor/commit/388ae3852df39c78a05a7641969eebd3f6b24d03))
- remove unneeded export ([69985b4](https://github.com/portabletext/editor/commit/69985b4289d5179b4afc6ae32fe012f6f5927ff9))

## [1.7.1](https://github.com/portabletext/editor/compare/editor-v1.7.0...editor-v1.7.1) (2024-11-13)

### Bug Fixes

- **deps:** update dependency @xstate/react to v5 ([65cebaa](https://github.com/portabletext/editor/commit/65cebaaf8541978dfdcaae85b7fae7a9ac5629a2))
- **deps:** update dependency xstate to v5.19.0 ([b90e0c4](https://github.com/portabletext/editor/commit/b90e0c4c7ac9a14db0abad52151c0daff8e52a37))
- **deps:** Update sanity monorepo to ^3.64.0 ([ba0fc26](https://github.com/portabletext/editor/commit/ba0fc26736d69d7aef6a92b0a60fa9b74f462b02))
- move Slate editor teardown logic to createSlateEditor ([e353c64](https://github.com/portabletext/editor/commit/e353c649159df5b3c9d0db96bdff5843703ba2cf))

## [1.7.0](https://github.com/portabletext/editor/compare/editor-v1.6.1...editor-v1.7.0) (2024-11-12)

### Features

- **behavior:** add annotation.(add|remove|toggle) events and actions ([9b6a334](https://github.com/portabletext/editor/commit/9b6a334bbf0dc80a77f17f5948e701e862c0004f))
- **behavior:** support for imperative annotation.(add|remove|toggle) and focus ([1b7b374](https://github.com/portabletext/editor/commit/1b7b374a00b93b74d3a2aef7b6d69589b0c751dc))

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([6551392](https://github.com/portabletext/editor/commit/65513924603ee2b10a8d4c9a02fac73acd4fd250))
- **internals:** create Slate editor outside of React ([1c11745](https://github.com/portabletext/editor/commit/1c11745d3d7d0661599df99c1f1243c53d89557e))
- remove @sanity/util dependency ([c11c44c](https://github.com/portabletext/editor/commit/c11c44c46b3965510c290c0ca656efc7baf9068c))

## [1.6.1](https://github.com/portabletext/editor/compare/editor-v1.6.0...editor-v1.6.1) (2024-11-07)

### Bug Fixes

- **react-compiler:** handle mutation violation ([#338](https://github.com/portabletext/editor/issues/338)) ([1e6ea1c](https://github.com/portabletext/editor/commit/1e6ea1cb27acfb4585d69739a83855cf6f5a04bc))

## [1.6.0](https://github.com/portabletext/editor/compare/editor-v1.5.6...editor-v1.6.0) (2024-11-07)

### Features

- **behavior:** add decorator.(add|remove|toggle) events and actions ([42fc03b](https://github.com/portabletext/editor/commit/42fc03b19ec7cd95ca8e4ef9fae79c1723cad7f1))

### Bug Fixes

- **markdown behavior:** explicitly set default style when toggling list ([c8575d2](https://github.com/portabletext/editor/commit/c8575d2c0394a6aaa118190fa65057cc2f228e86))

## [1.5.6](https://github.com/portabletext/editor/compare/editor-v1.5.5...editor-v1.5.6) (2024-11-07)

### Bug Fixes

- **deps:** update react compiler dependencies 🤖 ✨ ([#383](https://github.com/portabletext/editor/issues/383)) ([be449e1](https://github.com/portabletext/editor/commit/be449e1f393c7d88fe095b9d65ee96a31e6d9fb5))

## [1.5.5](https://github.com/portabletext/editor/compare/editor-v1.5.4...editor-v1.5.5) (2024-11-06)

### Bug Fixes

- **deps:** Update sanity monorepo to ^3.63.0 ([#375](https://github.com/portabletext/editor/issues/375)) ([c9f9289](https://github.com/portabletext/editor/commit/c9f9289cebd71ffc14e00646bf839070729dd5c1))
- **markdown behavior:** allow automatic headings in non-empty block ([8f3c0cb](https://github.com/portabletext/editor/commit/8f3c0cb7819089d8586eaa6d2b23ee012f85e02a))
- **markdown behavior:** clear style on backspace in non-empty block ([8bd2011](https://github.com/portabletext/editor/commit/8bd2011c9715d2ffb669bad598c357d88107745c))
- **markdown behavior:** fix automatic blockquote edge cases ([4da37fa](https://github.com/portabletext/editor/commit/4da37fa4702a82cffa97318c34261b7a8ca66bfb))
- **markdown behavior:** fix automatic list edge cases ([d3a55a2](https://github.com/portabletext/editor/commit/d3a55a2c57e09f745ce858d43d90dc2eca8b4165))
- **markdown behavior:** prevent automatic heading if caret is not at the end of heading ([cb4f3b7](https://github.com/portabletext/editor/commit/cb4f3b7a27793c7579a64fcb664da57e10635d1f))
- skip undo history logic hwne changing remotely or undoing/redoing ([6c54599](https://github.com/portabletext/editor/commit/6c545994d4491b6c494d8fc10df31f64c5b7f052))

## [1.5.4](https://github.com/portabletext/editor/compare/editor-v1.5.3...editor-v1.5.4) (2024-11-04)

### Bug Fixes

- **deps:** update dependency react-compiler-runtime to v19.0.0-beta-9ee70a1-20241017 ([bbe5ebd](https://github.com/portabletext/editor/commit/bbe5ebda017092d25a414420485283eff5b20999))
- merge spans with same but different-ordered marks ([cf72032](https://github.com/portabletext/editor/commit/cf7203215cb530b0aa963f950c60f71ceca6acd9))

## [1.5.3](https://github.com/portabletext/editor/compare/editor-v1.5.2...editor-v1.5.3) (2024-11-04)

### Bug Fixes

- fix edge case related to writing next to annotated decorator ([0747807](https://github.com/portabletext/editor/commit/0747807ff654d2abf056503ea311398ad75047da))
- fix HMR issue related to schema compilation ([6806ab6](https://github.com/portabletext/editor/commit/6806ab6475415fb9badbde4c84c88afcb6753efa))

## [1.5.2](https://github.com/portabletext/editor/compare/editor-v1.5.1...editor-v1.5.2) (2024-11-04)

### Bug Fixes

- allow core behaviors to be overwritten ([08b5924](https://github.com/portabletext/editor/commit/08b592495a4bbb3170d829de46c6aa3fc456e06a))
- **markdown behavior:** clear list props before applying heading style ([74d5b03](https://github.com/portabletext/editor/commit/74d5b0343221b0dec9057b26019e1c06749765f3))

## [1.5.1](https://github.com/portabletext/editor/compare/editor-v1.5.0...editor-v1.5.1) (2024-11-03)

### Bug Fixes

- **types:** re-export PortableTextChild ([63756d1](https://github.com/portabletext/editor/commit/63756d10eea97f63a9510c43150886157ef79fff))

## [1.5.0](https://github.com/portabletext/editor/compare/editor-v1.4.1...editor-v1.5.0) (2024-11-03)

### Features

- allow passing a simple schema definition to useEditor ([b25316d](https://github.com/portabletext/editor/commit/b25316dbef244f590b9156950c1f7af8b00a9137))

### Bug Fixes

- **types:** re-export PortableTextBlock ([494d9db](https://github.com/portabletext/editor/commit/494d9db4d00430bd490bf8a7d26ea0e7fc261070))

## [1.4.1](https://github.com/portabletext/editor/compare/editor-v1.4.0...editor-v1.4.1) (2024-11-03)

### Bug Fixes

- **deps:** update dependency slate-react to v0.111.0 ([995bbe5](https://github.com/portabletext/editor/commit/995bbe5e43f62061c4ebe8a71403c26c2a3acbea))
- move `@xstate/react` from dev to production dependency ([861e6b6](https://github.com/portabletext/editor/commit/861e6b6dd2da66243d6ffa818b0159ed4251b02a))

## [1.4.0](https://github.com/portabletext/editor/compare/editor-v1.3.1...editor-v1.4.0) (2024-11-01)

### Features

- add new `PortableTextEditor.editor` prop with access to Behavior API ([39f5484](https://github.com/portabletext/editor/commit/39f5484ffbe9fe5020e3ba5c2e4ea087d6c52163))
- add optional markdown behaviors ([7994b43](https://github.com/portabletext/editor/commit/7994b43465725a0aaaaeb5c963bf1d76d430c6e4))

## [1.3.1](https://github.com/portabletext/editor/compare/editor-v1.3.0...editor-v1.3.1) (2024-11-01)

### Bug Fixes

- **performance:** allow `Synchronizer` to be compiled ([#327](https://github.com/portabletext/editor/issues/327)) ([1a086f0](https://github.com/portabletext/editor/commit/1a086f0993c9f7a37061274f756d8ef56c42da89))
- route remote patches through editor machine ([b586f24](https://github.com/portabletext/editor/commit/b586f249dc79d0bab09e3b91261877645ff8c8ec))

## [1.3.0](https://github.com/portabletext/editor/compare/editor-v1.2.1...editor-v1.3.0) (2024-11-01)

### Features

- use react-compiler to optimise render ([#319](https://github.com/portabletext/editor/issues/319)) ([35b6c27](https://github.com/portabletext/editor/commit/35b6c27ea1a12ae2bd725f2d15a79fcc15c930ec))

## [1.2.1](https://github.com/portabletext/editor/compare/editor-v1.2.0...editor-v1.2.1) (2024-11-01)

### Bug Fixes

- fix edge cases related to toggling decorators next to other marks ([75776f8](https://github.com/portabletext/editor/commit/75776f8634e5f99c3a54d3c46a720ab570ca30e0))

## [1.2.0](https://github.com/portabletext/editor/compare/editor-v1.1.12...editor-v1.2.0) (2024-10-31)

### Features

- **editor:** better built-in list keyboard shortcuts ([0f77347](https://github.com/portabletext/editor/commit/0f773475d808f7d32111ddd1f739c57bca3ea886))

## [1.1.12](https://github.com/portabletext/editor/compare/editor-v1.1.11...editor-v1.1.12) (2024-10-31)

### Bug Fixes

- **editor:** handle edge case with deleting empty text blocks next to block objects ([3e7e815](https://github.com/portabletext/editor/commit/3e7e81516b1b5e0a45b7dc84a0f38df2303a34df))
- handle `exhaustive-deps` violations ([#322](https://github.com/portabletext/editor/issues/322)) ([cb29da2](https://github.com/portabletext/editor/commit/cb29da2b6a00d7fb47c519316a274f4bb179bf72))

## [1.1.11](https://github.com/portabletext/editor/compare/editor-v1.1.10...editor-v1.1.11) (2024-10-30)

### Bug Fixes

- **deps:** Update sanity monorepo to ^3.62.3 ([122f5b1](https://github.com/portabletext/editor/commit/122f5b1c3b85c597fe0dbc5bf63afeabec342f23))
- **editor:** refactor internal Behavior API ([5de869b](https://github.com/portabletext/editor/commit/5de869b84e281de6e975600964e484ba26cc3293))

## [1.1.10](https://github.com/portabletext/editor/compare/editor-v1.1.9...editor-v1.1.10) (2024-10-29)

### Bug Fixes

- **editor:** preserve list properties when splitting at the end (regression) ([a7e8578](https://github.com/portabletext/editor/commit/a7e85783686ab75279d8187d76e7e69bf58b285b))
- **editor:** preserve list properties when splitting at the start ([e47d150](https://github.com/portabletext/editor/commit/e47d1500960eea1ec0036f184eedfe024c861ef0))

## [1.1.9](https://github.com/portabletext/editor/compare/editor-v1.1.8...editor-v1.1.9) (2024-10-28)

### Bug Fixes

- **editor:** fix Firefox inconsistency with inserting text before decorator ([61f4caf](https://github.com/portabletext/editor/commit/61f4cafd7e1a2aad36a116cfbad39834a13bba37))

## [1.1.8](https://github.com/portabletext/editor/compare/editor-v1.1.7...editor-v1.1.8) (2024-10-28)

### Bug Fixes

- **editor:** fix inconsistency with break insertion in styled block ([af6aebb](https://github.com/portabletext/editor/commit/af6aebb1c114a62d7740e9c6c73b1ea118e03838))

## [1.1.7](https://github.com/portabletext/editor/compare/editor-v1.1.6...editor-v1.1.7) (2024-10-24)

### Bug Fixes

- **deps:** update dependency slate-react to v0.110.3 ([71e565a](https://github.com/portabletext/editor/commit/71e565a0844476f11c621024acdcee71567b99c6))
- **deps:** Update sanity monorepo to ^3.62.2 ([2d0cedc](https://github.com/portabletext/editor/commit/2d0cedc7bf9245c536a22b8620178f351bf844f2))

## [1.1.6](https://github.com/portabletext/editor/compare/editor-v1.1.5...editor-v1.1.6) (2024-10-24)

### Bug Fixes

- **deps:** Update sanity monorepo to ^3.62.0 ([1124a41](https://github.com/portabletext/editor/commit/1124a41bcf768ca2b118792a5b8e20d0052d595a))
- **deps:** Update sanity monorepo to ^3.62.1 ([2d019b3](https://github.com/portabletext/editor/commit/2d019b3ca19bef4d0ae9a0dd34f929fdd489f6d1))
- **editor:** fix inconsistency with text insertion in decorated annotation ([a85fff2](https://github.com/portabletext/editor/commit/a85fff21b16c90a349498b9c3b15a5d2a56ab000))
- **editor:** preserve decorators when removing all-decorated text ([46f299a](https://github.com/portabletext/editor/commit/46f299a164f4a869c9ffe4e6d4b8d6ff18302839))
- **editor:** use OS-aware undo/redo shortcuts ([8dac26d](https://github.com/portabletext/editor/commit/8dac26dd2de4822e9b833bd18e23e2feb87d7134))

## [1.1.5](https://github.com/portabletext/editor/compare/editor-v1.1.4...editor-v1.1.5) (2024-10-21)

### Bug Fixes

- **deps:** Update sanity monorepo to ^3.60.0 ([81f3e3f](https://github.com/portabletext/editor/commit/81f3e3f7a495286c750603f02c2cfb4d40463483))
- **deps:** Update sanity monorepo to ^3.61.0 ([556f18c](https://github.com/portabletext/editor/commit/556f18c95c1b260c98111a2b020949d455e47704))
- **deps:** Update slate to v0.110.2 ([ccb3ee1](https://github.com/portabletext/editor/commit/ccb3ee130fad51d74a8ee253a43200e70eab6924))
- **editor:** fix PortableTextEditable type ([bb74c5c](https://github.com/portabletext/editor/commit/bb74c5c372c1811f94d2d62cb39e80cd911660bf))
- **editor:** programmatically select ArrowDown-inserted text block ([a136ae0](https://github.com/portabletext/editor/commit/a136ae097f8bef4927b5827183b25f5c68e1dcb5))

## [1.1.4](https://github.com/portabletext/editor/compare/editor-v1.1.3...editor-v1.1.4) (2024-10-04)

### Bug Fixes

- **editor:** treat annotations as proper boundaries ([2553d72](https://github.com/portabletext/editor/commit/2553d72bbdee1e5017a1baedccc568bf392456af))

## [1.1.3](https://github.com/portabletext/editor/compare/editor-v1.1.2...editor-v1.1.3) (2024-10-03)

### Bug Fixes

- **editor:** fix inconsistency with text insertion after inline object, before annotation ([ad47833](https://github.com/portabletext/editor/commit/ad4783365655d911b8050d9a6763e87b68c8a960))
- **editor:** fix inconsistency with text insertion before annotation ([333e559](https://github.com/portabletext/editor/commit/333e5596acaf6acdcd4ab4dbbdb128279ccad945))

## [1.1.2](https://github.com/portabletext/editor/compare/editor-v1.1.1...editor-v1.1.2) (2024-10-01)

### Bug Fixes

- **deps:** update dependency @sanity/ui to ^2.8.9 ([59a66f8](https://github.com/portabletext/editor/commit/59a66f84a1c5a0581faa6629a531affbbb5053fc))
- **deps:** update dependency rxjs to ^7.8.1 ([479d764](https://github.com/portabletext/editor/commit/479d7648e8b8aa356d47daa4e3948832b9e39456))
- **deps:** update dependency slate-react to v0.110.1 ([0abe247](https://github.com/portabletext/editor/commit/0abe2475ea9f15f232dceea5c9e336358d16da68))
- **deps:** update dependency styled-components to ^6.1.13 ([8f5322e](https://github.com/portabletext/editor/commit/8f5322e38dccc9bc4d1bc86becdb5278ca1617f5))
- **editor:** add missing return after normalization ([262f5fb](https://github.com/portabletext/editor/commit/262f5fb849c9051db3997f6f925d67bb6760de04))
- **editor:** avoid emitting loading state for sync task ([1ad52a3](https://github.com/portabletext/editor/commit/1ad52a3e5803c5f27dbd132544b0ed556ea3e787))
- **editor:** defer patch/mutation changes until the editor is dirty ([c40f5df](https://github.com/portabletext/editor/commit/c40f5dff98a3013e95735363bdd32374afb89ff3))
- **editor:** remove initial loading state ([e1fc90d](https://github.com/portabletext/editor/commit/e1fc90dd4bd6b05b8fcd33b32b10e5d81cf46f18))
- **editor:** remove redundant validation ([d2cac6c](https://github.com/portabletext/editor/commit/d2cac6cf509bbf06ff9fa9043a2293e6c77213ae))

## [1.1.1](https://github.com/portabletext/editor/compare/editor-v1.1.0...editor-v1.1.1) (2024-09-16)

### Bug Fixes

- **editor:** only reset range decoration state if necessary ([9212008](https://github.com/portabletext/editor/commit/9212008f769c1d7453aae839a1e6a18f22e58613))

## [1.1.0](https://github.com/portabletext/editor/compare/editor-v1.0.19...editor-v1.1.0) (2024-09-12)

### Features

- **editor:** support annotations across blocks, annotations and decorators ([50266f5](https://github.com/portabletext/editor/commit/50266f54d3e60bc5187816fbff56043399a69cf5))

### Bug Fixes

- **editor:** a collapsed selection can now toggle off an entire annotation ([dbc1cee](https://github.com/portabletext/editor/commit/dbc1ceec4ff82d8e0719649cb70d74b0f9b5dae8))
- **editor:** allow empty block to be decorated ([d944641](https://github.com/portabletext/editor/commit/d944641f955e519657e959569142ad0bdf82830f))
- **editor:** allow trailing empty line in a cross-selected to be decorated ([5f8866d](https://github.com/portabletext/editor/commit/5f8866d0e602dd59af4f5d32ffa5fa4721f6e374))
- **editor:** assign new keys to annotations split across blocks ([5976628](https://github.com/portabletext/editor/commit/5976628fc88282a0676590fedafcf0326004b789))
- **editor:** avoid extra newline when splitting block at the edge of decorator ([0fd05f0](https://github.com/portabletext/editor/commit/0fd05f0331fc1cfaba69aee5a3c37b8c17a99a8e))
- **editor:** dedupe markDefs based on their \_key ([c81525b](https://github.com/portabletext/editor/commit/c81525bbe3d1b17c4f770d21a2aa75b1447fed6f))
- **editor:** make sure text blocks always have markDefs ([0ec7e70](https://github.com/portabletext/editor/commit/0ec7e707265f8614328e9574f838061df138f7f3))
- **editor:** preserve decorator when splitting block at the beginning ([fa76d4b](https://github.com/portabletext/editor/commit/fa76d4ba98ca480f9a4d346271f0363c7dbfa41b))
- **editor:** pressing backspace before a block object now deletes it ([4c6474c](https://github.com/portabletext/editor/commit/4c6474c0ae2aef798da2e1c90b1eef5fc179526d))

## [1.0.19](https://github.com/portabletext/editor/compare/editor-v1.0.18...editor-v1.0.19) (2024-08-29)

### Bug Fixes

- **editor:** avoid adding annotation if focus span is empty ([64df227](https://github.com/portabletext/editor/commit/64df227d4e375e8aea127e6fb3925f3390d259c3))

## [1.0.18](https://github.com/portabletext/editor/compare/editor-v1.0.17...editor-v1.0.18) (2024-08-26)

### Bug Fixes

- **editor:** bail out of ambiguous merge (set/unset) patch creation ([db9b470](https://github.com/portabletext/editor/commit/db9b47004bbc5834c603bd115be11dc90d0743a0))
- **editor:** bail out of ambiguous unset patch creation ([d0cdb39](https://github.com/portabletext/editor/commit/d0cdb3932a6b787caa57d50122e174591793e56b))

## [1.0.17](https://github.com/portabletext/editor/compare/editor-v1.0.16...editor-v1.0.17) (2024-08-23)

### Bug Fixes

- **editor:** remove extra immediately-deleted span after adding annotation ([4fe02c5](https://github.com/portabletext/editor/commit/4fe02c54761fd608458103594432520e561a7915))

## [1.0.16](https://github.com/portabletext/editor/compare/editor-v1.0.15...editor-v1.0.16) (2024-08-21)

### Bug Fixes

- **editor:** allow removing decorators across empty blocks ([0b375eb](https://github.com/portabletext/editor/commit/0b375eba94e0aa6f35f98f34f08dde710f7bb8f5))

## [1.0.15](https://github.com/portabletext/editor/compare/editor-v1.0.14...editor-v1.0.15) (2024-08-19)

### Bug Fixes

- **editor:** fix merge spans normalisation logic ([763de2a](https://github.com/portabletext/editor/commit/763de2a55843ddfcd57089ce306685c49c2ded58))

## [1.0.14](https://github.com/portabletext/editor/compare/editor-v1.0.13...editor-v1.0.14) (2024-08-16)

### Bug Fixes

- **editor:** guard against apply side effects when processing remote changes ([aa4fbed](https://github.com/portabletext/editor/commit/aa4fbedd729c39eac5cee6bc52f2aa391011fbb1))
- **editor:** guard against apply side effects when undoing/redoing ([4970289](https://github.com/portabletext/editor/commit/497028901e99fb558bb033e7d587f932530e52a9))
- **editor:** guard against erroneous undo/redo ([53c3c61](https://github.com/portabletext/editor/commit/53c3c61f6233ef67e0b7dd417b2e81292898263c))
- **editor:** make sure annotations are removed when writing on top of them ([88c42fb](https://github.com/portabletext/editor/commit/88c42fb783d1d4ab03cbcb6fa88079781b3b9404))

## [1.0.13](https://github.com/portabletext/editor/compare/editor-v1.0.12...editor-v1.0.13) (2024-08-14)

### Bug Fixes

- **editor:** avoid extra text insertion and adverse cascading effects ([a35715f](https://github.com/portabletext/editor/commit/a35715f9abee099d92e4585cd4cb27523e2295bc))

## [1.0.12](https://github.com/portabletext/editor/compare/editor-v1.0.11...editor-v1.0.12) (2024-08-09)

### Bug Fixes

- **deps:** update slate and slate-react ([c9a4375](https://github.com/portabletext/editor/commit/c9a43751660c654e85abafe78291e7184f86c470))
- **editor:** allow undoing part-deletion of annotated text ([42c2cdf](https://github.com/portabletext/editor/commit/42c2cdf1050e74840a7d94c9f5b1c271143c859b))

## [1.0.11](https://github.com/portabletext/editor/compare/editor-v1.0.10...editor-v1.0.11) (2024-08-05)

### Bug Fixes

- **editor:** allow inserting block without a selection ([42d001c](https://github.com/portabletext/editor/commit/42d001c1d8a9283b6475fe8599b581218e8b764f))
- **editor:** insertBlock now properly replaces empty text blocks ([f0b917b](https://github.com/portabletext/editor/commit/f0b917b9800ab5e786b30faaaa3c35001e2bb358))
- **editor:** prevent PortableTextEditor.isAnnotationActive(...) false positive ([c38e343](https://github.com/portabletext/editor/commit/c38e34347b5107d4864952b47d3c40a9eb7ed42d))

## [1.0.10](https://github.com/portabletext/editor/compare/editor-v1.0.9...editor-v1.0.10) (2024-08-01)

### Bug Fixes

- **editor:** add missing release tags ([f1054b0](https://github.com/portabletext/editor/commit/f1054b0a726cd7dfcd90fc7163b6f7f905444bb5))
- **editor:** prevent deleting non-empty text block on DELETE ([0955917](https://github.com/portabletext/editor/commit/0955917b3a5479eba4d8ef20d7a1dd4b521f956d))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/patches bumped from 1.0.2 to 1.1.0

## [1.0.9](https://github.com/portabletext/editor/compare/editor-v1.0.8...editor-v1.0.9) (2024-07-25)

### Bug Fixes

- **editor:** mitigate infinite loop which causes editor to freeze ([36d5eef](https://github.com/portabletext/editor/commit/36d5eef5fcb8bc8d9ee71ec58ab8d791005d9448))
- **editor:** remove internal circular dependency ([8b77afe](https://github.com/portabletext/editor/commit/8b77afea292d0a9e222708e49cf0455440565094))

## [1.0.8](https://github.com/portabletext/editor/compare/editor-v1.0.7...editor-v1.0.8) (2024-07-04)

### Bug Fixes

- **editor:** allow returning Promise(undefined) in paste handler ([56ebe4a](https://github.com/portabletext/editor/commit/56ebe4a4ffb746d6cff493bbb9cb8727e866c754))

## [1.0.7](https://github.com/portabletext/editor/compare/editor-v1.0.6...editor-v1.0.7) (2024-06-28)

### Bug Fixes

- remove unrelated keywords ([42d396d](https://github.com/portabletext/editor/commit/42d396ddb54ea278b47506fd82c019046e7b3ae9))

## [1.0.6](https://github.com/portabletext/editor/compare/editor-v1.0.5...editor-v1.0.6) (2024-06-27)

### Bug Fixes

- upgrade `[@sanity](https://github.com/sanity)` dependencies ([b167312](https://github.com/portabletext/editor/commit/b1673125c3539f0e93ff40bc8c8ac5e4908ef1f1))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/patches bumped from 1.0.1 to 1.0.2

## [1.0.1](https://github.com/portabletext/editor/compare/editor-v1.0.5...editor-v1.0.1) (2024-06-27)

### Miscellaneous Chores

- **patches:** release 1.0.1 ([097182d](https://github.com/portabletext/editor/commit/097182dbb5be4723d5004ff92e2318b27d07ac3b))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/patches bumped from 1.0.0 to 1.0.1

## [1.0.5](https://github.com/portabletext/editor/compare/editor-v1.0.4...editor-v1.0.5) (2024-06-27)

### Bug Fixes

- **editor:** move @portabletext/patches to dependencies ([68d5b34](https://github.com/portabletext/editor/commit/68d5b34c1757684006a52f1817532a0255270ecd))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/patches bumped to 1.0.0

## [1.0.4](https://github.com/portabletext/editor/compare/v1.0.3...v1.0.4) (2024-06-27)

### Bug Fixes

- move `@portabletext/patches` to dev dependencies ([15cc131](https://github.com/portabletext/editor/commit/15cc1318c58c12162b801b2af5537e50e34e3057))

## [1.0.3](https://github.com/portabletext/editor/compare/v1.0.2...v1.0.3) (2024-06-27)

### Bug Fixes

- adjust \_regenerateKeys so that the MarkDefs left are only those allowed ([#19](https://github.com/portabletext/editor/issues/19)) ([145385d](https://github.com/portabletext/editor/commit/145385d420def7cca893f643b18090659b663b01))
- export RenderPlaceholderFunction type ([febd6e1](https://github.com/portabletext/editor/commit/febd6e1bd495e4df68695c3c1ac57e180d77b2b6))
- move `@sanity` dependencies to peer dependencies ([e58106c](https://github.com/portabletext/editor/commit/e58106c8e75bc88aae5f9b457fc44381d82f2802))
- fix native paste operations in Firefox ([bf0c6ac](https://github.com/portabletext/editor/commit/bf0c6acae6415ef68c832d0c568d3ba950f6cdcd))
- remove unused compactPatches function ([#26](https://github.com/portabletext/editor/issues/26)) ([72e4ea5](https://github.com/portabletext/editor/commit/72e4ea56516f102857e51344ee05750b44ade362))

## [1.0.2](https://github.com/portabletext/editor/compare/v1.0.1...v1.0.2) (2024-06-20)

### Bug Fixes

- update README ([ec79bb8](https://github.com/portabletext/editor/commit/ec79bb835b86ef76ff1d99ddf0f44dace99999ed))

## [1.0.1](https://github.com/portabletext/editor/compare/editor-v1.0.0...editor-v1.0.1) (2024-06-20)

### Bug Fixes

- clean up CHANGELOG ([4d86d5e](https://github.com/portabletext/editor/commit/4d86d5e341f30f63538c62dad602c8a04d482f29))

## 1.0.0 (2024-06-20)

Initial release.
