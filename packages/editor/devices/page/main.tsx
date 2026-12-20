import {
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
} from '@portabletext/editor'
import type {Editor} from '@portabletext/editor'
import {
  getBlockEndPoint,
  getBlockStartPoint,
  getTextBlockText,
  isEqualSelectionPoints,
  isTextBlock,
} from '@portabletext/editor/utils'
import {createTestKeyGenerator} from '@portabletext/test'
import {useCallback, useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {connectJar} from 'thumbjar/page'
import type {Json} from 'thumbjar/page'
import {safeParse, safeStringify} from '../../src/internal-utils/safe-json.ts'

const schemaDefinition = defineSchema({styles: [{name: 'normal'}]})

// Fixtures for the Enter pin: `foo`, an image block, `bar`.
const selectAllEnterSchemaDefinition = defineSchema({
  styles: [{name: 'normal'}],
  blockObjects: [{name: 'image'}],
})
type SelectAllEnterFixture = 'foo-image-bar'

type Pending = {resolve: () => void; reject: (error: unknown) => void}

/**
 * One editor field. The `load` action remounts it with the given text and resolves once the new
 * editor is connected, focused and has its caret at the end, where the keyboard types.
 */
function App() {
  const [loaded, setLoaded] = useState<{
    text: string
    fixture: SelectAllEnterFixture | null
    generation: number
  }>({text: '', fixture: null, generation: 0})
  const pending = useRef<Pending | null>(null)

  const load = useCallback(
    (text: string, fixture: SelectAllEnterFixture | null = null) =>
      new Promise<void>((resolve, reject) => {
        pending.current = {resolve, reject}
        setLoaded((current) => ({
          text,
          fixture,
          generation: current.generation + 1,
        }))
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
      fixture={loaded.fixture}
      load={load}
      settle={settle}
    />
  )
}

function EditorField(props: {
  text: string
  fixture: SelectAllEnterFixture | null
  load: (text: string, fixture?: SelectAllEnterFixture) => Promise<void>
  settle: (focused: Promise<void>) => void
}) {
  const [keyGenerator] = useState(() => createTestKeyGenerator())
  const [initialValue] = useState(() =>
    props.fixture === 'foo-image-bar'
      ? [
          {
            _type: 'block',
            _key: keyGenerator(),
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
            ],
          },
          {_type: 'image', _key: keyGenerator()},
          {
            _type: 'block',
            _key: keyGenerator(),
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: keyGenerator(), text: 'bar', marks: []},
            ],
          },
        ]
      : [
          {
            _type: 'block',
            _key: keyGenerator(),
            style: 'normal',
            markDefs: [],
            children: [
              {
                _type: 'span',
                _key: keyGenerator(),
                text: props.text,
                marks: [],
              },
            ],
          },
        ],
  )
  return (
    <EditorProvider
      initialConfig={{
        schemaDefinition:
          props.fixture === null
            ? schemaDefinition
            : selectAllEnterSchemaDefinition,
        initialValue,
        keyGenerator,
      }}
    >
      <Field load={props.load} settle={props.settle} />
    </EditorProvider>
  )
}

function Field(props: {
  load: (text: string, fixture?: SelectAllEnterFixture) => Promise<void>
  settle: (focused: Promise<void>) => void
}) {
  const {load, settle} = props
  const editor = useEditor()
  const [field, setField] = useState<HTMLDivElement | null>(null)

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
          safeStringify({value: context.value, selection: context.selection}),
        ) as Json
      },
      actions: {
        load: (text) => {
          if (typeof text !== 'string') {
            throw new Error('load requires text')
          }
          return load(text)
        },
        loadSelectAllEnterFixture: (name) => {
          if (name !== 'foo-image-bar') {
            throw new Error(
              'loadSelectAllEnterFixture requires a known fixture',
            )
          }
          return load('', name)
        },
        selectAllContent: () => selectAllContent(editor),
        undo: () => {
          editor.send({type: 'history.undo'})
        },
      },
    })
    settle(focusAtEnd(editor, field))
    return disconnect
  }, [editor, field, load, settle])

  return (
    <PortableTextEditable
      ref={setField}
      style={{border: '1px solid #888', minHeight: '3em', fontSize: 20}}
    />
  )
}

/**
 * Selects from the start of the first block to the end of the last block through the editor's own
 * `select` event, and resolves once its snapshot agrees.
 */
function selectAllContent(editor: Editor) {
  return new Promise<void>((resolve, reject) => {
    const deadline = performance.now() + 5000
    const check = () => {
      const {context} = editor.getSnapshot()
      const firstBlock = context.value.at(0)
      const lastBlock = context.value.at(-1)
      if (firstBlock && lastBlock) {
        const start = getBlockStartPoint({
          context,
          block: {node: firstBlock, path: [{_key: firstBlock._key}]},
        })
        const end = getBlockEndPoint({
          context,
          block: {node: lastBlock, path: [{_key: lastBlock._key}]},
        })
        const {selection} = context
        if (
          selection !== null &&
          isEqualSelectionPoints(selection.anchor, start) &&
          isEqualSelectionPoints(selection.focus, end)
        ) {
          resolve()
          return
        }
        editor.send({type: 'select', at: {anchor: start, focus: end}})
      }
      if (performance.now() > deadline) {
        reject(
          new Error('Timed out waiting for the editor to select everything'),
        )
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
