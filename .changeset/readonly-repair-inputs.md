---
'@portabletext/repair': patch
---

fix: declare the repair entry and context types readonly

`StructuralContext`, `StructuralEntry` and `CorrectionEntry` now have `readonly` properties. Passing values in is unchanged; assigning to a property of a value typed with them no longer compiles.
