import {
  useEditor,
  type BlockOffset,
  type Editor,
  type EditorSelection,
} from '@portabletext/editor'
import {
  defineBehavior,
  effect,
  forward,
  raise,
  type BehaviorAction,
} from '@portabletext/editor/behaviors'
import {
  getBlockOffsets,
  getBlockTextBefore,
  getFocusBlock,
} from '@portabletext/editor/selectors'
import {
  isEqualSelections,
  isKeyedSegment,
  isSelectionCollapsed,
} from '@portabletext/editor/utils'
import {useActorRef} from '@xstate/react'
import {
  fromCallback,
  setup,
  type AnyEventObject,
  type CallbackLogicFunction,
} from 'xstate'
import type {InputRule} from './input-rule'
import {
  getInputRuleMatchLocation,
  type InputRuleMatchLocation,
} from './input-rule-match-location'

/**
 * @public
 */
export function defineInputRuleBehavior(config: {
  rules: ReadonlyArray<InputRule<any>>
  onApply?: ({
    endOffsets,
    endSelection,
  }: {
    endOffsets: {start: BlockOffset; end: BlockOffset} | undefined
    endSelection: EditorSelection
  }) => void
}) {
  return defineBehavior({
    on: 'insert.text',
    guard: ({snapshot, event, dom}) => {
      if (event.at !== undefined && event.offset !== undefined) {
        return false
      }

      if (
        !snapshot.context.selection ||
        !isSelectionCollapsed(snapshot.context.selection)
      ) {
        return false
      }

      const focusBlock = getFocusBlock(snapshot)

      if (!focusBlock) {
        return false
      }

      const originalTextBefore = getBlockTextBefore(snapshot)
      let textBefore = originalTextBefore
      const originalNewText = textBefore + event.text
      let newText = originalNewText

      const foundMatches: Array<InputRuleMatchLocation> = []
      const foundActions: Array<BehaviorAction> = []

      for (const rule of config.rules) {
        // Preserve a known-safe subset of flags from `rule.on`: `i` for
        // case-insensitive matches, `m` for multi-line anchors, `s` for
        // dot-matches-newline, `u` for Unicode property escapes. The plugin
        // sets `g` (to drive `matchAll`) and `d` (to read match indices)
        // itself, so user-set `g`/`d` are dropped to avoid `Invalid flags`
        // and keep the loop's contract. `y` (sticky) is also dropped: the
        // plugin's `matchAll` loop slices and re-feeds `newText` after each
        // match, which is incompatible with sticky's `lastIndex`-anchored
        // semantics.
        const safeUserFlags = rule.on.flags.replace(/[^imsu]/g, '')
        const matcher = new RegExp(rule.on.source, `gd${safeUserFlags}`)

        while (true) {
          // Find matches in the text after the insertion
          const ruleMatches = [...newText.matchAll(matcher)].flatMap(
            (regExpMatch) => {
              if (regExpMatch.indices === undefined) {
                return []
              }

              const match = regExpMatch.indices.at(0)

              if (!match) {
                return []
              }

              // Resolve the rule's allowed groups to their matched spans;
              // a listed group that didn't participate in this match grants
              // no leniency.
              const allowedInlineObjectRanges = (
                rule.inlineObjects?.allow ?? []
              ).flatMap((groupName) => {
                const span = regExpMatch.indices?.groups?.[groupName]

                return span ? [{start: span[0], end: span[1]}] : []
              })

              const matchLocation = getInputRuleMatchLocation({
                match: [regExpMatch.at(0) ?? '', ...match],
                adjustIndexBy: originalNewText.length - newText.length,
                snapshot,
                focusBlock,
                originalTextBefore,
                allowedInlineObjectRanges,
              })

              if (!matchLocation) {
                return []
              }

              const existsInTextBefore =
                matchLocation.targetOffsets.focus.offset <=
                originalTextBefore.length

              // Ignore if this match occurs in the text before the insertion
              if (existsInTextBefore) {
                return []
              }

              const alreadyFound = foundMatches.some(
                (foundMatch) =>
                  foundMatch.targetOffsets.anchor.offset ===
                  matchLocation.targetOffsets.anchor.offset,
              )

              // Ignore if this match has already been found
              if (alreadyFound) {
                return []
              }

              const groups: Record<string, InputRuleMatchLocation | undefined> =
                {}

              for (const [groupName, span] of Object.entries(
                regExpMatch.indices.groups ?? {},
              )) {
                if (!span) {
                  continue
                }

                const groupLocation = getInputRuleMatchLocation({
                  match: [
                    regExpMatch.groups?.[groupName] ?? '',
                    span[0],
                    span[1],
                  ],
                  adjustIndexBy: originalNewText.length - newText.length,
                  snapshot,
                  focusBlock,
                  originalTextBefore,
                  allowedInlineObjectRanges,
                })

                if (groupLocation) {
                  groups[groupName] = groupLocation
                }
              }

              const ruleMatch = {
                text: matchLocation.text,
                selection: matchLocation.selection,
                targetOffsets: matchLocation.targetOffsets,
                groups,
              }

              return [ruleMatch]
            },
          )

          if (ruleMatches.length > 0) {
            const guardResult =
              rule.guard?.({
                snapshot,
                event: {
                  type: 'custom.input rule',
                  matches: ruleMatches,
                  focusBlock,
                  textBefore: originalTextBefore,
                  textInserted: event.text,
                },
                dom,
              }) ?? true

            if (!guardResult) {
              break
            }

            const actionSets = rule.actions.map((action) =>
              action(
                {
                  snapshot,
                  event: {
                    type: 'custom.input rule',
                    matches: ruleMatches,
                    focusBlock,
                    textBefore: originalTextBefore,
                    textInserted: event.text,
                  },
                  dom,
                },
                guardResult,
              ),
            )

            for (const actionSet of actionSets) {
              for (const action of actionSet) {
                foundActions.push(action)
              }
            }

            const matches = ruleMatches.flatMap((match) => {
              const groupLocations = Object.values(match.groups).filter(
                (location) => location !== undefined,
              )

              return groupLocations.length === 0 ? [match] : groupLocations
            })

            for (const match of matches) {
              // Remember each match and adjust `textBefore` and `newText` so
              // no subsequent matches can overlap with this one
              foundMatches.push(match)
              textBefore = newText.slice(
                0,
                match.targetOffsets.focus.offset ?? 0,
              )
              newText = originalNewText.slice(
                match.targetOffsets.focus.offset ?? 0,
              )
            }
          } else {
            // If no match was found, break out of the loop to try the next
            // rule
            break
          }
        }
      }

      if (foundActions.length === 0) {
        return false
      }

      return {actions: foundActions}
    },
    actions: [
      ({event}) => [forward(event)],
      (_, {actions}) => actions,
      ({snapshot}) => [
        effect(() => {
          const blockOffsets = getBlockOffsets(snapshot)

          config.onApply?.({
            endOffsets: blockOffsets,
            endSelection: snapshot.context.selection,
          })
        }),
      ],
    ],
  })
}

