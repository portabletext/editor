import {
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
} from '@portabletext/editor'
import {getTextBlockText, isTextBlock} from '@portabletext/editor/utils'
import {createTestKeyGenerator} from '@portabletext/test'
import {useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {recordInput} from 'thumbjar/page'
import {startTrace, type Trace} from './trace'

const schemaDefinition = defineSchema({styles: [{name: 'normal'}]})

const params = new URLSearchParams(location.search)
const prefix = params.get('prefix') ?? ''
const placeholder = params.get('placeholder')
// SPIKE: `?empty=1` starts from `[]`, so the editor renders its empty-field
// slot, with `placeholder` in normal flow after the caret.
const empty = params.get('empty') === '1'
// SPIKE: `trace=1` records the events and DOM mutations of the start of
// typing into the page state, to show what the keyboard sees.
const tracing = params.get('trace') === '1'
// Gboard fires a `beforeinput` per letter of a composition and more for the
// commit, so this covers the first word and its commit, not three keystrokes.
const TRACED_INPUT_EVENTS = 24

const keyGenerator = createTestKeyGenerator()

const initialValue = empty
  ? []
  : [
      {
        _type: 'block',
        _key: keyGenerator(),
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: keyGenerator(), text: prefix, marks: []},
        ],
      },
    ]

function Probe() {
  const editor = useEditor()
  useEffect(() => {
    let readTrace: (() => Trace) | undefined
    if (tracing) {
      // Not `[contenteditable]`: the slot's placeholder span carries
      // `contenteditable=false` and also matches it.
      const editable = document.querySelector<HTMLElement>('[data-pt-editor]')
      if (!editable) {
        throw new Error('trace=1 found no editable to observe')
      }
      readTrace = startTrace({
        enabled: true,
        editable,
        inputEvents: TRACED_INPUT_EVENTS,
      })
    }

    recordInput({
      getState: () => {
        const {context} = editor.getSnapshot()
        return {
          value: context.value,
          selection: context.selection,
          ...(readTrace ? {trace: readTrace()} : {}),
        }
      },
      getText: () => {
        const {context} = editor.getSnapshot()
        return (context.value ?? [])
          .map((block) =>
            isTextBlock(context, block) ? getTextBlockText(block) : '',
          )
          .join('\n')
      },
      actions: {
        // Undo, as the editor's undo shortcut does.
        async undo() {
          editor.send({type: 'history.undo'})
          await rendered()
        },
        // A collaborator sets the first span's text, then the caret moves to its end.
        async remoteText(args) {
          if (typeof args !== 'string') {
            throw new Error('remoteText requires the text')
          }
          const [block] = initialValue
          const path = [
            {_key: block!._key},
            'children',
            {_key: block!.children[0]!._key},
          ]
          editor.send({
            type: 'apply',
            patches: [
              {
                type: 'set',
                path: [...path, 'text'],
                value: args,
                origin: 'remote',
              },
            ],
          })
          await rendered()
          const end = {path, offset: args.length}
          editor.send({type: 'select', at: {anchor: end, focus: end}})
          await rendered()
        },
      },
    })
  }, [editor])
  return null
}

function App() {
  return (
    <EditorProvider
      initialConfig={{schemaDefinition, initialValue, keyGenerator}}
    >
      <Probe />
      <PortableTextEditable
        renderPlaceholder={placeholder ? () => placeholder : undefined}
        style={{border: '1px solid #888', minHeight: '3em', fontSize: 20}}
      />
    </EditorProvider>
  )
}

function rendered(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

createRoot(document.getElementById('root')!).render(<App />)
