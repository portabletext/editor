---
'@portabletext/editor': patch
---

fix: stop a container-surface click from inserting beside a text block its field renames

Clicking a container's surface next to a field-renamed text block added an empty one each time.

- Click the container surface above the first or below the last `paragraph` in a `{type: 'block', name: 'paragraph'}` field: added an empty `paragraph` each click, now inserts nothing.
