import type {Patch} from '@portabletext/patches'
import {withRemoteChanges} from '../engine-plugins/engine-plugin.remote-changes'
import {pluginWithoutHistory} from '../engine-plugins/engine-plugin.without-history'
import {withoutPatching} from '../engine-plugins/engine-plugin.without-patching'
import {withChange} from '../engine/core/change'
import {normalize, withoutNormalizing} from '../engine/editor/normalize'
import {createApplyPatch} from '../internal-utils/applyPatch'
import {debug} from '../internal-utils/debug'
import {toKeyedPatchPath} from '../internal-utils/operation-to-patches'
import {safeStringify} from '../internal-utils/safe-json'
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
        withoutNormalizing(editor, () => {
          withoutPatching(editor, () => {
            pluginWithoutHistory(editor, () => {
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
  if (patch.type === 'insert' && patch.position === 'replace') {
    // `applyPatch` inserts `replace` items before the reference without
    // removing it, so a keyed reference would make undo drop operations on
    // a node that is still there.
    return patch
  }

  return {
    ...patch,
    path: toKeyedPatchPath(editor.snapshot.context.value, patch.path),
  }
}
