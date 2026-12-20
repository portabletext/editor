import {
  defineDecorator,
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
} from '@portabletext/editor'
import type {Editor} from '@portabletext/editor'
import {
  getBlockEndPoint,
  getTextBlockText,
  isEqualSelectionPoints,
  isSpan,
  isTextBlock,
} from '@portabletext/editor/utils'
import {diffMatchPatch} from '@portabletext/patches'
import {createTestKeyGenerator} from '@portabletext/test'
import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {connectJar} from 'thumbjar/page'
import type {Json} from 'thumbjar/page'
import {safeParse, safeStringify} from '../../src/internal-utils/safe-json.ts'

const schemaDefinition = defineSchema({
  decorators: [{name: 'strong'}],
  styles: [{name: 'normal'}],
})

type Pending = {resolve: () => void; reject: (error: unknown) => void}

/**
 * One editor field. The `load` action remounts it with the given text and resolves once the new
 * editor is connected, focused and has its caret at the end, where the keyboard types.
 */
function App() {
  const [loaded, setLoaded] = useState({text: '', generation: 0})
  const pending = useRef<Pending | null>(null)

  const load = useCallback(
    (text: string) =>
      new Promise<void>((resolve, reject) => {
        pending.current = {resolve, reject}
        setLoaded((current) => ({text, generation: current.generation + 1}))
      }),
    [],
  )
  const settle = useCallback((focused: Promise<void>) => {
    const waiting = pending.current
    pending.current = null
    focused.then(waiting?.resolve, waiting?.reject)
  }, [])

  return (
    <EditorField
      key={loaded.generation}
      text={loaded.text}
      load={load}
      settle={settle}
    />
  )
}

function EditorField(props: {
  text: string
  load: (text: string) => Promise<void>
  settle: (focused: Promise<void>) => void
}) {
  const [keyGenerator] = useState(() => createTestKeyGenerator())
  const [initialValue] = useState(() => [
    {
      _type: 'block',
      _key: keyGenerator(),
      style: 'normal',
      markDefs: [],
      children: [
        {_type: 'span', _key: keyGenerator(), text: props.text, marks: []},
      ],
    },
  ])
  return (
    <EditorProvider
      initialConfig={{schemaDefinition, initialValue, keyGenerator}}
    >
      <Field load={props.load} settle={props.settle} />
    </EditorProvider>
  )
}

function Field(props: {
  load: (text: string) => Promise<void>
  settle: (focused: Promise<void>) => void
}) {
  const {load, settle} = props
  const editor = useEditor()
  const [field, setField] = useState<HTMLDivElement | null>(null)
  const remoteEdits = useRemoteEdits(editor, field)

  useEffect(() => {
    if (!field) {
      return undefined
    }
    const disconnect = connectJar({
      field,
      getText: () => {
        const {context} = editor.getSnapshot()
        return context.value
          .map((block) =>
            isTextBlock(context, block) ? getTextBlockText(block) : '',
          )
          .join('\n')
      },
      getState: () => {
        const {context} = editor.getSnapshot()
        return safeParse(
          safeStringify({
            value: context.value,
            selection: context.selection,
            ...remoteEdits.read(),
          }),
        ) as Json
      },
      actions: {
        load: (text) => {
          if (typeof text !== 'string') {
            throw new Error('load requires text')
          }
          return load(text)
        },
        remote: remoteEdits.apply,
        customStrong: remoteEdits.enableCustomStrong,
        undo: () => {
          editor.send({type: 'history.undo'})
        },
      },
    })
    settle(focusAtEnd(editor, field))
    return disconnect
  }, [editor, field, load, remoteEdits, settle])

  return (
    <PortableTextEditable
      ref={setField}
      style={{border: '1px solid #888', minHeight: '3em', fontSize: 20}}
    />
  )
}

const customStrongNode = defineDecorator({
  type: 'strong',
  render: ({children}) => <strong>{children}</strong>,
})

/**
 * The `remote` action applies a patch with origin `remote` to the first span of the first block,
 * found by its live key, so it lands in whatever composition is open: no remount, refocus or
 * selection change. `{operation: 'insertText', offset, text}` is a text diff and
 * `{operation: 'setMarks', marks}` sets the span's marks. It resolves once the snapshot shows the
 * patch, and `read` returns a `remoteLog` of each patch with whether a composition was open.
 *
 * The `customStrong` action registers a `strong` decorator that renders its own `<strong>` element
 * around the text, as a studio with a custom decorator renderer does.
 */
