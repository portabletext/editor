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

const schemaDefinition = defineSchema({styles: [{name: 'normal'}]})

const params = new URLSearchParams(location.search)
const prefix = params.get('prefix') ?? ''
const placeholder = params.get('placeholder')
// SPIKE: `?empty=1` starts from `[]`, so the editor renders its empty-field
// slot, with `placeholder` in normal flow after the caret.
const empty = params.get('empty') === '1'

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
    recordInput({
      getState: () => {
        const {context} = editor.getSnapshot()
        return {value: context.value, selection: context.selection}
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
