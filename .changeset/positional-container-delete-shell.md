---
'@portabletext/editor': patch
---

fix: keep a container registered only inside its parent when a delete covers exactly its content

Deleting a range from the start to the end of such a container now clears it and leaves an empty text block, as it already did for a container registered at the top level. Before, the container was removed.
