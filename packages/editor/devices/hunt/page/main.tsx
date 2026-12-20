import {
  defineDecorator,
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
} from '@portabletext/editor'
import type {Decoration, Editor, Patch} from '@portabletext/editor'
import {NodePlugin} from '@portabletext/editor/plugins'
import {
  getBlockEndPoint,
  isEqualSelectionPoints,
  isSpan,
  isTextBlock,
} from '@portabletext/editor/utils'
import {createTestKeyGenerator} from '@portabletext/test'
import {makePatches, stringifyPatches} from '@sanity/diff-match-patch'
import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type {ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {connectJar} from 'thumbjar/page'
import type {Json} from 'thumbjar/page'
import {
  safeParse,
  safeStringify,
} from '../../../src/internal-utils/safe-json.ts'
import type {Caret, Observation, Selection} from '../observation.ts'

// Keep in sync with `devices/page/main.tsx`: the field mount, `focusAtEnd` and the `getState` JSON
// round trip are copies, because that file renders on import.

type Config = {
  mount: 'editor' | 'control'
  text: string
  decorate: string
  customStrong: boolean
}

const store = {
  config: {
    mount: 'editor',
    text: '',
    decorate: '',
    customStrong: false,
  } as Config,
  lastAction: 'none',
  settled: false,
  composingText: null as string | null,
  errors: [] as Array<string>,
  remoteLog: [] as Observation['remoteLog'],
}

const ZERO_WIDTH = /﻿/g

window.addEventListener('error', (event) => {
  store.errors.push(`${event.error?.name ?? 'Error'}: ${event.message}`)
})
window.addEventListener('unhandledrejection', (event) => {
  store.errors.push(`unhandledrejection: ${String(event.reason)}`)
})

const schemaDefinition = defineSchema({
  styles: [{name: 'normal'}],
  decorators: [{name: 'strong'}],
})

const customStrong = defineDecorator({
  type: 'strong',
  render: ({children}) => <strong data-hunt-strong>{children}</strong>,
})
const customNodes = [customStrong]

/**
 * What a mount offers the shared actions. The editor and the plain contenteditable control each
 * implement it, so the same chain runs against both.
 */
type Mount = {
  getText: () => string
  readModel: () => Observation['model']
  readDom: () => Observation['dom']
  focus: () => Promise<void>
  undo: () => void
  redo: () => void
  remote: (
    operation: 'none' | 'mark' | 'insert',
    text: string,
    place: RemotePlace,
  ) => void
}

/** Where a remote insert lands: inside the word being composed, or at the start of the span. */
type RemotePlace = 'composition' | 'start'

type Pending = {resolve: () => void; reject: (error: unknown) => void}

function App() {
  const [generation, setGeneration] = useState(0)
  const pending = useRef<Pending | null>(null)

  const configure = useCallback(
    (config: Config) =>
      new Promise<void>((resolve, reject) => {
        pending.current = {resolve, reject}
        store.config = config
        store.errors = []
        store.remoteLog = []
        store.composingText = null
        setGeneration((current) => current + 1)
      }),
    [],
  )
  const ready = useCallback((focused: Promise<void>) => {
    const waiting = pending.current
    pending.current = null
    focused.then(waiting?.resolve, waiting?.reject)
  }, [])

  return (
    <Boundary key={generation}>
      {store.config.mount === 'editor' ? (
        <EditorMount configure={configure} ready={ready} />
      ) : (
        <ControlMount configure={configure} ready={ready} />
      )}
    </Boundary>
  )
}

/**
 * Keeps a crash in the editor's render or commit out of the page's uncaught errors, which would end
 * the thumbjar run, and records it so the oracle can flag it. A field stays connected afterwards so
 * the chain's remaining steps still read the page.
 */
class Boundary extends Component<{children: ReactNode}, {crashed: boolean}> {
  state = {crashed: false}

  static getDerivedStateFromError() {
    return {crashed: true}
  }

  componentDidCatch(error: Error) {
    store.errors.push(`${error.name}: ${error.message}`)
  }

  render() {
    return this.state.crashed ? <CrashedField /> : this.props.children
  }
}

function CrashedField() {
  const [field, setField] = useState<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!field) {
      return undefined
    }
    return connectJar({
      field,
      getText: () => '',
      getState: () => describe(null, field, 'crashed'),
      actions: {
        settle: () => {
          store.lastAction = 'settle'
          store.settled = true
        },
        undo: () => {
          store.lastAction = 'undo'
        },
        redo: () => {
          store.lastAction = 'redo'
        },
      },
    })
  }, [field])
  return <div ref={setField} contentEditable suppressContentEditableWarning />
}

