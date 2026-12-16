import {
  EditorProvider,
  PortableTextEditable,
  useEditor,
} from '@portabletext/editor'
import {getTextBlockText, isTextBlock} from '@portabletext/editor/utils'
import {
  createTestKeyGenerator,
  fromTextspec,
  selectionFromTextspec,
} from '@portabletext/test'
import {useState} from 'react'
import {gherkinSchemaDefinition} from '../../src/test/gherkin-schema'
import {reverseSelection} from '../../src/utils/util.reverse-selection'
import {getEditorSelection} from '../../test-utils/editor-selection'
import {
  getSelectionAfterText,
  getSelectionBeforeText,
  getTextSelection,
} from '../../test-utils/text-selection'
import {focusEditorAtEnd, useJar} from './host'
import {rendered} from './rendered'
import {toJson} from './to-json'

const keyGenerator = createTestKeyGenerator()

export function GherkinField() {
  return (
    <EditorProvider
      initialConfig={{schemaDefinition: gherkinSchemaDefinition, keyGenerator}}
    >
      <Editable />
    </EditorProvider>
  )
}

function Editable() {
  const editor = useEditor()
  const [field, setField] = useState<HTMLDivElement | null>(null)
  useJar(
    field,
    {
      getText: () => {
        const {context} = editor.getSnapshot()
        return context.value
          .map((block) =>
            isTextBlock(context, block) ? getTextBlockText(block) : '',
          )
          .join('\n')
      },
      getState: () => {
        const {value, selection} = editor.getSnapshot().context
        return toJson({value, selection})
      },
      actions: {
        async state(args) {
          if (typeof args !== 'string') {
            throw new Error('state requires textspec')
          }
          const context = editor.getSnapshot().context
          const {blocks} = fromTextspec(context, args)
          editor.send({
            type: 'insert.blocks',
            blocks,
            placement: 'auto',
            select: 'end',
          })
          await rendered()
          const selection = selectionFromTextspec(
            context,
            args,
            editor.getSnapshot().context.value,
          )
          if (selection) {
            editor.send({type: 'select', at: selection})
          }
          await rendered()
        },
        async focus() {
          editor.send({type: 'focus'})
          await rendered()
        },
        async before(args) {
          if (typeof args !== 'string') {
            throw new Error('before requires text')
          }
          editor.send({
            type: 'select',
            at: getSelectionBeforeText(editor.getSnapshot().context, args),
          })
          await rendered()
        },
        async after(args) {
          if (typeof args !== 'string') {
            throw new Error('after requires text')
          }
          editor.send({
            type: 'select',
            at: getSelectionAfterText(editor.getSnapshot().context, args),
          })
          await rendered()
        },
        async selection(args) {
          if (typeof args !== 'string') {
            throw new Error('selection requires textspec')
          }
          const context = editor.getSnapshot().context
          const selection = selectionFromTextspec(context, args, context.value)
          if (!selection) {
            throw new Error(`Cannot resolve selection: ${args}`)
          }
          editor.send({type: 'select', at: selection})
          await rendered()
        },
        async select(args) {
          if (typeof args !== 'string') {
            throw new Error('select requires text')
          }
          editor.send({
            type: 'select',
            at: getTextSelection(editor.getSnapshot().context, args),
          })
          await rendered()
        },
        async all(args) {
          const selection = getEditorSelection(editor.getSnapshot().context)
          editor.send({
            type: 'select',
            at: args === 'backwards' ? reverseSelection(selection) : selection,
          })
          await rendered()
        },
        async insert(args) {
          if (typeof args !== 'string') {
            throw new Error('insert requires text')
          }
          editor.send({type: 'insert.text', text: args})
          await rendered()
        },
        async undo() {
          editor.send({type: 'history.undo'})
          await rendered()
        },
        async redo() {
          editor.send({type: 'history.redo'})
          await rendered()
        },
      },
    },
    (focusable) => focusEditorAtEnd(editor, focusable),
  )
  return (
    <PortableTextEditable
      ref={setField}
      // Gboard capitalises the first word of a block, and the desktop steps type exactly what the feature says.
      autoCapitalize="off"
      style={{border: '1px solid #888', minHeight: '3em', fontSize: 20}}
    />
  )
}
