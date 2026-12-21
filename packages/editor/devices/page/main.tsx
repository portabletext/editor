import {
  defineDecorator,
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
} from '@portabletext/editor'
import type {Editor} from '@portabletext/editor'
import {NodePlugin} from '@portabletext/editor/plugins'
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

const decoratorSchemaDefinition = defineSchema({
  styles: [{name: 'normal'}],
  decorators: [{name: 'strong'}],
})

const customStrong = defineDecorator({
  type: 'strong',
  render: ({children}) => <strong>{children}</strong>,
})
const customStrongNodes = [customStrong]

type Pending = {resolve: () => void; reject: (error: unknown) => void}

/**
 * One editor field. The `load` action remounts it with the given text and resolves once the new
 * editor is connected, focused and has its caret at the end, where the keyboard types.
 */
function App() {
  const [loaded, setLoaded] = useState({
    text: '',
    customDecorator: false,
    generation: 0,
  })
  const pending = useRef<Pending | null>(null)

  const load = useCallback(
    (text: string, customDecorator = false) =>
      new Promise<void>((resolve, reject) => {
        pending.current = {resolve, reject}
        setLoaded((current) => ({
          text,
          customDecorator,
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
      customDecorator={loaded.customDecorator}
      load={load}
      settle={settle}
    />
  )
}

function EditorField(props: {
  text: string
  customDecorator: boolean
  load: (text: string, customDecorator?: boolean) => Promise<void>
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
      initialConfig={{
        schemaDefinition: props.customDecorator
          ? decoratorSchemaDefinition
          : schemaDefinition,
        initialValue,
        keyGenerator,
      }}
    >
      {props.customDecorator ? <NodePlugin nodes={customStrongNodes} /> : null}
      <Field load={props.load} settle={props.settle} />
    </EditorProvider>
  )
}

function Field(props: {
  load: (text: string, customDecorator?: boolean) => Promise<void>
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
        loadWithCustomDecorator: (text) => {
          if (typeof text !== 'string') {
            throw new Error('loadWithCustomDecorator requires text')
          }
          return load(text, true)
        },
        remoteMark: () => {
          const {context} = editor.getSnapshot()
          const block = context.value.at(0)
          const span =
            block && isTextBlock(context, block)
              ? block.children.find((child) => isSpan(context, child))
              : undefined
          if (!block || !span) {
            throw new Error('remoteMark: the first block has no span')
          }
          editor.send({
            type: 'apply',
            patches: [
              {
                type: 'set',
                path: [
                  {_key: block._key},
                  'children',
                  {_key: span._key},
                  'marks',
                ],
                value: ['strong'],
                origin: 'remote',
              },
            ],
          })
        },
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
