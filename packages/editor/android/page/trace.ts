/**
 * SPIKE: records what the keyboard does to the DOM for the first few
 * keystrokes, so a device run can show whether the node the IME composes in
 * survives the edit. Enabled with `trace=1`; without it `startTrace` returns
 * `undefined` and nothing is observed.
 */

type NodeRef = {
  /** Stable per-node id from a `WeakMap` counter, so the same node reads the same across entries. */
  id: string
  path: string
}

type NodeDescription = NodeRef & {
  text?: string
  connected: boolean
}

type PointDescription = NodeRef & {
  offset: number
}

type TraceEntry =
  | {
      t: number
      kind: 'beforeinput'
      inputType: string
      data: string | null
      isComposing: boolean
      targetRanges: Array<{
        start: PointDescription
        end: PointDescription
      }>
    }
  | {
      t: number
      kind: 'input'
      inputType: string
      data: string | null
      isComposing: boolean
    }
  | {
      t: number
      kind: 'compositionstart' | 'compositionupdate' | 'compositionend'
      data: string
    }
  | {
      t: number
      kind: 'selectionchange'
      anchor: PointDescription | null
      focus: PointDescription | null
    }
  | {
      t: number
      kind: 'childList'
      target: NodeRef
      added: Array<NodeDescription>
      removed: Array<NodeDescription>
    }
  | {
      t: number
      kind: 'characterData'
      target: NodeRef
      oldValue: string | null
      newValue: string | null
    }

export type Trace = {
  /** Every entry in the order it was observed, capped by `inputEvents` and `MAX_ENTRIES`. */
  entries: Array<TraceEntry>
  /**
   * Each node the keyboard named in a `beforeinput` target range or a selection,
   * resolved when the state is read: `connected` is false once it left the
   * document, which is the slot-swap signature.
   */
  watched: Array<NodeDescription>
  /** Entries dropped after the cap, so a truncated trace is never read as a complete one. */
  dropped: number
  /** The editable's HTML when the state is read. */
  html: string
  /** How many `beforeinput` events were recorded before the budget stopped the trace. */
  recordedInputEvents: number
}

const MAX_ENTRIES = 800

/**
 * Start recording. Returns a reader for `recordInput`'s `getState`, or
 * `undefined` when the page was not opened with `trace=1`.
 */