type MountProps = {
  configure: (config: Config) => Promise<void>
  ready: (focused: Promise<void>) => void
}

function EditorMount(props: MountProps) {
  const [keyGenerator] = useState(() => createTestKeyGenerator())
  const [initialValue] = useState(() => [
    {
      _type: 'block',
      _key: keyGenerator(),
      style: 'normal',
      markDefs: [],
      children: [
        {
          _type: 'span',
          _key: keyGenerator(),
          text: store.config.text,
          marks: [],
        },
      ],
    },
  ])
  return (
    <EditorProvider
      initialConfig={{schemaDefinition, initialValue, keyGenerator}}
    >
      {store.config.customStrong ? <NodePlugin nodes={customNodes} /> : null}
      {store.config.decorate === '' ? null : (
        <DecorationPlugin match={store.config.decorate} />
      )}
      <EditorField configure={props.configure} ready={props.ready} />
    </EditorProvider>
  )
}

function EditorField(props: MountProps) {
  const editor = useEditor()
  const [field, setField] = useState<HTMLDivElement | null>(null)
  const mount = useMemo<Mount | null>(
    () => (field ? createEditorMount(editor, field) : null),
    [editor, field],
  )
  useConnect(field, mount, props)
  return (
    <PortableTextEditable
      ref={setField}
      style={{
        border: '1px solid #888',
        minHeight: '3em',
        fontSize: 20,
        whiteSpace: 'pre-wrap',
      }}
    />
  )
}

function ControlMount(props: MountProps) {
  const [field, setField] = useState<HTMLDivElement | null>(null)
  const mount = useMemo<Mount | null>(
    () => (field ? createControlMount(field) : null),
    [field],
  )
  useEffect(() => {
    if (field) {
      field.textContent = store.config.text
    }
  }, [field])
  useConnect(field, mount, props)
  return (
    <div
      ref={setField}
      contentEditable
      suppressContentEditableWarning
      style={{
        border: '1px solid #888',
        minHeight: '3em',
        fontSize: 20,
        whiteSpace: 'pre-wrap',
      }}
    />
  )
}

function useConnect(
  field: HTMLDivElement | null,
  mount: Mount | null,
  props: MountProps,
) {
  const {configure, ready} = props
  useEffect(() => {
    if (!field || !mount) {
      return undefined
    }

    const onComposition = (event: Event) => {
      if (event.type === 'compositionend') {
        store.composingText = null
      } else if (event instanceof CompositionEvent) {
        store.composingText = event.data
      }
    }
    for (const type of [
      'compositionstart',
      'compositionupdate',
      'compositionend',
    ]) {
      field.addEventListener(type, onComposition)
    }

    const disconnect = connectJar({
      field,
      getText: mount.getText,
      getState: () => describe(mount, field, store.config.mount),
      actions: {
        configure: (args) => {
          store.lastAction = 'configure'
          store.settled = false
          return configure(parseConfig(args))
        },
        settle: async () => {
          store.lastAction = 'settle'
          store.settled = false
          store.settled = await waitUntilQuiet(field)
        },
        undo: () => {
          store.lastAction = 'undo'
          store.settled = false
          mount.undo()
        },
        redo: () => {
          store.lastAction = 'redo'
          store.settled = false
          mount.redo()
        },
        remote: (args) => {
          store.lastAction = 'remote'
          store.settled = false
          const {operation, text, place} = parseRemote(args)
          mount.remote(operation, text, place)
        },
      },
    })
    ready(mount.focus())

    return () => {
      for (const type of [
        'compositionstart',
        'compositionupdate',
        'compositionend',
      ]) {
        field.removeEventListener(type, onComposition)
      }
      disconnect()
    }
  }, [field, mount, configure, ready])
}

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
              render: ({children}) => (
                <span data-hunt-decoration>{children}</span>
              ),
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

