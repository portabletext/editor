/**
 * Unicode whitespace and Unicode punctuation as CommonMark 0.31 defines them.
 */
const whitespace = '\\t\\n\\f\\r\\p{Zs}'
const punctuation = '\\p{P}\\p{S}'

/**
 * The source of a RegExp, to be compiled with the `u` flag, that matches a
 * pair of `amount` × `char` markers around content, where the opening marker
 * can open and the closing marker can close emphasis by CommonMark's
 * flanking rules. The character after the closing marker is not typed yet,
 * so it counts as the end of the line.
 *
 * A `` ` `` pair is exempt: CommonMark reads it as a code span, which the
 * flanking rules do not govern.
 */
export function createCharacterPairRegex(char: string, amount: number) {
  const escapedChar = char.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')
  const marker = escapedChar.repeat(Math.max(amount, 1))
  const precededByWhitespaceOrPunctuation = `(?<=^|[${whitespace}${punctuation}])`
  const content = `(?<content>[^${escapedChar}\\n]+?)`

  if (char === '`') {
    return `(?<!${escapedChar})${marker}(?!\\s)${content}(?<!\\s)${marker}(?!${escapedChar})`
  }

  // Left-flanking: not followed by whitespace, and either not followed by
  // punctuation or preceded by whitespace or punctuation. An `_` run also
  // must not be right-flanking, which rules out a preceding alphanumeric.
  const opener =
    char === '_'
      ? `${precededByWhitespaceOrPunctuation}${marker}(?![${whitespace}])`
      : `(?:${precededByWhitespaceOrPunctuation}|(?=${marker}[^${whitespace}${punctuation}]))${marker}(?![${whitespace}])`

  // Right-flanking: not preceded by whitespace. The end of the line after it
  // satisfies the rest of the rule.
  const closer = `(?<![${whitespace}])${marker}`

  // The runs on either side must be exactly `amount` long.
  return `(?<!${escapedChar})${opener}${content}${closer}(?!${escapedChar})`
}
