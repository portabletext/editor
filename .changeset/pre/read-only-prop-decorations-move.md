---
'@portabletext/editor': patch
---

fix: keep `rangeDecorations` moving with the text on a read-only editor

Decorations passed through `PortableTextEditable`'s `rangeDecorations` prop now follow the text they decorate when a read-only editor receives remote patches, and their `onMoved` callbacks fire, just like decorations added with `editor.registerDecorations`. Previously they stayed at their old offsets, so a remote insert before a decorated word left the decoration over the wrong text.
