---
'@portabletext/toolbar': patch
---

fix: declare the toolbar event types readonly

- Before: the ten event types `send` accepts (`AnnotationButtonEvent`, `AnnotationPopoverEvent`, `BlockObjectButtonEvent`, `BlockObjectPopoverEvent`, `DecoratorButtonEvent`, `HistoryButtonsEvent`, `InlineObjectButtonEvent`, `InlineObjectPopoverEvent`, `ListButtonEvent`, `StyleSelectorEvent`) declared mutable properties.
- After: their properties are `readonly`. Passing events to `send` is unchanged; assigning to a property of a value typed with them no longer compiles.
