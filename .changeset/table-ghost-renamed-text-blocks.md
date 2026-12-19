---
'@portabletext/plugin-table': patch
---

fix: show cell text in the drag ghost when the cell field renames the text block

When a cell's field renames the text block, such as `of: [{type: 'block', name: 'paragraph'}]`, dragging a row or column now shows the cell text in the ghost. Before, the ghost showed empty cells.