function useRemoteEdits(editor: Editor, field: HTMLElement | null) {
  const composing = useRef(false)
  const log = useRef<Array<{operation: string; composing: boolean}>>([])

  useEffect(() => {
    if (!field) {
      return undefined
    }
    const start = () => {
      composing.current = true
    }
    const end = () => {
      composing.current = false
    }
    field.addEventListener('compositionstart', start)
    field.addEventListener('compositionend', end)
    return () => {
      field.removeEventListener('compositionstart', start)
      field.removeEventListener('compositionend', end)
    }
  }, [field])

  const apply = useCallback(
    async (args: Json) => {
      if (!isJsonObject(args)) {
        throw new Error('remote requires an operation')
      }
      const {context} = editor.getSnapshot()
      const block = context.value[0]
      const span =
        block && isTextBlock(context, block) ? block.children[0] : undefined
      if (!block || !span || !isSpan(context, span)) {
        throw new Error('remote requires a first block with a span')
      }
      const path = [{_key: block._key}, 'children', {_key: span._key}]
      const operation = args.operation

      if (operation === 'insertText') {
        const {offset, text} = args
        if (typeof offset !== 'number' || typeof text !== 'string') {
          throw new Error('insertText requires offset and text')
        }
        const next = span.text.slice(0, offset) + text + span.text.slice(offset)
        log.current.push({operation, composing: composing.current})
        editor.send({
          type: 'apply',
          patches: [
            {
              ...diffMatchPatch(span.text, next, [...path, 'text']),
              origin: 'remote',
            },
          ],
        })
        await landed(editor, span._key, (current) => current.text === next)
      } else if (operation === 'setMarks') {
        const {marks} = args
        if (
          !Array.isArray(marks) ||
          !marks.every((mark) => typeof mark === 'string')
        ) {
          throw new Error('setMarks requires marks')
        }
        log.current.push({operation, composing: composing.current})
        editor.send({
          type: 'apply',
          patches: [
            {
              type: 'set',
              path: [...path, 'marks'],
              value: marks,
              origin: 'remote',
            },
          ],
        })
        await landed(
          editor,
          span._key,
          (current) =>
            current.marks?.length === marks.length &&
            marks.every((mark, index) => current.marks?.[index] === mark),
        )
      } else {
        throw new Error('remote requires insertText or setMarks')
      }
    },
    [editor],
  )

  return useMemo(
    () => ({
      apply,
      read: () => (log.current.length > 0 ? {remoteLog: log.current} : {}),
      enableCustomStrong: () => {
        editor.registerNode({node: customStrongNode})
      },
    }),
    [apply, editor],
  )
}

function isJsonObject(value: Json): value is {readonly [key: string]: Json} {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Resolves on the frame after the span with `spanKey` in the first block satisfies `predicate`.
 */
function landed(
  editor: Editor,
  spanKey: string,
  predicate: (span: {text: string; marks?: ReadonlyArray<string>}) => boolean,
) {
  return new Promise<void>((resolve, reject) => {
    const deadline = performance.now() + 5000
    const check = () => {
      const {context} = editor.getSnapshot()
      const block = context.value[0]
      const span =
        block && isTextBlock(context, block)
          ? block.children.find((child) => child._key === spanKey)
          : undefined
      if (span && isSpan(context, span) && predicate(span)) {
        requestAnimationFrame(() => resolve())
      } else if (performance.now() > deadline) {
        reject(new Error('Timed out waiting for the remote patch to land'))
      } else {
        requestAnimationFrame(check)
      }
    }
    check()
  })
}

/**
 * Focuses the editor with the caret at the end of its last block. Setting the DOM selection behind
 * the editor's back leaves it with no selection and the focus on `<body>`, so focus and the caret go
 * through the editor's own events, and this waits for its snapshot to agree.
 */
function focusAtEnd(editor: Editor, field: HTMLElement) {
  return new Promise<void>((resolve, reject) => {
    const deadline = performance.now() + 5000
    const check = () => {
      const {context} = editor.getSnapshot()
      const lastBlock = context.value.at(-1)
      if (lastBlock) {
        // Read from the live snapshot: the value the editor starts with is replaced once it has synced.
        const end = getBlockEndPoint({
          context,
          block: {node: lastBlock, path: [{_key: lastBlock._key}]},
        })
        const {selection} = context
        if (
          document.activeElement === field &&
          selection !== null &&
          isEqualSelectionPoints(selection.anchor, end) &&
          isEqualSelectionPoints(selection.focus, end)
        ) {
          resolve()
          return
        }
        // Events sent before the editable has rendered are dropped, so send again until they take.
        if (document.activeElement === field) {
          editor.send({type: 'select', at: {anchor: end, focus: end}})
        } else {
          editor.send({type: 'focus'})
        }
      }
      if (performance.now() > deadline) {
        reject(new Error('Timed out waiting for the editor to take focus'))
      } else {
        requestAnimationFrame(check)
      }
    }
    check()
  })
}

createRoot(document.getElementById('root')!).render(<App />)
