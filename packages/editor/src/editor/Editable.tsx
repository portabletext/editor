import type {PortableTextSpan} from '@portabletext/schema'
import {useActorRef, useSelector} from '@xstate/react'
import {
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  type ClipboardEvent,
  type ClipboardEventHandler,
  type FocusEventHandler,
  type KeyboardEvent,
  type TextareaHTMLAttributes,
} from 'react'
import {DOMEditor} from '../engine/dom/plugin/dom-editor'
import {IS_IOS} from '../engine/dom/utils/environment'
import {start} from '../engine/editor/start'
import {
  Editable as EngineEditable,
  type RenderElementProps,
  type RenderLeafProps,
} from '../engine/react/components/editable'
import {useEngine} from '../engine/react/hooks/use-engine'
import {attachRef} from '../engine/react/utils/attach-ref'
import {resolveSelection} from '../internal-utils/apply-selection'
import {debug} from '../internal-utils/debug'
import {getEventPosition} from '../internal-utils/event-position'
import {safeStringify} from '../internal-utils/safe-json'
import {getDragSelection} from '../selectors/drag-selection'
import type {
  EditorSelection,
  OnCopyFn,
  OnPasteFn,
  RangeDecoration,
  RenderPlaceholderFunction,
  ScrollSelectionIntoViewFunction,
} from '../types/editor'
import type {HotkeyOptions} from '../types/options'
import {isEmptyTextBlock} from '../utils'
import {EditorActorContext} from './editor-actor-context'
import {performHotkey} from './perform-hotkey'
import {RangeDecorationsActorContext} from './range-decorations-actor-context'
import type {LeafRangeDecoration} from './range-decorations-machine'
import {RelayContext} from './relay-context'
import {RenderElement} from './render.element'
import {RenderLeaf} from './render.leaf'
import {RenderText, type RenderTextProps} from './render.text'
import {SelectionStateProvider} from './selection-state-context'
import {usePortableTextEditor} from './usePortableTextEditor'
import {validateSelectionMachine} from './validate-selection-machine'

/**
 * @public
 */
export type PortableTextEditableProps = Omit<
  TextareaHTMLAttributes<HTMLDivElement>,
  'onPaste' | 'onCopy' | 'onCut' | 'onBeforeInput'
