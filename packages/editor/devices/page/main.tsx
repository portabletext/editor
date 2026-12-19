import {
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
  useEditorSelector,
} from '@portabletext/editor'
import type {
  Decoration,
  DecorationRegistration,
  Editor,
} from '@portabletext/editor'
import {
  getBlockEndPoint,
  getTextBlockText,
  isEqualSelectionPoints,
  isSpan,
  isTextBlock,
} from '@portabletext/editor/utils'
import {createTestKeyGenerator} from '@portabletext/test'
import {useCallback, useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {connectJar} from 'thumbjar/page'
import type {Json} from 'thumbjar/page'
import {safeParse, safeStringify} from '../../src/internal-utils/safe-json.ts'

const schemaDefinition = defineSchema({styles: [{name: 'normal'}]})

type Pending = {resolve: () => void; reject: (error: unknown) => void}

type Configuration = {text: string; decoration?: string}

/**
 * One editor field. The `load` and `configure` actions remount it with the given text, and with a
 * range decoration around every occurrence of `decoration` for `configure`, and resolve once the new
 * editor is connected, focused and has its caret at the end, where the keyboard types.
 */
function App() {
  const [loaded, setLoaded] = useState<Configuration & {generation: number}>({
    text: '',
    generation: 0,
  })
  const pending = useRef<Pending | null>(null)

  const configure = useCallback(
    (configuration: Configuration) =>
      new Promise<void>((resolve, reject) => {
        pending.current = {resolve, reject}
        setLoaded((current) => ({
          ...configuration,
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
      decoration={loaded.decoration}
      configure={configure}
      settle={settle}
    />
  )
}

function EditorField(props: {
  text: string
  decoration: string | undefined
  configure: (configuration: Configuration) => Promise<void>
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
        decoration={props.decoration}
        configure={props.configure}
        settle={props.settle}
      />
    </EditorProvider>
  )
}

/**
 * Registers a decoration around every occurrence of `match` and recomputes them on every value
 * change, the way a search highlight follows the text.
 */
function useMatchDecorations(editor: Editor, match: string | undefined) {
  const context = useEditorSelector(editor, (snapshot) => snapshot.context)
  const registration = useRef<DecorationRegistration>(null)

  useEffect(() => {
    const current = editor.registerDecorations({decorations: []})
    registration.current = current
    return () => {
      current.unregister()
      registration.current = null
    }
  }, [editor])

  useEffect(() => {
    const decorations: Array<Decoration> = []
    if (match) {
      for (const block of context.value) {
        if (!isTextBlock(context, block)) {
          continue
        }
        for (const child of block.children) {
          if (!isSpan(context, child)) {
            continue
          }
          const path = [{_key: block._key}, 'children', {_key: child._key}]
          for (
            let offset = child.text.indexOf(match);
            offset !== -1;
            offset = child.text.indexOf(match, offset + match.length)
          ) {
            decorations.push({
              id: `${block._key}.${child._key}.${offset}`,
              type: 'range',
              range: {
                anchor: {path, offset},
                focus: {path, offset: offset + match.length},
              },
              render: (props) => (
                <mark style={{background: '#fd0'}}>{props.children}</mark>
              ),
            })
          }
        }
      }
    }
    registration.current?.update(decorations)
  }, [match, context])
}

function Field(props: {
  decoration: string | undefined
  configure: (configuration: Configuration) => Promise<void>
  settle: (focused: Promise<void>) => void
}) {
  const {configure, settle} = props
  const editor = useEditor()
  useMatchDecorations(editor, props.decoration)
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
          safeStringify({
            value: context.value,
            selection: context.selection,
            domText: readDomText(field),
          }),
        ) as Json
      },
      actions: {
        load: (text) => {
          if (typeof text !== 'string') {
            throw new Error('load requires text')
          }
          return configure({text})
        },
        configure: (configuration) => {
          if (
            typeof configuration !== 'object' ||
            configuration === null ||
            !('text' in configuration)
          ) {
            throw new Error('configure requires {text, decoration?}')
          }
          const text = configuration.text
          const decoration =
            'decoration' in configuration ? configuration.decoration : undefined
          if (
            typeof text !== 'string' ||
            (decoration !== undefined && typeof decoration !== 'string')
          ) {
            throw new Error('configure requires {text, decoration?}')
          }
          return configure({text, decoration})
        },
        undo: () => {
          editor.send({type: 'history.undo'})
        },
      },
    })
    settle(focusAtEnd(editor, field))
    return disconnect
  }, [editor, field, configure, settle])

  return (
    <PortableTextEditable
      ref={setField}
      style={{border: '1px solid #888', minHeight: '3em', fontSize: 20}}
    />
  )
}

/**
 * What the editable shows: its text leaves, without the zero-width sentinels the editor puts in
 * empty leaves, so it can be compared with the model's text.
 */
function readDomText(field: HTMLElement) {
  return Array.from(field.querySelectorAll('[data-pt-text]'))
    .map((leaf) => leaf.textContent ?? '')
    .join('')
    .replaceAll('\uFEFF', '')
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
