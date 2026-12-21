import {getSubSchema} from '@portabletext/schema'
import type {Converter} from '../converters/converter.types'
import {createEditorDom} from '../editor/editor-dom'
import type {EditorSchema} from '../editor/editor-schema'
import {createEditorSnapshot} from '../editor/editor-snapshot'
import {withPerformingBehaviorOperation} from '../engine-plugins/engine-plugin.performing-behavior-operation'
import {withoutNormalizingConditional} from '../engine-plugins/engine-plugin.without-normalizing-conditional'
import {pointEquals} from '../engine/point/point-equals'
import {isCollapsedRange} from '../engine/range/is-collapsed-range'
import {applyInsertNodeAtPath} from '../internal-utils/apply-insert-node'
import {createPlaceholderBlock} from '../internal-utils/create-placeholder-block'
import {debug} from '../internal-utils/debug'
import {resolveFieldPoint} from '../internal-utils/field-point'
import {safeStringify} from '../internal-utils/safe-json'
import {performOperation} from '../operations/operation.perform'
import {resolveContainerAt} from '../schema/resolve-container-at'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import {defaultKeyGenerator} from '../utils/key-generator'
import {abstractBehaviors} from './behavior.abstract'
import type {BehaviorAction} from './behavior.types.action'
import type {Behavior} from './behavior.types.behavior'
import {
  isAbstractBehaviorEvent,
  isCustomBehaviorEvent,
  isNativeBehaviorEvent,
  isSyntheticBehaviorEvent,
  type BehaviorEvent,
  type ExternalBehaviorEvent,
} from './behavior.types.event'
import {eventHasInvalidAddress} from './event-has-invalid-address'

function eventCategory(event: BehaviorEvent) {
  return isNativeBehaviorEvent(event)
    ? 'native'
    : isAbstractBehaviorEvent(event)
      ? 'synthetic'
      : isCustomBehaviorEvent(event)
        ? 'custom'
        : 'synthetic'
}

/**
 * Behaviors can `raise`/`forward`/`execute` events recursively. A Behavior
 * whose guard never flips false can therefore recurse until the call stack
 * overflows, which leaves the editor in a broken state. Exceeding this
 * depth means a cycle: drop the event loudly instead of overflowing.
 *
 * The value is bounded from two sides. It must exceed any legitimate
 * raise-within-raise nesting (the limit measures nesting, not sequential
 * fan-out; real Behavior stacks nest maybe 10-15 deep at the pathological
 * end). And it must stay far below genuine stack exhaustion, since every
 * nesting level costs dozens of real stack frames and browser stack
 * limits vary. That puts the workable window at roughly 50-500. The
 * failure modes are asymmetric: too low silently drops legitimate
 * events, too high only delays cycle detection by milliseconds, so when
 * in doubt, raise it.
 */
const maxEventDepth = 100

type PerformEventArgs = {
  mode: 'send' | 'raise' | 'execute' | 'forward'
  /**
   * Nesting depth of the Behavior event chain. External entry points pass
   * `0`; recursive `raise`/`forward`/`execute` sites pass `depth + 1`.
   * Required so a new recursive call site cannot silently reset the
   * chain and disable the cycle backstop.
   */
  depth: number
  behaviors: Array<Behavior>
  remainingEventBehaviors: Array<Behavior>
  event: BehaviorEvent
  editor: PortableTextEditorEngine
  converters: Array<Converter>
  keyGenerator: () => string
  readOnly: boolean
  schema: EditorSchema
  nativeEvent:
    | {
        preventDefault: () => void
      }
    | undefined
  sendBack: (
    event: {type: 'set drag ghost'; ghost: HTMLElement} | ExternalBehaviorEvent,
  ) => void
}