type InputRulePluginProps = {
  rules: ReadonlyArray<InputRule<any>>
}

/**
 * Turn an array of `InputRule`s into a Behavior that can be used to apply the
 * rules to the editor.
 *
 * The plugin handles undo/redo out of the box including smart undo with
 * Backspace.
 *
 * @example
 * ```tsx
 * import {InputRulePlugin} from '@portabletext/plugin-input-rule'
 * import {smartQuotesRules} from '@portabletext/plugin-typography'
 *
 * <InputRulePlugin rules={smartQuotesRules} />
 * ```
 *
 * @public
 */
export function InputRulePlugin(props: InputRulePluginProps) {
  const editor = useEditor()

  useActorRef(inputRuleMachine, {
    input: {editor, rules: props.rules},
  })

  return null
}

type InputRuleMachineEvent =
  | {
      type: 'input rule raised'
      endOffsets: {start: BlockOffset; end: BlockOffset} | undefined
      endSelection: EditorSelection
    }
  | {type: 'history.undo raised'}
  | {
      type: 'selection changed'
      blockOffsets: {start: BlockOffset; end: BlockOffset} | undefined
      selection: EditorSelection
    }
  | {type: 'operation observed'}

const inputRuleListenerCallback: CallbackLogicFunction<
  AnyEventObject,
  InputRuleMachineEvent,
  {
    editor: Editor
    rules: ReadonlyArray<InputRule>
  }
> = ({input, sendBack}) => {
  const unregister = input.editor.registerBehavior({
    behavior: defineInputRuleBehavior({
      rules: input.rules,
      onApply: ({endOffsets, endSelection}) => {
        sendBack({type: 'input rule raised', endOffsets, endSelection})
      },
    }),
  })

  return () => {
    unregister()
  }
}

const deleteBackwardListenerCallback: CallbackLogicFunction<
  AnyEventObject,
  InputRuleMachineEvent,
  {editor: Editor}
> = ({input, sendBack}) => {
  return input.editor.registerBehavior({
    behavior: defineBehavior({
      on: 'delete.backward',
      actions: [
        () => [
          raise({type: 'history.undo'}),
          effect(() => {
            sendBack({type: 'history.undo raised'})
          }),
        ],
      ],
    }),
  })
}

