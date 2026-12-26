---
'@portabletext/html': patch
---

fix: convert HTML with many links faster

Converting 1000 HTML paragraphs, each with a link and two decorators, takes about 170 ms instead of 394 ms in headless Chrome. The output is unchanged.