> & {
  ref?: React.Ref<HTMLDivElement>
  /**
   * @deprecated Register a `keyboard.keydown` Behavior instead. Custom hotkeys
   * can use any Behavior actions.
   *
   * @example
   * ```tsx
   * import {defineBehavior, raise} from '@portabletext/editor/behaviors'
   * import {BehaviorPlugin} from '@portabletext/editor/plugins'
   * import {createKeyboardShortcut} from '@portabletext/keyboard-shortcuts'
   *
   * const highlightShortcut = createKeyboardShortcut({
   *   default: [{key: 'H', ctrl: true, shift: true}],
   *   apple: [{key: 'H', meta: true, shift: true}],
   * })
   *
   * // Requires a 'highlight' decorator in the schema
   * const toggleHighlight = defineBehavior({
   *   on: 'keyboard.keydown',
   *   guard: ({event}) => highlightShortcut.guard(event.originEvent),
   *   actions: [() => [raise({type: 'decorator.toggle', decorator: 'highlight'})]],
   * })
   *
   * const plugin = <BehaviorPlugin behaviors={[toggleHighlight]} />
   * ```
   */
  hotkeys?: HotkeyOptions
  /**
   * @deprecated Register a Behavior on the event you want to intercept, such as
   * `insert.text`, `delete.backward` or `clipboard.paste`, or listen for
   * `beforeinput` on a parent element in the capture phase.
   *
   * @example
   * ```tsx
   * import {defineBehavior} from '@portabletext/editor/behaviors'
   * import {BehaviorPlugin} from '@portabletext/editor/plugins'
   *
   * // Typing '#' does nothing
   * const ignoreHash = defineBehavior({
   *   on: 'insert.text',
   *   guard: ({event}) => event.text === '#',
   *   actions: [],
   * })
   *
   * const plugin = <BehaviorPlugin behaviors={[ignoreHash]} />
   * ```
   */
  onBeforeInput?: (event: InputEvent) => void
  /**
   * @deprecated Register a `clipboard.paste` Behavior instead. For asynchronous
   * work, use `effect(async ({send}) => { ...; send({type: 'insert.blocks', ...}) })`.
   * To observe a paste and let it continue, return both `effect(...)` and
   * `forward(event)`.
   *
   * @example
   * ```tsx
   * import {defineBehavior, raise} from '@portabletext/editor/behaviors'
   * import {BehaviorPlugin} from '@portabletext/editor/plugins'
   *
   * const insertPastedBlocks = defineBehavior({
   *   on: 'clipboard.paste',
   *   guard: ({event}) => {
   *     const data = event.originEvent.dataTransfer.getData('application/x-my-app')
   *     return data ? {blocks: JSON.parse(data)} : false
   *   },
   *   actions: [
   *     (_, {blocks}) => [
   *       raise({type: 'insert.blocks', blocks, placement: 'auto'}),
   *     ],
   *   ],
   * })
   *
   * const plugin = <BehaviorPlugin behaviors={[insertPastedBlocks]} />
   * ```
   */
  onPaste?: OnPasteFn
  /**
   * @deprecated Register a `clipboard.copy` Behavior instead. Calling
   * `forward(event)` keeps the editor's own copy, while leaving it out replaces it.
   *
   * @example
   * ```tsx
   * import {defineBehavior, effect, forward} from '@portabletext/editor/behaviors'
   * import {BehaviorPlugin} from '@portabletext/editor/plugins'
   * import {getSelectedValue, isSelectionExpanded} from '@portabletext/editor/selectors'
   *
   * const copyWithAppData = defineBehavior({
   *   on: 'clipboard.copy',
   *   guard: ({snapshot}) => isSelectionExpanded(snapshot),
   *   actions: [
   *     ({event, snapshot}) => [
   *       effect(() => {
   *         event.originEvent.dataTransfer.setData(
   *           'application/x-my-app',
   *           JSON.stringify(getSelectedValue(snapshot)),
   *         )
   *       }),
   *       forward(event),
   *     ],
   *   ],
   * })
   *
   * const plugin = <BehaviorPlugin behaviors={[copyWithAppData]} />
   * ```
   */
  onCopy?: OnCopyFn
  /**
   * @deprecated Register a `clipboard.cut` Behavior instead. Calling
   * `forward(event)` keeps the editor's own cut, while leaving it out replaces it.
   *
   * @example
   * ```tsx
   * import {defineBehavior, effect, forward} from '@portabletext/editor/behaviors'
   * import {BehaviorPlugin} from '@portabletext/editor/plugins'
   * import {getSelectedValue, isSelectionExpanded} from '@portabletext/editor/selectors'
   *
   * const cutWithAppData = defineBehavior({
   *   on: 'clipboard.cut',
   *   guard: ({snapshot}) => isSelectionExpanded(snapshot),
   *   actions: [
   *     ({event, snapshot}) => [
   *       effect(() => {
   *         event.originEvent.dataTransfer.setData(
   *           'application/x-my-app',
   *           JSON.stringify(getSelectedValue(snapshot)),
   *         )
   *       }),
   *       forward(event),
   *     ],
   *   ],
   * })
   *
   * const plugin = <BehaviorPlugin behaviors={[cutWithAppData]} />
   * ```
   */
  onCut?: ClipboardEventHandler<HTMLDivElement> | undefined
  rangeDecorations?: RangeDecoration[]
  renderPlaceholder?: RenderPlaceholderFunction
  scrollSelectionIntoView?: ScrollSelectionIntoViewFunction
  /**
   * @deprecated Select on `ready` instead: send a `select` event when the
   * editor emits `ready`. Render the component inside `EditorProvider` together
   * with the editor, because a listener added after `ready` never runs. To
   * change the selection later, send `select` directly.
   *
   * @example
   * ```tsx
   * import {useEditor, type EditorSelection} from '@portabletext/editor'
   * import {useEffect} from 'react'
   *
   * function InitialSelectionPlugin(props: {selection: EditorSelection}) {
   *   const editor = useEditor()
   *
   *   useEffect(() => {
   *     const subscription = editor.on('ready', () => {
   *       editor.send({type: 'select', at: props.selection})
   *     })
   *
   *     return () => {
   *       subscription.unsubscribe()
   *     }
   *   }, [editor, props.selection])
   *
   *   return null
   * }
   * ```
   */
  selection?: EditorSelection
  spellCheck?: boolean
}