const operationListenerCallback: CallbackLogicFunction<
  AnyEventObject,
  InputRuleMachineEvent,
  {editor: Editor}
> = ({input, sendBack}) => {
  const subscription = input.editor.on('operation', (event) => {
    if (event.origin === 'remote') {
      return
    }

    sendBack({type: 'operation observed'})
  })

  return () => subscription.unsubscribe()
}

const selectionListenerCallback: CallbackLogicFunction<
  AnyEventObject,
  InputRuleMachineEvent,
  {editor: Editor}
> = ({sendBack, input}) => {
  // Listen for the emitted 'selection' event which fires after ANY cursor
  // movement (typing, clicking, pasting, etc.) - not just explicit 'select'
  // behavior events.
  const subscription = input.editor.on('selection', (event) => {
    const blockOffsets = getBlockOffsets({
      ...input.editor.getSnapshot(),
      context: {
        ...input.editor.getSnapshot().context,
        selection: event.selection,
      },
    })

    sendBack({
      type: 'selection changed',
      blockOffsets,
      selection: event.selection,
    })
  })

  return () => subscription.unsubscribe()
}

const inputRuleSetup = setup({
  types: {
    context: {} as {
      editor: Editor
      rules: ReadonlyArray<InputRule>
      endOffsets: {start: BlockOffset; end: BlockOffset} | undefined
      endSelection: EditorSelection
    },
    input: {} as {
      editor: Editor
      rules: ReadonlyArray<InputRule>
    },
    events: {} as InputRuleMachineEvent,
  },
  actors: {
    'delete.backward listener': fromCallback(deleteBackwardListenerCallback),
    'input rule listener': fromCallback(inputRuleListenerCallback),
    'operation listener': fromCallback(operationListenerCallback),
    'selection listener': fromCallback(selectionListenerCallback),
  },
  guards: {
    'selection changed': ({context, event}) => {
      if (event.type !== 'selection changed') {
        return false
      }

      // When block offsets are available for both the end state and the
      // current selection, compare them. Block offsets normalize away
      // span-level differences (e.g. cursor at the same position but in a
      // different span after normalization).
      if (event.blockOffsets && context.endOffsets) {
        const contextStartBlock = context.endOffsets.start.path.at(-1)
        const eventStartBlock = event.blockOffsets.start.path.at(-1)
        const contextEndBlock = context.endOffsets.end.path.at(-1)
        const eventEndBlock = event.blockOffsets.end.path.at(-1)

        if (
          !isKeyedSegment(contextStartBlock) ||
          !isKeyedSegment(eventStartBlock) ||
          !isKeyedSegment(contextEndBlock) ||
          !isKeyedSegment(eventEndBlock)
        ) {
          return false
        }

        const startChanged =
          contextStartBlock._key !== eventStartBlock._key ||
          context.endOffsets.start.offset !== event.blockOffsets.start.offset
        const endChanged =
          contextEndBlock._key !== eventEndBlock._key ||
          context.endOffsets.end.offset !== event.blockOffsets.end.offset

        return startChanged || endChanged
      }

      // Block offsets can't be computed when the cursor is on an inline
      // object (e.g. after a stock ticker rule inserts one). Fall back to
      // comparing the raw selections.
      return !isEqualSelections(context.endSelection, event.selection)
    },
  },
})

const assignEndState = inputRuleSetup.assign({
  endOffsets: ({context, event}) =>
    event.type === 'input rule raised' ? event.endOffsets : context.endOffsets,
  endSelection: ({context, event}) =>
    event.type === 'input rule raised'
      ? event.endSelection
      : context.endSelection,
})

const inputRuleMachine = inputRuleSetup.createMachine({
  id: 'input rule',
  context: ({input}) => ({
    editor: input.editor,
    rules: input.rules,
    endOffsets: undefined,
    endSelection: null,
  }),
  initial: 'idle',
  invoke: {
    src: 'input rule listener',
    input: ({context}) => ({
      editor: context.editor,
      rules: context.rules,
    }),
  },
  on: {
    'input rule raised': {
      target: '.input rule applied',
      actions: assignEndState,
    },
  },
  states: {
    'idle': {},
    'input rule applied': {
      invoke: [
        {
          src: 'delete.backward listener',
          input: ({context}) => ({editor: context.editor}),
        },
        {
          src: 'operation listener',
          input: ({context}) => ({editor: context.editor}),
        },
        {
          src: 'selection listener',
          input: ({context}) => ({editor: context.editor}),
        },
      ],
      on: {
        'selection changed': {
          target: 'idle',
          guard: 'selection changed',
        },
        'history.undo raised': {
          target: 'idle',
        },
        'operation observed': {
          target: 'idle',
        },
      },
    },
  },
})
