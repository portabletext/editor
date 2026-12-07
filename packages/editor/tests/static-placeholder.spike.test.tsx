import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {cdp, page, server, userEvent} from 'vitest/browser'
import {safeStringify} from '../src/internal-utils/safe-json'
import {NodePlugin} from '../src/plugins/plugin.node'
import {
  defineContainer,
  type ContainerPlaceholderProps,
} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

const isChromium = server.browser === 'chromium'

function log(label: string, value: unknown) {
  console.warn(`[sp3] ${label}: ${safeStringify(value)}`)
}

/**
 * Copied from `tests/composition.test.ts`. CDP's `Input.imeSetComposition`
 * fires no keydown, and the editor detects composition by keyCode 229.
 */
function enableCompositionKeyEvents() {
  const listener = () => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'Unidentified',
        keyCode: 229,
      }),
    )
  }
  window.addEventListener('compositionstart', listener, true)
  return () => window.removeEventListener('compositionstart', listener, true)
}

/**
 * Copied from `tests/composition.test.ts`: lets the editor process each CDP
 * composition step the way the existing IME suite does.
 */
function delay(ms = 50): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Where the DOM caret is: inside the caret span, inside the placeholder, or
 * elsewhere.
 */
function domCaret() {
  const selection = window.getSelection()
  const node = selection?.anchorNode ?? null
  const element = node instanceof Element ? node : (node?.parentElement ?? null)
  return {
    inCaretSpan:
      element?.closest('[data-pt-empty-field] [data-pt-inline="span"]') !==
        null && element?.closest('[data-pt-inline="span"]') !== null,
    inPlaceholder: element?.closest('[data-pt-placeholder]') !== null,
    anchorOffset: selection?.anchorOffset ?? null,
    anchorNodeText: node?.textContent ?? null,
  }
}

/**
 * Layout facts for the slot at `fieldPath`: the placeholder's computed
 * `position`, and whether it sits on the caret span's line.
 */
function slotLayout(element: Element, fieldPath: string) {
  const field = element.querySelector(
    `[data-pt-empty-field="${CSS.escape(fieldPath)}"]`,
  )
  const caretSpan = field?.querySelector('[data-pt-inline="span"]')
  const placeholder = field?.querySelector('[data-pt-placeholder]')
  if (!field || !caretSpan || !placeholder) {
    return null
  }
  const caretRect = caretSpan.getBoundingClientRect()
  const placeholderRect = placeholder.getBoundingClientRect()
  return {
    position: getComputedStyle(placeholder).position,
    placeholderAfterCaret: placeholderRect.left >= caretRect.left,
    sameLine: Math.abs(placeholderRect.top - caretRect.top) < 2,
    placeholderText: placeholder.textContent,
  }
}

function emptyFieldHtml(element: Element) {
  return Array.from(element.querySelectorAll('[data-pt-empty-field]')).map(
    (field) => field.outerHTML,
  )
}

async function composeKyou() {
  const session = cdp()
  const steps = [
    {text: 'k', caret: 1},
    {text: 'き', caret: 1},
    {text: 'きょ', caret: 2},
    {text: 'きょう', caret: 3},
    {text: '今日', caret: 2},
  ]
  const domPerStep: Array<{text: string; caret: ReturnType<typeof domCaret>}> =
    []
  for (const step of steps) {
    await session.send('Input.imeSetComposition', {
      text: step.text,
      selectionStart: step.caret,
      selectionEnd: step.caret,
    })
    await delay()
    domPerStep.push({text: step.text, caret: domCaret()})
  }
  await session.send('Input.insertText', {text: '今日'})
  return domPerStep
}

const rootFieldPoint = {
  anchor: {path: [], offset: 0},
  focus: {path: [], offset: 0},
  backward: false,
}

const sectionSchema = defineSchema({
  blockObjects: [
    {
      name: 'section',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [
            {type: 'block'},
            {
              type: 'object',
              name: 'subsection',
              fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
            },
          ],
        },
      ],
    },
  ],
})