/**
 * @public
 *
 *
 * The core component that renders the editor. Must be placed within the {@link EditorProvider} component.
 *
 * @example
 * ```tsx
 * import { PortableTextEditable, EditorProvider, defineSchema } from '@portabletext/editor'
 *
 * const schemaDefinition = defineSchema({})
 *
 * function MyComponent() {
 *  return (
 *   <EditorProvider initialConfig={{schemaDefinition}}>
 *    <PortableTextEditable />
 *  </EditorProvider>
 *  )
 * }
 * ```
 * @group Components
 */
export const PortableTextEditable = forwardRef<
  Omit<HTMLDivElement, 'as' | 'onPaste' | 'onBeforeInput'>,
  PortableTextEditableProps
>(function PortableTextEditable(props, forwardedRef) {
  const {
    hotkeys,
    onBlur,
    onFocus,
    onBeforeInput,
    onPaste,
    onCopy,
    onCut,
    onClick,
    onDragStart,
    onDrag,
    onDragEnd,
    onDragEnter,
    onDragOver,
    onDrop,
    onDragLeave,
    rangeDecorations,
    renderPlaceholder,
    selection: propsSelection,
    scrollSelectionIntoView,
    ...restProps
  } = props

  const portableTextEditor = usePortableTextEditor()

  const editorActor = useContext(EditorActorContext)
  const relay = useContext(RelayContext)
  const editorEngine = useEngine()
  const schema = editorEngine.snapshot.context.schema
  const readOnly = useSelector(editorActor, (s) =>
    s.matches({'edit mode': 'read only'}),
  )
  const validateSelectionActor = useActorRef(validateSelectionMachine, {
    input: {
      editorEngine,
    },
  })

  const rangeDecorationsActor = useContext(RangeDecorationsActorContext)
  // The machine reconciles sources by `sourceKey`; a per-render value
  // would remove and re-add the source on every render.
  const rangeDecorationsSourceKey = useId()
  const decorate = useSelector(
    rangeDecorationsActor,
    (s) => s.context.decorate?.fn,
  )

  useEffect(() => {
    if (readOnly) {
      // Keydowns while read-only never reach the editor, so the remembered
      // key would be stale when editing resumes.
      forgetPreviousKeyDown(editorEngine)
    }
  }, [readOnly, editorEngine])

  useEffect(() => {
    rangeDecorationsActor.send({
      type: 'source updated',
      sourceKey: rangeDecorationsSourceKey,
      kind: 'prop',
      rangeDecorations: rangeDecorations ?? [],
    })
  }, [rangeDecorationsActor, rangeDecorationsSourceKey, rangeDecorations])

  useEffect(() => {
    return () => {
      rangeDecorationsActor.send({
        type: 'source removed',
        sourceKey: rangeDecorationsSourceKey,
      })
    }
  }, [rangeDecorationsActor, rangeDecorationsSourceKey])

  const renderElement = useCallback(
    (eProps: RenderElementProps) => (
      <RenderElement {...eProps} readOnly={readOnly} schema={schema} />
    ),
    [schema, readOnly],
  )

  const renderLeaf = useCallback(
    (
      leafProps: RenderLeafProps & {
        leaf: PortableTextSpan & {
          placeholder?: boolean
          rangeDecorations?: Array<LeafRangeDecoration>
        }
      },
    ) => (
      <RenderLeaf
        {...leafProps}
        readOnly={readOnly}
        renderPlaceholder={renderPlaceholder}
        schema={schema}
      />
    ),
    [readOnly, renderPlaceholder, schema],
  )

  const renderText = useCallback(
    (props: RenderTextProps) => <RenderText {...props} />,
    [],
  )

  const restoreSelectionFromProps = useCallback(() => {
    if (propsSelection) {
      if (debug.selection.enabled) {
        debug.selection(`Selection from props ${safeStringify(propsSelection)}`)
      }
      const resolvedSelection = resolveSelection(editorEngine, propsSelection)
      if (resolvedSelection) {
        if (debug.selection.enabled) {
          debug.selection(
            `Resolved selection from props ${safeStringify(resolvedSelection)}`,
          )
        }
        editorEngine.select(resolvedSelection)
        // Output selection here in those cases where the editor selection was the same, and there are no set.selection operations made.
        // The selection is usually automatically emitted by the withPortableTextSelections plugin whenever there is a set.selection operation applied.
        if (!editorEngine.operations.some((o) => o.type === 'set.selection')) {
          editorActor.send({
            type: 'update selection',
            selection: resolvedSelection,
          })
        }
        editorEngine.onChange()
      }
    }
  }, [editorActor, propsSelection, editorEngine])

  // Restore selection from props when the editor has been initialized properly with it's value
  useEffect(() => {
    const onReady = editorActor.on('ready', () => {
      restoreSelectionFromProps()
    })

    return () => {
      onReady.unsubscribe()
    }
  }, [editorActor, restoreSelectionFromProps])

  // Restore selection from props when it changes
  useEffect(() => {
    if (propsSelection) {
      restoreSelectionFromProps()
    }
  }, [propsSelection, restoreSelectionFromProps])

  // Handle from props onCopy function
  const handleCopy = useCallback(
    (event: ClipboardEvent<HTMLDivElement>): void | DOMEditor => {
      if (!DOMEditor.hasSelectableTarget(editorEngine, event.target)) {
        return
      }

      if (onCopy) {
        const result = onCopy(event)
        // CopyFn may return something to avoid doing default stuff
        if (result !== undefined) {
          event.preventDefault()
        }
      } else if (event.nativeEvent.clipboardData) {
        // Prevent the engine from handling the event
        event.stopPropagation()
        event.preventDefault()

        const selection = editorEngine.snapshot.context.selection ?? undefined
        const position = selection ? {selection} : undefined

        if (!position) {
          console.warn('Could not find position for copy event')
          return
        }

        editorActor.send({
          type: 'behavior event',
          behaviorEvent: {
            type: 'clipboard.copy',
            originEvent: {
              dataTransfer: event.nativeEvent.clipboardData,
            },
            position,
          },
          editor: editorEngine,
          nativeEvent: event,
        })
      }
    },
    [onCopy, editorActor, editorEngine],
  )

  const handleCut = useCallback(
    (event: ClipboardEvent<HTMLDivElement>) => {
      if (!DOMEditor.hasSelectableTarget(editorEngine, event.target)) {
        return
      }

      if (onCut) {
        const result = onCut(event)
        // CutFn may return something to avoid doing default stuff
        if (result !== undefined) {
          event.preventDefault()
        }
      } else if (event.nativeEvent.clipboardData) {
        // Prevent the engine from handling the event
        event.stopPropagation()
        event.preventDefault()

        const selection = editorEngine.snapshot.context.selection
        const position = selection ? {selection} : undefined

        if (!position) {
          console.warn('Could not find position for cut event')
          return
        }

        editorActor.send({
          type: 'behavior event',
          behaviorEvent: {
            type: 'clipboard.cut',
            originEvent: {
              dataTransfer: event.nativeEvent.clipboardData,
            },
            position,
          },
          editor: editorEngine,
          nativeEvent: event,
        })
      }
    },
    [onCut, editorActor, editorEngine],
  )

  // Handle incoming pasting events in the editor
  const handlePaste = useCallback(
    (event: ClipboardEvent<HTMLDivElement>): Promise<void> | void => {
      const value = editorEngine.snapshot.context.value
      const ptRange = editorEngine.snapshot.context.selection
      const path = ptRange?.focus.path || []
      const onPasteResult = onPaste?.({
        event,
        value,
        path,
        schemaTypes: portableTextEditor.schemaTypes,
      })

      if (onPasteResult || !editorEngine.snapshot.context.selection) {
        event.preventDefault()

        // Resolve it as promise (can be either async promise or sync return value)
        Promise.resolve(onPasteResult)
          .then((result) => {
            debug.behaviors(
              'Custom paste function from client resolved',
              result,
            )

            if (!result || !result.insert) {
              debug.behaviors(
                'No result from custom paste handler, pasting normally',
              )

              const selection = editorEngine.snapshot.context.selection
              const position = selection ? {selection} : undefined

              if (!position) {
                console.warn('Could not find position for paste event')
                return
              }

              editorActor.send({
                type: 'behavior event',
                behaviorEvent: {
                  type: 'clipboard.paste',
                  originEvent: {
                    dataTransfer: event.clipboardData,
                  },
                  position,
                },
                editor: editorEngine,
                nativeEvent: event,
              })
            } else if (result.insert) {
              editorActor.send({
                type: 'behavior event',
                behaviorEvent: {
                  type: 'insert.blocks',
                  blocks: result.insert,
                  placement: 'auto',
                },
                editor: editorEngine,
              })
            } else {
              console.warn(
                'Your onPaste function returned something unexpected:',
                result,
              )
            }
          })
          .catch((error) => {
            console.warn(error)

            return error
          })
      } else if (event.nativeEvent.clipboardData) {
        // Prevent the engine from handling the event
        event.preventDefault()
        event.stopPropagation()

        const selection = editorEngine.snapshot.context.selection
        const position = selection ? {selection} : undefined

        if (!position) {
          console.warn('Could not find position for paste event')
          return
        }

        editorActor.send({
          type: 'behavior event',
          behaviorEvent: {
            type: 'clipboard.paste',
            originEvent: {
              dataTransfer: event.nativeEvent.clipboardData,
            },
            position,
          },
          editor: editorEngine,
          nativeEvent: event,
        })
      }

      debug.behaviors('No result from custom paste handler, pasting normally')
    },
    [editorActor, onPaste, portableTextEditor, editorEngine],
  )

  const handleOnFocus: FocusEventHandler<HTMLDivElement> = useCallback(
    (event) => {
      if (onFocus) {
        onFocus(event)
      }

      if (!event.isDefaultPrevented()) {
        relay.send({type: 'focused', event})

        if (
          !editorEngine.snapshot.context.selection &&
          editorEngine.snapshot.context.value.length === 1 &&
          isEmptyTextBlock(
            editorEngine.snapshot.context,
            editorEngine.snapshot.context.value.at(0),
          )
        ) {
          editorEngine.select(start(editorEngine, []))
          editorEngine.onChange()
        }
      }
    },
    [onFocus, relay, editorEngine],
  )

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
      if (onClick) {
        onClick(event)
      }

      if (event.isDefaultPrevented() || event.isPropagationStopped()) {
        return
      }

      const position = getEventPosition({
        editorActor,
        editorEngine,
        event: event.nativeEvent,
      })

      if (position) {
        editorActor.send({
          type: 'behavior event',
          behaviorEvent: {
            type: 'mouse.click',
            position,
          },
          editor: editorEngine,
          nativeEvent: event,
        })
      }
    },
    [onClick, editorActor, editorEngine],
  )

  const handleOnBlur: FocusEventHandler<HTMLDivElement> = useCallback(
    (event) => {
      forgetPreviousKeyDown(editorEngine)

      if (onBlur) {
        onBlur(event)
      }
      if (!event.isPropagationStopped()) {
        relay.send({type: 'blurred', event})
      }
    },
    [relay, onBlur, editorEngine],
  )

  const handleOnBeforeInput = useCallback(
    (event: InputEvent) => {
      if (onBeforeInput) {
        onBeforeInput(event)
      }
    },
    [onBeforeInput],
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const shiftKey = recordKeyDown(editorEngine, event)

      if (props.onKeyDown) {
        props.onKeyDown(event)
      }

      if (!event.isDefaultPrevented()) {
        performHotkey({
          editorActor,
          editor: editorEngine,
          portableTextEditor,
          hotkeys: hotkeys ?? {},
          event,
          shiftKey,
        })
      }

      if (!event.isDefaultPrevented()) {
        editorActor.send({
          type: 'behavior event',
          behaviorEvent: {
            type: 'keyboard.keydown',
            originEvent: {
              key: event.key,
              code: event.code,
              altKey: event.altKey,
              ctrlKey: event.ctrlKey,
              metaKey: event.metaKey,
              shiftKey,
            },
          },
          editor: editorEngine,
          nativeEvent: event,
        })
      }
    },
    [props, hotkeys, editorActor, portableTextEditor, editorEngine],
  )

  const handleKeyUp = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (props.onKeyUp) {
        props.onKeyUp(event)
      }
      if (!event.isDefaultPrevented()) {
        editorActor.send({
          type: 'behavior event',
          behaviorEvent: {
            type: 'keyboard.keyup',
            originEvent: {
              key: event.key,
              code: event.code,
              altKey: event.altKey,
              ctrlKey: event.ctrlKey,
              metaKey: event.metaKey,
              shiftKey: event.shiftKey,
            },
          },
          editor: editorEngine,
          nativeEvent: event,
        })
      }
    },
    [props, editorActor, editorEngine],
  )

  const scrollSelectionIntoViewToEngine = useMemo(() => {
    // Use the engine's default scroll-into-view
    if (scrollSelectionIntoView === undefined) {
      return undefined
    }
    // Disable scroll into view totally
    if (scrollSelectionIntoView === null) {
      return noop
    }
    // Translate PortableTextEditor prop fn to an engine plugin fn
    return (_editor: DOMEditor, domRange: Range) => {
      scrollSelectionIntoView(portableTextEditor, domRange)
    }
  }, [portableTextEditor, scrollSelectionIntoView])

  useEffect(() => {
    const window = DOMEditor.getWindow(editorEngine)

    const onDragEnd = () => {
      editorActor.send({type: 'dragend'})
    }
    const onDrop = () => {
      editorActor.send({type: 'drop'})
    }

    window.document.addEventListener('dragend', onDragEnd)
    window.document.addEventListener('drop', onDrop)

    return () => {
      window.document.removeEventListener('dragend', onDragEnd)
      window.document.removeEventListener('drop', onDrop)
    }
  }, [editorEngine, editorActor])

  const handleDragStart = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (readOnly || !DOMEditor.hasTarget(editorEngine, event.target)) {
        return
      }

      onDragStart?.(event)

      if (event.isDefaultPrevented() || event.isPropagationStopped()) {
        return
      }

      const position = getEventPosition({
        editorActor,
        editorEngine,
        event: event.nativeEvent,
      })

      if (!position) {
        console.warn('Could not find position for dragstart event')
        return
      }

      // The drag-position selection from `getEventPosition` reflects where
      // the pointer is. When the user has an expanded model selection that
      // covers the drag point, the drag should carry the whole model
      // selection - the drag image already shows it. Widen here so the
      // captured drag origin and the forwarded event agree on the source.
      const dragPosition = {
        ...position,
        selection: getDragSelection({
          snapshot: editorEngine.snapshot,
          eventSelection: position.selection,
        }),
      }

      editorActor.send({
        type: 'dragstart',
        origin: dragPosition,
      })

      editorActor.send({
        type: 'behavior event',
        behaviorEvent: {
          type: 'drag.dragstart',
          originEvent: {
            clientX: event.clientX,
            clientY: event.clientY,
            dataTransfer: event.dataTransfer,
          },
          position: dragPosition,
        },
        editor: editorEngine,
      })
    },
    [readOnly, onDragStart, editorActor, editorEngine],
  )

  const handleDrag = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      onDrag?.(event)

      if (event.isDefaultPrevented() || event.isPropagationStopped()) {
        return
      }

      // The forwarded `drag.drag` event carries no position, so resolving
      // one (a caret hit-test plus block rect reads) is wasted work on an
      // event the browser fires continuously on the drag source. A
      // containment check is all the guard needs.
      if (
        editorActor.getSnapshot().matches({setup: 'setting up'}) ||
        !DOMEditor.hasTarget(editorEngine, event.target)
      ) {
        return
      }

      editorActor.send({
        type: 'behavior event',
        behaviorEvent: {
          type: 'drag.drag',
          originEvent: {
            dataTransfer: event.dataTransfer,
          },
        },
        editor: editorEngine,
      })
    },
    [onDrag, editorActor, editorEngine],
  )

  const handleDragEnd = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      onDragEnd?.(event)

      if (event.isDefaultPrevented() || event.isPropagationStopped()) {
        return
      }

      editorActor.send({
        type: 'behavior event',
        behaviorEvent: {
          type: 'drag.dragend',
          originEvent: {
            dataTransfer: event.dataTransfer,
          },
        },
        editor: editorEngine,
      })
    },
    [onDragEnd, editorActor, editorEngine],
  )

  const handleDragEnter = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      onDragEnter?.(event)

      if (event.isDefaultPrevented() || event.isPropagationStopped()) {
        return
      }

      const position = getEventPosition({
        editorActor,
        editorEngine,
        event: event.nativeEvent,
      })

      if (!position) {
        return
      }

      editorActor.send({
        type: 'behavior event',
        behaviorEvent: {
          type: 'drag.dragenter',
          originEvent: {
            dataTransfer: event.dataTransfer,
          },
          position,
        },
        editor: editorEngine,
      })
    },
    [onDragEnter, editorActor, editorEngine],
  )

  const handleDragOver = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      onDragOver?.(event)

      if (event.isDefaultPrevented() || event.isPropagationStopped()) {
        return
      }

      const position = getEventPosition({
        editorActor,
        editorEngine,
        event: event.nativeEvent,
      })

      if (!position) {
        return
      }

      editorActor.send({
        type: 'behavior event',
        behaviorEvent: {
          type: 'drag.dragover',
          originEvent: {
            dataTransfer: event.dataTransfer,
          },
          dragOrigin: editorActor.getSnapshot().context.internalDrag?.origin,
          position,
        },
        editor: editorEngine,
        nativeEvent: event,
      })
    },
    [onDragOver, editorActor, editorEngine],
  )

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      onDrop?.(event)

      if (event.isDefaultPrevented() || event.isPropagationStopped()) {
        return
      }

      const position = getEventPosition({
        editorActor,
        editorEngine,
        event: event.nativeEvent,
      })

      if (!position) {
        console.warn('Could not find position for drop event')
        return
      }

      editorActor.send({
        type: 'behavior event',
        behaviorEvent: {
          type: 'drag.drop',
          originEvent: {
            dataTransfer: event.dataTransfer,
          },
          dragOrigin: editorActor.getSnapshot().context.internalDrag?.origin,
          position,
        },
        editor: editorEngine,
        nativeEvent: event,
      })
    },
    [onDrop, editorActor, editorEngine],
  )

  const handleDragLeave = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      onDragLeave?.(event)

      if (event.isDefaultPrevented() || event.isPropagationStopped()) {
        return
      }

      // The forwarded `drag.dragleave` event carries no position either;
      // the same cheap guard as `drag.drag` applies. `dragleave` fires on
      // every element boundary inside the editor during a drag.
      if (
        editorActor.getSnapshot().matches({setup: 'setting up'}) ||
        !DOMEditor.hasTarget(editorEngine, event.target)
      ) {
        return
      }

      editorActor.send({
        type: 'behavior event',
        behaviorEvent: {
          type: 'drag.dragleave',
          originEvent: {
            dataTransfer: event.dataTransfer,
          },
        },
        editor: editorEngine,
      })
    },
    [onDragLeave, editorActor, editorEngine],
  )

  const callbackRef = useCallback(
    (editorElement: HTMLDivElement) => {
      const detachForwardedRef = attachRef(forwardedRef, editorElement)

      // Observe mutations (child list and subtree) to this component's DOM,
      // and make sure the editor selection is valid when that happens.
      const mutationObserver = new MutationObserver(() => {
        validateSelectionActor.send({
          type: 'validate selection',
          editorElement,
        })
      })

      mutationObserver.observe(editorElement, {
        childList: true,
        subtree: true,
      })

      return () => {
        mutationObserver.disconnect()
        detachForwardedRef()
      }
    },
    [forwardedRef, validateSelectionActor],
  )

  if (!portableTextEditor) {
    return null
  }

  return (
    <SelectionStateProvider>
      <EngineEditable
        {...restProps}
        ref={callbackRef}
        editorActor={editorActor}
        data-read-only={readOnly}
        autoFocus={false}
        decorate={decorate}
        onBlur={handleOnBlur}
        onCopy={handleCopy}
        onCut={handleCut}
        onClick={handleClick}
        onDOMBeforeInput={handleOnBeforeInput}
        onDragStart={handleDragStart}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onDragLeave={handleDragLeave}
        onFocus={handleOnFocus}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onPaste={handlePaste}
        readOnly={readOnly}
        renderElement={renderElement}
        renderLeaf={renderLeaf}
        renderText={renderText}
        scrollSelectionIntoView={scrollSelectionIntoViewToEngine}
      />
    </SelectionStateProvider>
  )
})

