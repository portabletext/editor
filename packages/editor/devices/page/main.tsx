import {
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
} from '@portabletext/editor'
import type {Decoration, Editor} from '@portabletext/editor'
import {
  getBlockEndPoint,
  getTextBlockText,
  isEqualSelectionPoints,
  isSpan,
  isTextBlock,
} from '@portabletext/editor/utils'
import {createTestKeyGenerator} from '@portabletext/test'
import {Component, useCallback, useEffect, useRef, useState} from 'react'
import type {ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {connectJar} from 'thumbjar/page'
import type {Json} from 'thumbjar/page'
import {safeParse, safeStringify} from '../../src/internal-utils/safe-json.ts'

const schemaDefinition = defineSchema({styles: [{name: 'normal'}]})

type Pending = {resolve: () => void; reject: (error: unknown) => void}

/**
 * One editor field. The `load` action remounts it with the given text and resolves once the new
 * editor is connected, focused and has its caret at the end, where the keyboard types.
 */
function App() {
  const [loaded, setLoaded] = useState({
    text: '',
    decoration: '',
    generation: 0,
  })
  const pending = useRef<Pending | null>(null)

  const load = useCallback(
    (text: string, decoration = '') =>
      new Promise<void>((resolve, reject) => {
        pending.current = {resolve, reject}
        setLoaded((current) => ({
          text,
          decoration,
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
    <CrashBoundary key={loaded.generation} load={load} settle={settle}>
      <EditorField
        text={loaded.text}
        decoration={loaded.decoration}
        load={load}
        settle={settle}
      />
    </CrashBoundary>
  )
}

/**
 * Keeps the page connected when the editor crashes. An error React doesn't catch unmounts the whole
 * tree, the field with it, and the jar loses the page: the next step fails with "the page never
 * called `connectJar`" and a test cannot read what is left. The crashed page reports
 * `{crashed: error}` as its state, settles a `load` that was still waiting, and `load` mounts a
 * fresh editor.
 */
class CrashBoundary extends Component<
  {
    children: ReactNode
    load: (text: string) => Promise<void>
    settle: (focused: Promise<void>) => void
  },
  {crash: string | null}
> {
  state = {crash: null as string | null}

  static getDerivedStateFromError(error: unknown) {
    return {crash: String(error)}
  }

  render() {
    return this.state.crash === null ? (
      this.props.children
    ) : (
      <CrashedField
        crash={this.state.crash}
        load={this.props.load}
        settle={this.props.settle}
      />
    )
  }
}

function CrashedField(props: {
  crash: string
  load: (text: string) => Promise<void>
  settle: (focused: Promise<void>) => void
}) {
  const {crash, load, settle} = props
  const [field, setField] = useState<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!field) {
      return undefined
    }
    const nothing = () => {}
    const disconnect = connectJar({
      field,
      getText: () => '',
      getState: () => ({crashed: crash}),
      actions: {
        load: (text) => load(typeof text === 'string' ? text : ''),
        undo: nothing,
        redoHistory: nothing,
        settleField: nothing,
      },
    })
    settle(Promise.resolve())
    return disconnect
  }, [field, crash, load, settle])

  return <div ref={setField} contentEditable suppressContentEditableWarning />
}

function EditorField(props: {
  text: string
  decoration: string
  load: (text: string, decoration?: string) => Promise<void>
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
      {props.decoration === '' ? null : (
        <DecorationPlugin match={props.decoration} />
      )}
      <Field load={props.load} settle={props.settle} />
    </EditorProvider>
  )
}

function Field(props: {
  load: (text: string, decoration?: string) => Promise<void>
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
        decorateFixture: (args) => {
          if (
            !isJsonObject(args) ||
            typeof args.text !== 'string' ||
            typeof args.decoration !== 'string'
          ) {
            throw new Error('decorateFixture needs {text, decoration}')
          }
          return load(args.text, args.decoration)
        },
        undo: () => {
          editor.send({type: 'history.undo'})
        },
        redoHistory: () => {
          editor.send({type: 'history.redo'})
        },
        settleField: () => waitUntilQuiet(field),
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

function isJsonObject(value: Json): value is {readonly [key: string]: Json} {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Decorates every occurrence of `match` in the text through `editor.registerDecorations`, and
 * refreshes the ranges after each change so the decoration follows the word.
 */
function DecorationPlugin(props: {match: string}) {
  const editor = useEditor()
  const {match} = props

  useEffect(() => {
    const registration = editor.registerDecorations({decorations: []})
    const refresh = () => {
      const {context} = editor.getSnapshot()
      const decorations: Array<Decoration> = []
      for (const block of context.value) {
        if (!isTextBlock(context, block)) {
          continue
        }
        for (const child of block.children) {
          if (!isSpan(context, child)) {
            continue
          }
          let from = child.text.indexOf(match)
          while (from !== -1) {
            const path = [
              {_key: block._key},
              'children' as const,
              {_key: child._key},
            ]
            decorations.push({
              id: `${child._key}-${from}`,
              type: 'range',
              range: {
                anchor: {path, offset: from},
                focus: {path, offset: from + match.length},
              },
              render: ({children}) => <span data-decoration>{children}</span>,
            })
            from = child.text.indexOf(match, from + match.length)
          }
        }
      }
      registration.update(decorations)
    }
    const subscription = editor.on('change', refresh, {batch: true})
    refresh()
    return () => {
      subscription.unsubscribe()
      registration.unregister()
    }
  }, [editor, match])

  return null
}

/** Resolves once the field's subtree has been still for three frames, or at a 3 s deadline. */
function waitUntilQuiet(field: HTMLElement) {
  return new Promise<void>((resolve) => {
    let quietFrames = 0
    const deadline = performance.now() + 3000
    const observer = new MutationObserver(() => {
      quietFrames = 0
    })
    observer.observe(field, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    })
    const frame = () => {
      quietFrames += 1
      if (quietFrames >= 3 || performance.now() > deadline) {
        observer.disconnect()
        resolve()
      } else {
        requestAnimationFrame(frame)
      }
    }
    requestAnimationFrame(frame)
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
