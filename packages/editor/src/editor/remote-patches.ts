import type {Patch} from '@portabletext/patches'
import {withRemoteChanges} from '../engine-plugins/engine-plugin.remote-changes'
import {pluginWithoutHistory} from '../engine-plugins/engine-plugin.without-history'
import {withoutPatching} from '../engine-plugins/engine-plugin.without-patching'
import {withChange} from '../engine/core/change'
import {normalize, withoutNormalizing} from '../engine/editor/normalize'
import {createHistory} from '../history'
import {
  createApplyPatch,
  resolveNegativeIndexes,
} from '../internal-utils/applyPatch'
import {debug} from '../internal-utils/debug'
import {toKeyedPatchPath} from '../internal-utils/operation-to-patches'
import {resolveRangeSegments} from '../internal-utils/range-segment'
import {safeStringify} from '../internal-utils/safe-json'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import type {EditorActor} from './editor-machine'

/**
 * Applies incoming remote patches to the editor and records the ones that
 * changed it in `editor.remotePatches`, which undo and redo rebase against.
 * A patch whose path holds an index range is expanded into the concrete
 * patches it stands for first, so each recorded patch carries the path of
 * the node it changed.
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
        withoutNormalizing(editor, () => {
          withoutPatching(editor, () => {
            pluginWithoutHistory(editor, () => {
              for (const patch of patches) {
                try {
                  let patchChanged = false

                  for (const concretePatch of toConcretePatches(
                    editor,
                    patch,
                  )) {
                    const recordedPatch = keyPatchPath(editor, concretePatch)
                    const concreteChanged = applyPatch(editor, concretePatch)
                    patchChanged = concreteChanged || patchChanged

                    if (concreteChanged && !reset) {
                      if (
                        concretePatch.type === 'unset' &&
                        concretePatch.path.length === 0
                      ) {
                        reset = true
                      } else {
                        editor.remotePatches.push({
                          patch: recordedPatch,
                          time: new Date(),
                        })
                      }
                    }

                    if (debug.syncPatch.enabled) {
                      if (concreteChanged) {
                        debug.syncPatch(
                          `(applied) ${safeStringify(concretePatch, 2)}`,
                        )
                      } else {
                        debug.syncPatch(
                          `(ignored) ${safeStringify(concretePatch, 2)}`,
                        )
                      }
                    }
                  }

                  changed = patchChanged
                } catch (error) {
                  console.error(
                    `Applying patch ${safeStringify(patch)} failed due to: ${error instanceof Error ? error.message : error}`,
                  )
                }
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
      editor.history = createHistory()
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
 * The concrete patches a remote patch stands for: one per item an index
 * range in its path covers, and the patch itself when the path holds no
 * range. Undo and redo rebase against the recorded patches, so each one has
 * to name a single node.
 */
function toConcretePatches(
  editor: PortableTextEditorEngine,
  patch: Patch,
): Array<Patch> {
  const value = editor.snapshot.context.value
  // A range resolves against the array it covers, so a negative index on
  // the way to that array resolves first.
  const indexedPatch = resolveNegativeIndexes(value, patch)

  return indexedPatch ? resolveRangeSegments(value, indexedPatch) : []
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
