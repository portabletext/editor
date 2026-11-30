import type {Patch} from '@portabletext/patches'
import type {PortableTextBlock} from '@portabletext/schema'
import {withRemoteChanges} from '../engine-plugins/engine-plugin.remote-changes'
import {pluginWithoutHistory} from '../engine-plugins/engine-plugin.without-history'
import {withoutPatching} from '../engine-plugins/engine-plugin.without-patching'
import {withChange} from '../engine/core/change'
import {normalize, withoutNormalizing} from '../engine/editor/normalize'
import {applySelect} from '../internal-utils/apply-selection'
import {createApplyPatch} from '../internal-utils/applyPatch'
import {debug} from '../internal-utils/debug'
import {toKeyedPatchPath} from '../internal-utils/operation-to-patches'
import {safeStringify} from '../internal-utils/safe-json'
import type {EditorSelection} from '../types/editor'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import type {EditorActor} from './editor-machine'

/**
 * Applies incoming remote patches to the editor and records the ones that
 * changed it in `editor.remotePatches`, which undo and redo rebase against.
 */
export function setupRemotePatches({
  editorActor,
  subscriptions,
  editor,
}: {
  editorActor: EditorActor
  subscriptions: Array<() => () => void>
  editor: PortableTextEditorEngine
}): void {
  const applyPatch = createApplyPatch(editorActor.getSnapshot().context)

  let bufferedPatches: Patch[] = []

  const handleBufferedRemotePatches = () => {
    if (bufferedPatches.length === 0) {
      return
    }
    const patches = bufferedPatches
    bufferedPatches = []
    let changed = false
    let reset = false

    withChange(editor, {type: 'remote patches'}, () => {
      withRemoteChanges(editor, () => {
        const firstEntryIndex = editor.change?.entries.length ?? 0
        const remotePatchCount = editor.remotePatches.length
        let placeholder: UnsentPlaceholder | undefined

        withoutNormalizing(editor, () => {
          withoutPatching(editor, () => {
            pluginWithoutHistory(editor, () => {
              // The host does not hold this editor's unsent placeholder, so
              // the patches apply to the empty value the host has.
              placeholder = removeUnsentPlaceholder(editor)

              for (const patch of patches) {
                try {
                  const recordedPatch = keyPatchPath(editor, patch)
                  changed = applyPatch(editor, patch)

                  if (changed && !reset) {
                    if (patch.type === 'unset' && patch.path.length === 0) {
                      reset = true
                    } else {
                      editor.remotePatches.push({
                        patch: recordedPatch,
                        time: new Date(),
                      })
                    }
                  }

                  if (debug.syncPatch.enabled) {
                    if (changed) {
                      debug.syncPatch(`(applied) ${safeStringify(patch, 2)}`)
                    } else {
                      debug.syncPatch(`(ignored) ${safeStringify(patch, 2)}`)
                    }
                  }
                } catch (error) {
                  console.error(
                    `Applying patch ${safeStringify(patch)} failed due to: ${error instanceof Error ? error.message : error}`,
                  )
                }
              }

              if (
                placeholder !== undefined &&
                editor.snapshot.context.value.length === 0
              ) {
                // An empty field before and after is no change, so the
                // placeholder comes back as it was, before normalization
                // would replace it, and the batch leaves no trace.
                restorePlaceholder(editor, placeholder)
                dropChangeEntries(editor, firstEntryIndex)
                editor.remotePatches.splice(remotePatchCount)
                changed = false
              }
            })
          })
        })

        if (changed) {
          normalize(editor)
          editor.onChange()
        }
      })
    })

    if (reset) {
      editor.history = {undos: [], redos: []}
      editor.remotePatches.splice(0, editor.remotePatches.length)
      editor.withHistory = true
    }
  }

  const handlePatches = ({patches}: {patches: Patch[]}) => {
    const remotePatches = patches.filter((patch) => patch.origin !== 'local')
    if (remotePatches.length === 0) {
      return
    }
    bufferedPatches = bufferedPatches.concat(remotePatches)
    handleBufferedRemotePatches()
  }

  subscriptions.push(() => {
    debug.syncPatch('subscribing to remote patches')
    const subscription = editorActor.on('internal.apply', handlePatches)
    return () => {
      debug.syncPatch('unsubscribing to remote patches')
      subscription.unsubscribe()
    }
  })
}

/**
 * Undo and redo match recorded patches against keyed operation paths, so
 * nodes the patch addresses by index are recorded by key wherever the key
 * identifies them. Call it before `patch` applies: an `unset` removes the
 * node its path resolves to.
 */
function keyPatchPath(editor: PortableTextEditorEngine, patch: Patch): Patch {
  return {
    ...patch,
    path: toKeyedPatchPath(editor.snapshot.context.value, patch.path),
  }
}

type UnsentPlaceholder = {
  block: PortableTextBlock
  selection: EditorSelection
}

function removeUnsentPlaceholder(
  editor: PortableTextEditorEngine,
): UnsentPlaceholder | undefined {
  const placeholderKey = editor.placeholderKey

  if (placeholderKey === undefined) {
    return undefined
  }

  const block = editor.snapshot.context.value.find(
    (block) => block._key === placeholderKey,
  )

  if (block === undefined) {
    return undefined
  }

  const selection = editor.snapshot.context.selection
  editor.apply({type: 'unset', path: [{_key: placeholderKey}]})

  return {block, selection}
}

function restorePlaceholder(
  editor: PortableTextEditorEngine,
  placeholder: UnsentPlaceholder,
) {
  editor.apply({
    type: 'insert',
    path: [0],
    node: placeholder.block,
    position: 'before',
  })
  editor.placeholderKey = placeholder.block._key

  if (placeholder.selection) {
    applySelect(editor, placeholder.selection)
  }
}

function dropChangeEntries(editor: PortableTextEditorEngine, from: number) {
  const change = editor.change

  if (change === undefined) {
    return
  }

  for (const entry of change.entries.splice(from)) {
    change.entryByEvent.delete(entry.event)
  }
}