function createEditorMount(editor: Editor, field: HTMLElement): Mount {
  return {
    getText: () => {
      const {context} = editor.getSnapshot()
      return context.value
        .map((block) => (isTextBlock(context, block) ? blockText(block) : ''))
        .join('\n')
    },
    readModel: () => {
      const {context} = editor.getSnapshot()
      const blocks = context.value.map((block) => ({
        text: isTextBlock(context, block) ? blockText(block) : '',
      }))
      const {selection} = context
      return {
        blocks,
        selection: selection
          ? {
              anchor: modelCaret(context, selection.anchor),
              focus: modelCaret(context, selection.focus),
            }
          : null,
      }
    },
    readDom: () => {
      const elements = Array.from(
        field.querySelectorAll('[data-pt-block="text"]'),
      )
      return {
        blocks: elements.map((element) => {
          const text = (element.textContent ?? '').replace(ZERO_WIDTH, '')
          const newlines = text.split('\n').length - 1
          return {
            text,
            softBreaks: text.endsWith('\n\n') ? newlines - 1 : newlines,
          }
        }),
        selection: domSelection(elements),
      }
    },
    focus: () => focusAtEnd(editor, field),
    undo: () => {
      editor.send({type: 'history.undo'})
    },
    redo: () => {
      editor.send({type: 'history.redo'})
    },
    remote: (operation, text, place) => {
      const {context} = editor.getSnapshot()
      const block = context.value.at(0)
      const span =
        block && isTextBlock(context, block)
          ? block.children.find((child) => isSpan(context, child))
          : undefined
      if (!block || !span || !isSpan(context, span)) {
        throw new Error('remote: the first block has no span')
      }
      const path = [{_key: block._key}, 'children' as const, {_key: span._key}]
      const composingText = store.composingText
      const patches: Array<Patch> = []
      let detail = ''

      if (operation === 'mark') {
        patches.push({
          type: 'set',
          path: [...path, 'marks'],
          value: ['strong'],
          origin: 'remote',
        })
        detail = 'set marks to strong on the first span'
      } else if (operation === 'insert') {
        const offset =
          place === 'start'
            ? 0
            : composingText === null
              ? span.text.length
              : Math.max(0, span.text.length - composingText.length + 1)
        const next = `${span.text.slice(0, offset)}${text}${span.text.slice(offset)}`
        patches.push({
          type: 'diffMatchPatch',
          path: [...path, 'text'],
          value: stringifyPatches(makePatches(span.text, next)),
          origin: 'remote',
        })
        detail = `inserted ${safeStringify(text)} at offset ${offset} of ${safeStringify(span.text)}`
      }

      if (patches.length > 0) {
        editor.send({type: 'apply', patches})
      }
      store.remoteLog.push({
        operation,
        applied: patches.length > 0,
        composing: composingText !== null,
        compositionText: composingText,
        detail,
      })
    },
  }
}

/**
 * The control has no model, no decorations and no remote patches: it is the browser's own field
 * taking the same keyboard steps, so a finding on it is the keyboard or the oracle, not the editor.
 * Its only remote edit is a text insert straight into the DOM at the start of the first text node.
 */
function createControlMount(field: HTMLElement): Mount {
  return {
    getText: () => field.textContent ?? '',
    readModel: () => null,
    readDom: () => ({blocks: controlBlocks(field), selection: null}),
    focus: () =>
      new Promise<void>((resolve, reject) => {
        const deadline = performance.now() + 5000
        const check = () => {
          field.focus()
          const selection = window.getSelection()
          selection?.selectAllChildren(field)
          selection?.collapseToEnd()
          if (document.activeElement === field) {
            resolve()
          } else if (performance.now() > deadline) {
            reject(new Error('Timed out waiting for the control to take focus'))
          } else {
            requestAnimationFrame(check)
          }
        }
        check()
      }),
    undo: () => {
      field.focus()
      document.execCommand('undo')
    },
    redo: () => {
      field.focus()
      document.execCommand('redo')
    },
    remote: (operation, text, place) => {
      const textNode = place === 'start' ? firstTextNode(field) : null
      if (operation === 'insert' && textNode !== null) {
        textNode.insertData(0, text)
      }
      const applied = operation === 'insert' && textNode !== null
      store.remoteLog.push({
        operation,
        applied,
        composing: store.composingText !== null,
        compositionText: store.composingText,
        detail: applied
          ? `inserted ${safeStringify(text)} at offset 0 of the first text node`
          : 'the control has no model to patch',
      })
    },
  }
}

function firstTextNode(field: HTMLElement): Text | null {
  const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT)
  const node = walker.nextNode()
  return node instanceof Text ? node : null
}

function describe(
  mount: Mount | null,
  field: HTMLElement,
  kind: 'editor' | 'control' | 'crashed',
): Json {
  const observation: Observation = {
    mount: kind === 'control' ? 'control' : 'editor',
    lastAction: store.lastAction,
    settled: store.settled,
    composing: store.composingText !== null,
    model: mount ? mount.readModel() : null,
    dom: mount ? mount.readDom() : {blocks: [], selection: null},
    errors: store.errors,
    remoteLog: store.remoteLog,
  }
  void field
  return safeParse(safeStringify(observation)) as Json
}

function blockText(block: {children: ReadonlyArray<unknown>}) {
  return block.children
    .map((child) =>
      typeof child === 'object' &&
      child !== null &&
      'text' in child &&
      typeof child.text === 'string'
        ? child.text
        : '',
    )
    .join('')
}