describe.skipIf(!isChromium)('Static placeholder spike', () => {
  test('Scenario: Typing into the empty root with an in-flow placeholder', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      editableProps: {renderPlaceholder: () => 'Write something'},
    })

    expect(editor.getSnapshot().context.value).toEqual([])
    await vi.waitFor(() =>
      expect(slotLayout(locator.element(), '')).toEqual({
        position: 'static',
        placeholderAfterCaret: true,
        sameLine: true,
        placeholderText: 'Write something',
      }),
    )
    log('a: slot DOM', emptyFieldHtml(locator.element()))
    log('a: slot layout', {
      ...slotLayout(locator.element(), ''),
      fieldHeight: locator
        .element()
        .querySelector('[data-pt-empty-field]')
        ?.getBoundingClientRect().height,
      editorHeight: locator.element().getBoundingClientRect().height,
    })

    await userEvent.click(locator)
    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
    )
    await vi.waitFor(() =>
      expect(domCaret()).toEqual({
        inCaretSpan: true,
        inPlaceholder: false,
        anchorOffset: 1,
        anchorNodeText: '﻿',
      }),
    )
    log('a: DOM caret after click', domCaret())

    await userEvent.type(locator, 'foo')

    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]),
    )
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      backward: false,
    })
    await vi.waitFor(() =>
      expect({
        placeholders: locator
          .element()
          .querySelectorAll('[data-pt-placeholder]').length,
        emptyFields: emptyFieldHtml(locator.element()).length,
        text: locator.element().textContent,
      }).toEqual({placeholders: 0, emptyFields: 0, text: 'foo'}),
    )
  })

  test('Scenario: Typing into the empty field of a container inside a container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const placeholderCalls: Array<ContainerPlaceholderProps> = []
    const containers = [
      defineContainer({
        type: 'section',
        arrayField: 'content',
        render: ({attributes, children}) => (
          <section {...attributes}>{children}</section>
        ),
        of: [
          defineContainer({
            type: 'subsection',
            arrayField: 'content',
            render: ({attributes, children}) => (
              <div data-testid="subsection" {...attributes}>
                {children}
              </div>
            ),
            placeholder: (props) => {
              placeholderCalls.push(props)
              return `Write in ${props.node._key}`
            },
          }),
        ],
      }),
    ]
    const initialValue = [
      {
        _type: 'section',
        _key: 'outer',
        content: [{_type: 'subsection', _key: 'inner', content: []}],
      },
    ]
    const innerPath = [{_key: 'outer'}, 'content', {_key: 'inner'}]
    const innerFieldPoint = {
      anchor: {path: [...innerPath, 'content'], offset: 0},
      focus: {path: [...innerPath, 'content'], offset: 0},
      backward: false,
    }
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: sectionSchema,
      initialValue,
      children: <NodePlugin nodes={containers} />,
    })
    const innerFieldSerialized =
      '[_key=="outer"].content[_key=="inner"].content'

    await vi.waitFor(() =>
      expect(slotLayout(locator.element(), innerFieldSerialized)).toEqual({
        position: 'static',
        placeholderAfterCaret: true,
        sameLine: true,
        placeholderText: 'Write in inner',
      }),
    )
    expect(editor.getSnapshot().context.value).toEqual(initialValue)
    expect(placeholderCalls.at(-1)).toEqual({
      node: {_type: 'subsection', _key: 'inner', content: []},
      path: innerPath,
      focused: false,
    })
    log('b: slot DOM', emptyFieldHtml(locator.element()))
    log('b: first placeholder call', placeholderCalls.at(0))

    await userEvent.click(page.getByText('Write in inner'))
    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.selection).toEqual(innerFieldPoint),
    )
    await vi.waitFor(() =>
      expect(placeholderCalls.at(-1)).toEqual({
        node: {_type: 'subsection', _key: 'inner', content: []},
        path: innerPath,
        focused: true,
      }),
    )
    await vi.waitFor(() =>
      expect(domCaret()).toEqual({
        inCaretSpan: true,
        inPlaceholder: false,
        anchorOffset: 0,
        anchorNodeText: '﻿',
      }),
    )
    log('b: DOM caret after click on placeholder', domCaret())

    await userEvent.type(locator, 'foo')

    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'section',
          _key: 'outer',
          content: [
            {
              _type: 'subsection',
              _key: 'inner',
              content: [
                {
                  _type: 'block',
                  _key: 'k0',
                  children: [
                    {_type: 'span', _key: 'k1', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ]),
    )
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [...innerPath, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
      },
      focus: {
        path: [...innerPath, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
      },
      backward: false,
    })
    await vi.waitFor(() =>
      expect(
        locator.element().querySelectorAll('[data-pt-placeholder]').length,
      ).toEqual(0),
    )
  })

  test('Scenario: Clicking the placeholder text, then arrows and Backspace in the empty root', async () => {
    const keyGenerator = createTestKeyGenerator()
    const errors: Array<{key: string; message: string; stack: string}> = []
    let currentKey = 'click'
    const onError = (event: ErrorEvent) =>
      errors.push({
        key: currentKey,
        message: event.message,
        stack: String(event.error?.stack ?? '')
          .split('\n')
          .slice(0, 8)
          .join(' | '),
      })
    window.addEventListener('error', onError)
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      editableProps: {renderPlaceholder: () => 'Write something'},
    })

    await userEvent.click(page.getByText('Write something'))
    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
    )
    await vi.waitFor(() =>
      expect(domCaret()).toEqual({
        inCaretSpan: true,
        inPlaceholder: false,
        anchorOffset: 0,
        anchorNodeText: '﻿',
      }),
    )
    log('c: DOM caret after click on placeholder', domCaret())

    const afterEachKey: Array<unknown> = []
    for (const key of [
      '{ArrowLeft}',
      '{ArrowRight}',
      '{ArrowUp}',
      '{ArrowDown}',
      '{Backspace}',
      '{Delete}',
    ]) {
      currentKey = key
      await userEvent.keyboard(key)
      await vi.waitFor(() =>
        expect({
          value: editor.getSnapshot().context.value,
          selection: editor.getSnapshot().context.selection,
          inCaretSpan: domCaret().inCaretSpan,
          inPlaceholder: domCaret().inPlaceholder,
        }).toEqual({
          value: [],
          selection: rootFieldPoint,
          inCaretSpan: true,
          inPlaceholder: false,
        }),
      )
      afterEachKey.push({key, domCaret: domCaret()})
    }
    log('c: after each key', afterEachKey)
    log('c: errors', errors)
    window.removeEventListener('error', onError)
    expect(errors).toEqual([])
    expect(
      locator.element().querySelectorAll('[data-pt-placeholder]').length,
    ).toEqual(1)

    await userEvent.type(locator, 'foo')
    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]),
    )
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      backward: false,
    })
    await vi.waitFor(() => expect(locator.element().textContent).toEqual('foo'))
  })

  test('Control: arrows and Backspace in the empty root with no placeholder', async () => {
    const keyGenerator = createTestKeyGenerator()
    const errors: Array<{key: string; message: string}> = []
    let currentKey = 'click'
    const onError = (event: ErrorEvent) =>
      errors.push({key: currentKey, message: event.message})
    window.addEventListener('error', onError)
    const {editor, locator} = await createTestEditor({keyGenerator})

    await userEvent.click(locator)
    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
    )
    for (const key of [
      '{ArrowLeft}',
      '{ArrowRight}',
      '{ArrowUp}',
      '{ArrowDown}',
      '{Backspace}',
      '{Delete}',
    ]) {
      currentKey = key
      await userEvent.keyboard(key)
      await vi.waitFor(() =>
        expect({
          value: editor.getSnapshot().context.value,
          selection: editor.getSnapshot().context.selection,
        }).toEqual({value: [], selection: rootFieldPoint}),
      )
    }
    log('control: errors', errors)
    window.removeEventListener('error', onError)
    expect(errors).toEqual([])
  })

  test('Scenario: Japanese composition into the empty root with an in-flow placeholder', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      editableProps: {renderPlaceholder: () => 'Write something'},
    })

    await userEvent.click(locator)
    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
    )

    const disable = enableCompositionKeyEvents()
    const domPerStep = await composeKyou()
    disable()
    log('d: DOM caret per composition step', domPerStep)

    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: '今日', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]),
    )
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
      backward: false,
    })
    await vi.waitFor(() =>
      expect(locator.element().textContent).toEqual('今日'),
    )
    log('d: DOM after commit', locator.element().innerHTML)
  })

  test('Scenario: Undoing the first edit brings back the placeholder', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      editableProps: {renderPlaceholder: () => 'Write something'},
    })

    await userEvent.click(locator)
    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
    )
    await userEvent.type(locator, 'f')
    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]),
    )

    editor.send({type: 'history.undo'})

    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.value).toEqual([]),
    )
    await vi.waitFor(() =>
      expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
    )
    await vi.waitFor(() =>
      expect(slotLayout(locator.element(), '')).toEqual({
        position: 'static',
        placeholderAfterCaret: true,
        sameLine: true,
        placeholderText: 'Write something',
      }),
    )
    await vi.waitFor(() =>
      expect(domCaret()).toEqual({
        inCaretSpan: true,
        inPlaceholder: false,
        anchorOffset: 1,
        anchorNodeText: '﻿',
      }),
    )
    log('e: DOM caret after undo', domCaret())
    log('e: slot DOM after undo', emptyFieldHtml(locator.element()))
  })
})
