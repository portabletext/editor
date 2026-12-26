---
'@portabletext/editor': patch
---

fix: place a block moved into a container before its target

Moving a block into a container now places it before the target, also when the target has the same key as one of the moved block's siblings outside the container.