function modelCaret(
  context: ReturnType<Editor['getSnapshot']>['context'],
  point: {path: ReadonlyArray<unknown>; offset: number},
): Caret {
  const blockKey = readKey(point.path[0])
  const spanKey = readKey(point.path[2])
  const blockIndex = context.value.findIndex((block) => block._key === blockKey)
  const block = context.value[blockIndex]
  let offset = point.offset
  if (block && isTextBlock(context, block)) {
    for (const child of block.children) {
      if (child._key === spanKey) {
        break
      }
      offset += isSpan(context, child) ? child.text.length : 0
    }
  }
  return {block: blockIndex, offset}
}

function readKey(segment: unknown) {
  return typeof segment === 'object' &&
    segment !== null &&
    '_key' in segment &&
    typeof segment._key === 'string'
    ? segment._key
    : undefined
}

function domSelection(elements: ReadonlyArray<Element>): Selection | null {
  const selection = window.getSelection()
  if (!selection || !selection.anchorNode || !selection.focusNode) {
    return null
  }
  const anchor = domCaret(
    elements,
    selection.anchorNode,
    selection.anchorOffset,
  )
  const focus = domCaret(elements, selection.focusNode, selection.focusOffset)
  return anchor && focus ? {anchor, focus} : null
}

function domCaret(
  elements: ReadonlyArray<Element>,
  node: Node,
  offset: number,
): Caret | null {
  const block = elements.findIndex((element) => element.contains(node))
  const element = elements[block]
  if (!element) {
    return null
  }
  const range = document.createRange()
  range.setStart(element, 0)
  range.setEnd(node, offset)
  return {block, offset: range.toString().replace(ZERO_WIDTH, '').length}
}

/**
 * Splits a plain contenteditable into blocks the way the browser builds them: each `div` or `p` is
 * a block, and the inline nodes around them make one more.
 */
function controlBlocks(field: HTMLElement) {
  const groups: Array<Array<Node>> = []
  let inline: Array<Node> = []
  for (const node of Array.from(field.childNodes)) {
    if (
      node instanceof HTMLDivElement ||
      node instanceof HTMLParagraphElement
    ) {
      if (inline.length > 0) {
        groups.push(inline)
        inline = []
      }
      groups.push([node])
    } else {
      inline.push(node)
    }
  }
  if (inline.length > 0) {
    groups.push(inline)
  }
  return groups.map((nodes) => {
    const text = nodes
      .map((node) => node.textContent ?? '')
      .join('')
      .replace(/ /g, ' ')
      .replace(ZERO_WIDTH, '')
    const lineBreaks = nodes.reduce(
      (total, node) =>
        total +
        (node instanceof Element
          ? node.tagName === 'BR'
            ? 1
            : node.querySelectorAll('br').length
          : 0),
      0,
    )
    return {text, softBreaks: text === '' ? 0 : lineBreaks}
  })
}

/**
 * Resolves `true` once the field's subtree has been still for three frames, `false` at the deadline.
 */
function waitUntilQuiet(field: HTMLElement) {
  return new Promise<boolean>((resolve) => {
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
      if (quietFrames >= 3) {
        observer.disconnect()
        resolve(true)
      } else if (performance.now() > deadline) {
        observer.disconnect()
        resolve(false)
      } else {
        requestAnimationFrame(frame)
      }
    }
    requestAnimationFrame(frame)
  })
}

function isJsonObject(value: Json): value is {readonly [key: string]: Json} {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseConfig(args: Json): Config {
  if (
    !isJsonObject(args) ||
    (args.mount !== 'editor' && args.mount !== 'control') ||
    typeof args.text !== 'string' ||
    typeof args.decorate !== 'string' ||
    typeof args.customStrong !== 'boolean'
  ) {
    throw new Error('configure needs {mount, text, decorate, customStrong}')
  }
  return {
    mount: args.mount,
    text: args.text,
    decorate: args.decorate,
    customStrong: args.customStrong,
  }
}

function parseRemote(args: Json): {
  operation: 'none' | 'mark' | 'insert'
  text: string
  place: RemotePlace
} {
  if (
    !isJsonObject(args) ||
    (args.operation !== 'none' &&
      args.operation !== 'mark' &&
      args.operation !== 'insert')
  ) {
    throw new Error("remote needs {operation: 'none' | 'mark' | 'insert'}")
  }
  return {
    operation: args.operation,
    text: typeof args.text === 'string' ? args.text : '',
    place: args.place === 'start' ? 'start' : 'composition',
  }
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