export function startTrace(options: {
  enabled: boolean
  editable: HTMLElement
  /**
   * How many `beforeinput` events to record. Gboard fires one per letter of a
   * composition and more for the commit, so this is not a count of keystrokes.
   */
  inputEvents: number
}): (() => Trace) | undefined {
  if (!options.enabled) {
    return undefined
  }

  const ids = new WeakMap<Node, string>()
  let nextId = 1
  const entries: Array<TraceEntry> = []
  const watched: Array<Node> = []
  let dropped = 0
  let beforeinputCount = 0
  let stopped = false
  const start = performance.now()

  const now = () => Math.round((performance.now() - start) * 10) / 10

  const idOf = (node: Node) => {
    const existing = ids.get(node)
    if (existing !== undefined) {
      return existing
    }
    const id = `n${nextId}`
    nextId += 1
    ids.set(node, id)
    return id
  }

  const describePath = (node: Node): string => {
    const steps: Array<string> = []
    let current: Node | null = node
    while (current) {
      if (current === options.editable) {
        steps.unshift('editable')
        break
      }
      steps.unshift(describeStep(current))
      current = current.parentNode
    }
    if (!current) {
      steps.unshift('detached')
    }
    return steps.join(' > ')
  }

  const nodeRef = (node: Node): NodeRef => ({
    id: idOf(node),
    path: describePath(node),
  })

  const describeNode = (node: Node): NodeDescription => {
    const base: NodeDescription = {
      ...nodeRef(node),
      connected: node.isConnected,
    }
    const text = node.nodeType === Node.TEXT_NODE ? node.nodeValue : null
    return text === null ? base : {...base, text: readable(text)}
  }

  const describePoint = (node: Node, offset: number): PointDescription => {
    watch(node)
    return {...nodeRef(node), offset}
  }

  const watch = (node: Node) => {
    if (!watched.includes(node)) {
      watched.push(node)
    }
  }

  const push = (entry: TraceEntry) => {
    if (stopped) {
      return
    }
    if (entries.length >= MAX_ENTRIES) {
      dropped += 1
      return
    }
    entries.push(entry)
  }

  const observer = new MutationObserver((records) => {
    // Every record of a batch shares the callback's time; the microtask runs
    // after the whole native edit, so the order within a batch is the DOM's,
    // not the clock's.
    const t = now()
    for (const record of records) {
      if (record.type === 'childList') {
        push({
          t,
          kind: 'childList',
          target: nodeRef(record.target),
          added: Array.from(record.addedNodes, describeNode),
          removed: Array.from(record.removedNodes, describeNode),
        })
      } else if (record.type === 'characterData') {
        push({
          t,
          kind: 'characterData',
          target: nodeRef(record.target),
          oldValue: record.oldValue === null ? null : readable(record.oldValue),
          newValue:
            record.target.nodeValue === null
              ? null
              : readable(record.target.nodeValue),
        })
      }
    }
  })

  observer.observe(options.editable, {
    subtree: true,
    childList: true,
    characterData: true,
    characterDataOldValue: true,
  })

  // Capture phase, so the entry is recorded before the editor's own handler
  // runs and before it can call `preventDefault` or rewrite the DOM.
  options.editable.addEventListener(
    'beforeinput',
    (event) => {
      if (stopped) {
        return
      }
      if (beforeinputCount >= options.inputEvents) {
        // Stop as the next keystroke starts, not as this one is handled: the
        // mutations and the `input` of the last traced keystroke arrive after
        // its `beforeinput`, and are all in before the keyboard sends another.
        stopped = true
        observer.disconnect()
        return
      }
      beforeinputCount += 1
      const ranges =
        typeof event.getTargetRanges === 'function'
          ? event.getTargetRanges()
          : []
      push({
        t: now(),
        kind: 'beforeinput',
        inputType: event.inputType,
        data: event.data,
        isComposing: event.isComposing,
        targetRanges: ranges.map((range) => ({
          start: describePoint(range.startContainer, range.startOffset),
          end: describePoint(range.endContainer, range.endOffset),
        })),
      })
    },
    true,
  )

  options.editable.addEventListener(
    'input',
    (event) => {
      const inputEvent = event as InputEvent
      push({
        t: now(),
        kind: 'input',
        inputType: inputEvent.inputType,
        data: inputEvent.data,
        isComposing: inputEvent.isComposing,
      })
    },
    true,
  )

  for (const kind of [
    'compositionstart',
    'compositionupdate',
    'compositionend',
  ] as const) {
    options.editable.addEventListener(
      kind,
      (event) => {
        push({t: now(), kind, data: (event as CompositionEvent).data})
      },
      true,
    )
  }

  document.addEventListener('selectionchange', () => {
    if (stopped) {
      return
    }
    const selection = document.getSelection()
    push({
      t: now(),
      kind: 'selectionchange',
      anchor:
        selection && selection.anchorNode
          ? describePoint(selection.anchorNode, selection.anchorOffset)
          : null,
      focus:
        selection && selection.focusNode
          ? describePoint(selection.focusNode, selection.focusOffset)
          : null,
    })
  })

  return () => ({
    entries,
    watched: watched.map(describeNode),
    dropped,
    html: options.editable.innerHTML,
    recordedInputEvents: beforeinputCount,
  })
}

function describeStep(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return `#text"${readable(node.nodeValue ?? '')}"`
  }
  if (!(node instanceof Element)) {
    return node.nodeName.toLowerCase()
  }
  const attributes = Array.from(node.attributes)
    .filter((attribute) => attribute.name.startsWith('data-pt-'))
    .map((attribute) =>
      attribute.value === ''
        ? `[${attribute.name}]`
        : `[${attribute.name}="${attribute.value}"]`,
    )
    .join('')
  return `${node.nodeName.toLowerCase()}${attributes}`
}

/** Makes the zero-width characters that matter here visible in the trace. */
function readable(text: string): string {
  return text.replaceAll('﻿', '<FEFF>').replaceAll('​', '<200B>')
}