PortableTextEditable.displayName = 'ForwardRef(PortableTextEditable)'

function recordKeyDown(
  editorEngine: {
    previousKeyDownKey: string | undefined
    heldReturnShifted: boolean | undefined
  },
  event: KeyboardEvent<HTMLDivElement>,
) {
  const previousKey = editorEngine.previousKeyDownKey
  editorEngine.previousKeyDownKey = event.key

  if (IS_IOS && event.key === 'Enter') {
    // iOS reports Shift held on Return when it auto-capitalises, without a
    // Shift keydown. Only a Shift keydown right before Return is the user.
    // A held Return repeats with `previousKey` set to Return, so repeats
    // keep the decision made for the first Return of the run.
    if (event.repeat && editorEngine.heldReturnShifted !== undefined) {
      return editorEngine.heldReturnShifted
    }

    const shifted = event.shiftKey && previousKey === 'Shift'
    editorEngine.heldReturnShifted = shifted
    return shifted
  }

  editorEngine.heldReturnShifted = undefined

  return event.shiftKey
}

function forgetPreviousKeyDown(editorEngine: {
  previousKeyDownKey: string | undefined
  heldReturnShifted: boolean | undefined
}) {
  editorEngine.previousKeyDownKey = undefined
  editorEngine.heldReturnShifted = undefined
}

function noop() {
  return undefined
}
