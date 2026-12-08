import {expect, test} from 'vitest'
import {createCharacterPairRegex} from './regex.character-pair'

const italicRegex = new RegExp(
  `(${createCharacterPairRegex('*', 1)}|${createCharacterPairRegex('_', 1)})$`,
  'u',
)
function getTextToItalic(text: string) {
  return text.match(italicRegex)?.at(0)
}

const boldRegex = new RegExp(
  `(${createCharacterPairRegex('*', 2)}|${createCharacterPairRegex('_', 2)})$`,
  'u',
)
function getTextToBold(text: string) {
  return text.match(boldRegex)?.at(0)
}

test(getTextToItalic.name, () => {
  expect(getTextToItalic('Hello *world*')).toBe('*world*')
  expect(getTextToItalic('Hello _world_')).toBe('_world_')
  expect(getTextToItalic('*Hello*world*')).toBe('*world*')
  expect(getTextToItalic('_Hello_world_')).toBe(undefined)

  expect(getTextToItalic('* Hello world *')).toBe(undefined)
  expect(getTextToItalic('* Hello world*')).toBe(undefined)
  expect(getTextToItalic('*Hello world *')).toBe(undefined)
  expect(getTextToItalic('_ Hello world _')).toBe(undefined)
  expect(getTextToItalic('_ Hello world_')).toBe(undefined)
  expect(getTextToItalic('_Hello world _')).toBe(undefined)

  expect(getTextToItalic('Hello *world')).toBe(undefined)
  expect(getTextToItalic('Hello world*')).toBe(undefined)
  expect(getTextToItalic('Hello *world* *')).toBe(undefined)

  expect(getTextToItalic('_Hello*world_')).toBe('_Hello*world_')
  expect(getTextToItalic('*Hello_world*')).toBe('*Hello_world*')

  expect(getTextToItalic('dataset_assets_')).toBe(undefined)
  expect(getTextToItalic('my_var and other_')).toBe(undefined)
  expect(getTextToItalic('foo_bar_')).toBe(undefined)
  expect(getTextToItalic('foo _bar_')).toBe('_bar_')
  expect(getTextToItalic('("_foo_')).toBe('_foo_')
  expect(getTextToItalic('foo*bar*')).toBe('*bar*')
  expect(getTextToItalic('2*3*')).toBe('*3*')
  expect(getTextToItalic('*(foo)*')).toBe('*(foo)*')
  expect(getTextToItalic('foo*(bar)*')).toBe(undefined)
  expect(getTextToItalic('foo *(bar)*')).toBe('*(bar)*')

  expect(getTextToItalic('*hello\nworld*')).toBe(undefined)
  expect(getTextToItalic('_hello\nworld_')).toBe(undefined)

  expect(getTextToItalic('*')).toBe(undefined)
  expect(getTextToItalic('_')).toBe(undefined)
  expect(getTextToItalic('**')).toBe(undefined)
  expect(getTextToItalic('__')).toBe(undefined)
})

test(getTextToBold.name, () => {
  expect(getTextToBold('Hello **world**')).toBe('**world**')
  expect(getTextToBold('Hello __world__')).toBe('__world__')
  expect(getTextToBold('**Hello**world**')).toBe('**world**')
  expect(getTextToBold('__Hello__world__')).toBe(undefined)

  expect(getTextToBold('** Hello world **')).toBe(undefined)
  expect(getTextToBold('** Hello world**')).toBe(undefined)
  expect(getTextToBold('**Hello world **')).toBe(undefined)
  expect(getTextToBold('__ Hello world __')).toBe(undefined)
  expect(getTextToBold('__ Hello world__')).toBe(undefined)
  expect(getTextToBold('__Hello world __')).toBe(undefined)

  expect(getTextToBold('Hello **world')).toBe(undefined)
  expect(getTextToBold('Hello world**')).toBe(undefined)
  expect(getTextToBold('Hello **world** **')).toBe(undefined)

  expect(getTextToBold('__Hello**world__')).toBe('__Hello**world__')
  expect(getTextToBold('**Hello__world**')).toBe('**Hello__world**')

  expect(getTextToBold('dataset__assets__')).toBe(undefined)
  expect(getTextToBold('foo**bar**')).toBe('**bar**')
  expect(getTextToBold('path/__init__')).toBe('__init__')

  expect(getTextToBold('**hello\nworld**')).toBe(undefined)
  expect(getTextToBold('__hello\nworld__')).toBe(undefined)

  expect(getTextToBold('**')).toBe(undefined)
  expect(getTextToBold('__')).toBe(undefined)
  expect(getTextToBold('****')).toBe(undefined)
  expect(getTextToBold('____')).toBe(undefined)
})

const codeRegex = new RegExp(`${createCharacterPairRegex('`', 1)}$`, 'u')
function getTextToCode(text: string) {
  return text.match(codeRegex)?.at(0)
}

test(getTextToCode.name, () => {
  expect(getTextToCode("`_id == '<example>'`")).toBe("`_id == '<example>'`")
  expect(getTextToCode('foo`bar`')).toBe('`bar`')
  expect(getTextToCode('foo`(bar)`')).toBe('`(bar)`')
  expect(getTextToCode('foo `(bar)`')).toBe('`(bar)`')

  expect(getTextToCode('` foo `')).toBe(undefined)
  expect(getTextToCode('`foo `')).toBe(undefined)
  expect(getTextToCode('` foo`')).toBe(undefined)
  expect(getTextToCode('foo`bar')).toBe(undefined)
  expect(getTextToCode('`foo\nbar`')).toBe(undefined)
  expect(getTextToCode('`')).toBe(undefined)
  expect(getTextToCode('``')).toBe(undefined)
})

test('pairs of characters that are special in a RegExp', () => {
  expect(
    'foo #bar#'
      .match(new RegExp(`${createCharacterPairRegex('#', 1)}$`, 'u'))
      ?.at(0),
  ).toBe('#bar#')
  expect(
    'foo ~~bar~~'
      .match(new RegExp(`${createCharacterPairRegex('~', 2)}$`, 'u'))
      ?.at(0),
  ).toBe('~~bar~~')
  expect(
    "`_id == '<example>'`"
      .match(new RegExp(`${createCharacterPairRegex('`', 1)}$`, 'u'))
      ?.at(0),
  ).toBe("`_id == '<example>'`")
})
