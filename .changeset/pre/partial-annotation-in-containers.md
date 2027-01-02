---
'@portabletext/editor': patch
---

fix: `isActiveAnnotation` with `mode: 'partial'` finds annotations inside containers

An expanded selection covering annotated text inside a container (for example a text block in a callout) now reports the annotation as active, as it already did at the top level.
