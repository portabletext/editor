---
'@portabletext/traversal': patch
---

fix: declare the traversal input types readonly

`TraversalSnapshot`, `EditorSelection`, `EditorSelectionPoint` and the seven `compileContainers` declaration types now have `readonly` properties. Passing values in is unchanged; assigning to a property of a value typed with them no longer compiles.
