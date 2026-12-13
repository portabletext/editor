---
'@portabletext/keyboard-shortcuts': patch
---

fix: declare the keyboard shortcut definition types readonly

`KeyboardEventDefinition` and `KeyboardShortcutDefinition` now have `readonly` properties. Passing definitions in is unchanged; assigning to a property of a value typed with them no longer compiles.
