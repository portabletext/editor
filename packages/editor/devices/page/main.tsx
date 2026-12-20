import {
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
  isTextBlock,
} from '@portabletext/editor/utils'
import {createTestKeyGenerator} from '@portabletext/test'
import {useCallback, useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {connectJar} from 'thumbjar/page'
import type {Json} from 'thumbjar/page'
import {safeParse, safeStringify} from '../../src/internal-utils/safe-json.ts'
import {parseCrashFixture, useCrashFixture} from './crash-fixture.tsx'
import type {CrashFixture} from './crash-fixture.tsx'

const schemaDefinition = defineSchema({styles: [{name: 'normal'}]})

type Pending = {resolve: () => void; reject: (error: unknown) => void}

/**
 * One editor field. The `load` action remounts it with the given text and resolves once the new
 * editor is connected, focused and has its caret at the end, where the keyboard types.
 */
function App() {
  const [loaded, setLoaded] = useState({text: '', generation: 0})
  const [crashFixture, setCrashFixture] = useState<CrashFixture>()
  const pending = useRef<Pending | null>(null)

  const load = useCallback(
    (text: string) =>
      new Promise<void>((resolve, reject) => {
        pending.current = {resolve, reject}
        setCrashFixture(undefined)
        setLoaded((current) => ({text, generation: current.generation + 1}))
      }),
    [],
  )
  const crash = useCallback(
    (fixture: CrashFixture) =>
      new Promise<void>((resolve, reject) => {
        pending.current = {resolve, reject}
        setCrashFixture(fixture)
        setLoaded((current) => ({
          text: fixture.text,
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
      load={load}
      crash={crash}
      crashFixture={crashFixture}
      settle={settle}
    />
  )
}

function EditorField(props: {
  text: string
  load: (text: string) => Promise<void>
  crash: (fixture: CrashFixture) => Promise<void>
  crashFixture: CrashFixture | undefined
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
      <Field
        load={props.load}
        crash={props.crash}
        crashFixture={props.crashFixture}
        settle={props.settle}
      />
    </EditorProvider>
  )
}

function Field(props: {
  load: (text: string) => Promise<void>
  crash: (fixture: CrashFixture) => Promise<void>
  crashFixture: CrashFixture | undefined
  settle: (focused: Promise<void>) => void
}) {
  const {load, crash, settle} = props
  const editor = useEditor()
  useCrashFixture(editor, props.crashFixture)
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
        crashFixture: (fixture) => crash(parseCrashFixture(fixture)),
        undo: () => {
          editor.send({type: 'history.undo'})
        },
      },
    })
    settle(focusAtEnd(editor, field))
    return disconnect
  }, [editor, field, load, crash, settle])

  return (
    <PortableTextEditable
      ref={setField}
      style={{border: '1px solid #888', minHeight: '3em', fontSize: 20}}
    />
  )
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
