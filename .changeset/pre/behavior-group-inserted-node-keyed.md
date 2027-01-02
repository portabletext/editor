---
'@portabletext/editor': patch
---

fix: edits a Behavior makes to a node it just inserted are no longer lost or applied to the wrong node

When a Behavior inserted a block or span without a `_key`, or a span without `text`, and a later action in the same group acted on it, the editor still saw the unrepaired node. A `set` at the new node's path found nothing, an `insert.text` into the new span was dropped, and a key that collided with a sibling's pointed at the sibling. The editor now gives such a node its key, type, children or text before the next action runs.