export function performEvent({
  mode,
  behaviors,
  remainingEventBehaviors,
  event,
  editor,
  converters,
  keyGenerator,
  readOnly,
  schema,
  nativeEvent,
  sendBack,
  depth,
}: PerformEventArgs) {
  if (eventHasInvalidAddress(editor.snapshot, event)) {
    return
  }

  if (depth > maxEventDepth) {
    console.error(
      new Error(
        `Performing "${event.type}" was aborted because the event chain exceeded a depth of ${maxEventDepth}. This usually means Behaviors keep raising events in a cycle.`,
      ),
    )
    return
  }

  if (mode === 'send' && !isNativeBehaviorEvent(event)) {
    editor.undoStepId = defaultKeyGenerator()
  }

  const createdParagraph = createFirstParagraph(editor, event)
  if (createdParagraph) {
    if (event.type === 'insert.text') {
      const {at: _at, offset: _offset, ...caretEvent} = event
      event = caretEvent
    } else if (
      event.type === 'decorator.toggle' ||
      event.type === 'decorator.add' ||
      event.type === 'insert.block' ||
      event.type === 'insert.blocks'
    ) {
      const {at: _at, ...caretEvent} = event
      event = caretEvent
    }
  }

  try {
    if (debug.behaviors.enabled) {
      debug.behaviors(
        `(${mode}:${eventCategory(event)})`,
        safeStringify(event, 2),
      )
    }

    const eventBehaviors = [
      ...remainingEventBehaviors,
      ...abstractBehaviors,
    ].filter((behavior) => {
      // Catches all events
      if (behavior.on === '*') {
        return true
      }

      const [listenedNamespace] =
        behavior.on.includes('*') && behavior.on.includes('.')
          ? behavior.on.split('.')
          : [undefined]
      const [eventNamespace] = event.type.includes('.')
        ? event.type.split('.')
        : [undefined]

      // Handles scenarios like a Behavior listening for `select.*` and the event
      // `select.block` is fired.
      if (
        listenedNamespace !== undefined &&
        eventNamespace !== undefined &&
        listenedNamespace === eventNamespace
      ) {
        return true
      }

      // Handles scenarios like a Behavior listening for `select.*` and the event
      // `select` is fired.
      if (
        listenedNamespace !== undefined &&
        eventNamespace === undefined &&
        listenedNamespace === event.type
      ) {
        return true
      }

      return behavior.on === event.type
    })

    if (eventBehaviors.length === 0 && isSyntheticBehaviorEvent(event)) {
      nativeEvent?.preventDefault()

      if (mode === 'send' && !createdParagraph) {
        editor.undoStepId = undefined
      }

      withPerformingBehaviorOperation(editor, () => {
        if (debug.operation.enabled) {
          debug.operation(safeStringify(event, 2))
        }

        performOperation({
          snapshot: editor.snapshot,
          operation: {
            ...event,
            editor,
          },
        })
      })

      if (mode === 'send') {
        editor.onChange()
      }

      return
    }

    const guardSnapshot = createEditorSnapshot({
      converters,
      editor,
      keyGenerator,
      readOnly,
      schema,
    })

    let nativeEventPrevented = false
    let defaultBehaviorOverwritten = false
    let eventBehaviorIndex = -1

    for (const eventBehavior of eventBehaviors) {
      eventBehaviorIndex++

      let shouldRun = false

      try {
        shouldRun =
          eventBehavior.guard === undefined ||
          eventBehavior.guard({
            snapshot: guardSnapshot,
            event,
            dom: createEditorDom(sendBack, editor),
          })
      } catch (error) {
        console.error(
          new Error(
            `Evaluating guard for "${event.type}" failed due to: ${error instanceof Error ? error.message : error}`,
          ),
        )
      }

      if (!shouldRun) {
        continue
      }

      // This Behavior now "owns" the event and we can consider the default
      // action prevented
      defaultBehaviorOverwritten = true

      nativeEventPrevented = true

      let actionSetIndex = -1

      for (const actionSet of eventBehavior.actions) {
        actionSetIndex++

        const actionsSnapshot =
          actionSetIndex === 0
            ? guardSnapshot
            : createEditorSnapshot({
                converters,
                editor,
                keyGenerator,
                readOnly,
                schema,
              })

        let actions: Array<BehaviorAction> = []

        try {
          actions = actionSet(
            {
              snapshot: actionsSnapshot,
              event,
              dom: createEditorDom(sendBack, editor),
            },
            shouldRun,
          )
        } catch (error) {
          console.error(
            new Error(
              `Evaluating actions for "${event.type}" failed due to: ${error instanceof Error ? error.message : error}`,
            ),
          )
        }

        if (actions.length === 0) {
          continue
        }

        nativeEventPrevented =
          actions.some(
            (action) => action.type === 'raise' || action.type === 'execute',
          ) || !actions.some((action) => action.type === 'forward')

        let undoStepCreated = false

        if (actionSetIndex > 0) {
          // Since there are multiple action sets
          editor.undoStepId = defaultKeyGenerator()

          undoStepCreated = true
        }

        if (
          !undoStepCreated &&
          // The paragraph was created under the current undo step, so the
          // first action set joins it.
          !(createdParagraph && actionSetIndex === 0) &&
          actions.some((action) => action.type === 'execute')
        ) {
          // Since at least one action is about to `execute` changes in the editor,
          // we set up a new undo step.
          // All actions performed recursively from now will be squashed into this
          // undo step
          editor.undoStepId = defaultKeyGenerator()

          undoStepCreated = true
        }

        const actionTypes = actions.map((action) => action.type)
        const uniqueActionTypes = new Set(actionTypes)

        // The set of actions are all `raise` actions
        const raiseGroup =
          actionTypes.length > 1 &&
          uniqueActionTypes.size === 1 &&
          uniqueActionTypes.has('raise')

        // The set of actions are all `execute` actions
        const executeGroup =
          actionTypes.length > 1 &&
          uniqueActionTypes.size === 1 &&
          uniqueActionTypes.has('execute')

        withoutNormalizingConditional(
          editor,
          () => raiseGroup || executeGroup,
          () => {
            for (const action of actions) {
              if (action.type === 'effect') {
                try {
                  action.effect({
                    send: sendBack,
                  })
                } catch (error) {
                  console.error(
                    new Error(
                      `Executing effect as a result of "${event.type}" failed due to: ${error instanceof Error ? error.message : error}`,
                    ),
                  )
                }

                continue
              }

              if (action.type === 'forward') {
                const remainingEventBehaviors = eventBehaviors.slice(
                  eventBehaviorIndex + 1,
                )

                performEvent({
                  mode: mode === 'execute' ? 'execute' : 'forward',
                  behaviors,
                  remainingEventBehaviors,
                  event: action.event,
                  editor,
                  converters,
                  keyGenerator,
                  readOnly,
                  schema,
                  nativeEvent,
                  sendBack,
                  depth: depth + 1,
                })

                continue
              }

              if (action.type === 'raise') {
                performEvent({
                  mode: mode === 'execute' ? 'execute' : 'raise',
                  behaviors,
                  remainingEventBehaviors:
                    mode === 'execute' ? remainingEventBehaviors : behaviors,
                  event: action.event,
                  editor,
                  converters,
                  keyGenerator,
                  readOnly,
                  schema,
                  nativeEvent,
                  sendBack,
                  depth: depth + 1,
                })

                continue
              }

              performEvent({
                mode: 'execute',
                behaviors,
                remainingEventBehaviors: [],
                event: action.event,
                editor,
                converters,
                keyGenerator,
                readOnly,
                schema,
                nativeEvent: undefined,
                sendBack,
                depth: depth + 1,
              })
            }
          },
        )

        if (undoStepCreated) {
          editor.undoStepId = undefined
        }
      }

      break
    }

    if (!defaultBehaviorOverwritten && isSyntheticBehaviorEvent(event)) {
      nativeEvent?.preventDefault()

      if (mode === 'send' && !createdParagraph) {
        editor.undoStepId = undefined
      }

      withPerformingBehaviorOperation(editor, () => {
        if (debug.operation.enabled) {
          debug.operation(safeStringify(event, 2))
        }

        performOperation({
          snapshot: editor.snapshot,
          operation: {
            ...event,
            editor,
          },
        })
      })

      if (mode === 'send') {
        editor.onChange()
      }
    } else if (nativeEventPrevented) {
      nativeEvent?.preventDefault()

      if (mode === 'send') {
        editor.onChange()
      }
    }
  } finally {
    if (mode === 'send' && createdParagraph) {
      // The paragraph's undo step must not stay open for the next event,
      // whichever way this call exits.
      editor.undoStepId = undefined
    }
  }
}

