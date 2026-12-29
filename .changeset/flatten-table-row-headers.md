---
'@portabletext/html': patch
---

fix(html): keep row headers when flattening tables

`createFlattenTableRule` dropped a `<th>` at the start of a body row and paired the remaining values with the wrong column headers. The row header is now flattened like any other cell.
