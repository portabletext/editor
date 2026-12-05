---
'@portabletext/editor': patch
---

fix: remove the unsent placeholder before applying a collaborator's patches

A collaborator's empty paragraph in an empty field now stays when they add another block after it. Before, the editor showed only the new block while the document held both.

A collaborator's patches that leave the field empty, such as a `setIfMissing`, no longer replace the editor's empty paragraph with a new one, and emit no `change` event. The caret stays where it was. This holds for any of their patches, including one that addresses the editor's empty paragraph, because that paragraph is not in the document until this editor sends it. A collaborator's blocks arriving in an empty field emit one remote `change` event whose `operations` remove the editor's empty paragraph first, then apply theirs.

Typing into and then deleting back to an empty paragraph that this editor sent while it was still empty (for example by setting its style) now emits `unset([])`, as it already did for a collaborator's paragraph. An empty paragraph from the initial value stays exempt.