const writingEvents: ReadonlySet<BehaviorEvent['type']> = new Set([
  'insert.text',
  'insert.break',
  'insert.soft break',
  'insert.span',
  'insert.child',
  'insert.inline object',
  'insert.block',
  'insert.blocks',
  'decorator.toggle',
  'decorator.add',
  'style.toggle',
  'style.add',
  'list item.toggle',
  'list item.add',
])

function createFirstParagraph(
  editor: PortableTextEditorEngine,
  event: BehaviorEvent,
) {
  if (
    !writingEvents.has(event.type) ||
    (event.type === 'insert.text' && !event.text) ||
    ((event.type === 'insert.block' || event.type === 'insert.blocks') &&
      event.placement !== 'auto')
  ) {
    return false
  }

  const {snapshot} = editor
  const {selection, schema} = snapshot.context
  if (!selection || !isCollapsedRange(selection)) {
    return false
  }

  const point = resolveFieldPoint(snapshot, selection.focus)
  if (!point) {
    return false
  }

  let address
  if (event.type === 'insert.text') {
    if (event.at && event.offset !== undefined) {
      address = {path: event.at, offset: event.offset}
    }
  } else if (!isCustomBehaviorEvent(event) && 'at' in event && event.at) {
    if (Array.isArray(event.at) || !isCollapsedRange(event.at)) {
      return false
    }
    address = event.at.focus
  }
  if (address) {
    const target = resolveFieldPoint(snapshot, address)
    if (!target || !pointEquals(target, point)) {
      return false
    }
  }

  const container =
    point.path.length > 0 ? resolveContainerAt(snapshot, point.path) : undefined
  const field = container && 'field' in container ? container.field : undefined
  if (
    point.path.length > 0 &&
    !field?.of.some((member) => member.type === 'block')
  ) {
    return false
  }

  const fieldSchema = field ? getSubSchema(schema, field.of) : schema
  if (
    ('decorator' in event &&
      !fieldSchema.decorators.some(({name}) => name === event.decorator)) ||
    ('style' in event &&
      !fieldSchema.styles.some(({name}) => name === event.style)) ||
    ('listItem' in event &&
      !fieldSchema.lists.some(({name}) => name === event.listItem))
  ) {
    return false
  }

  withPerformingBehaviorOperation(editor, () => {
    applyInsertNodeAtPath(editor, createPlaceholderBlock(snapshot, field), [
      ...point.path,
      0,
    ])
  })
  return true
}
