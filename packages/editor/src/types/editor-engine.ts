import type {Patch} from '@portabletext/patches'
import type {PortableTextBlock} from '@portabletext/schema'
import type {EngineSnapshot} from '../editor/editor-snapshot'
import type {DecoratedRange} from '../editor/range-decorations-machine'
import type {ApplyContextFrame} from '../engine/core/apply-context'
import type {DOMEditor} from '../engine/dom/plugin/dom-editor'
import type {History} from '../history'
import type {IndexMap} from '../internal-utils/index-map'
import type {
  AnnotationConfig,
  BlockObjectConfig,
  DecoratorConfig,
  InlineObjectConfig,
  SpanConfig,
  TextBlockConfig,
} from '../renderers/renderer.types'
import type {ResolvedContainers} from '../schema/resolve-containers'

export type RemotePatch = {
  patch: Patch
  time: Date
}

export interface PortableTextEditorEngine extends DOMEditor {
  _key: 'editor'
  _type: 'editor'

  /**
   * The attribution bracket stack: pushed on entry and popped in `finally`
   * by `withRemoteChanges`, `pluginUndoing`, `pluginRedoing`, and the
   * normalization brackets. `getOrigin` (`engine/core/apply-context.ts`)
   * reduces it to an `OperationOrigin`.
   */
  applyContext: Array<ApplyContextFrame>

  containers: ResolvedContainers
  annotations: Map<string, AnnotationConfig>
  blockObjects: Map<string, BlockObjectConfig>
  decorators: Map<string, DecoratorConfig>
  inlineObjects: Map<string, InlineObjectConfig>
  spans: Map<string, SpanConfig>
  textBlocks: Map<string, TextBlockConfig>

  decoratedRanges: Array<DecoratedRange>
  indexMap: IndexMap
  history: History
  /**
   * Per-notify pending flags for the segmented selector channels
   * (`EngineSelectorChannel`). Set where the corresponding state mutates
   * (registration map swaps in `register-node-on-engine.ts`) and consumed
   * by the React layer's `onContextChange` dispatch; cleared only when
   * the notification is delivered.
   */
  selectorChannelsPending: {registrations: boolean}
  /**
   * Serialized paths of sibling groups (a node's keyed child array, or the
   * root value array as `''`) whose children have been verified to carry no
   * duplicate `_key`s. Per-node duplicate-key normalization skips groups
   * listed here. The op stream removes a group only when an operation
   * changes that group's own direct membership (insert/remove/re-key/replace
   * of a direct child), so an edit deep inside one group never forces a
   * re-scan of its ancestors, and an operation that introduces a subtree
   * also removes that subtree's groups so a reused key can't inherit a stale
   * verdict. Works identically at every depth; the root is just the group
   * with the empty path.
   */
  verifiedUniqueChildGroups: Set<string>
  remotePatches: Array<RemotePatch>
  undoStepId: string | undefined

  /**
   * The `_key` of the empty block this editor shows in an empty field, while
   * the host does not hold it yet. Set where the editor creates that block
   * (engine init, and normalization of an empty value), and when this
   * editor's `unset([])` takes a lone empty paragraph out of the host.
   * Cleared when this editor emits the patches that insert the block into
   * the host, when the block leaves the value, when a load or remote root
   * `set` replaces the value, and when a remote patch addresses the block.
   */
  placeholderKey: string | undefined
  /**
   * The initial host value recorded when it changes the engine. A pristine
   * block equal to it is persisted content. Patch generation also records
   * the value when this editor's own `insert` puts a pristine block into
   * an empty field, since the host then holds that block.
   */
  lastSyncedValue: Array<PortableTextBlock> | undefined
  /**
   * True while this editor's own emitted patch stream has destroyed the
   * field (a root `unset([])` went out) and not yet re-materialized it (a
   * root `setIfMissing` or `set` went out since). While true, patch
   * generation rebuilds the field before targeting it again, and both it
   * and remote root inserts treat a placeholder equal to `lastSyncedValue`
   * as unpersisted rather than as proof the field survived.
   */
  valueUnsetEmitted: boolean
  /**
   * The `key` of the latest keydown the editor received. Read on iOS to tell
   * a held Shift from the Shift iOS reports on Return after auto-capitalising.
   */
  previousKeyDownKey: string | undefined
  /**
   * Whether the first Return of the current iOS key run counted as Shift.
   * Auto-repeated Return keydowns reuse it.
   */
  heldReturnShifted: boolean | undefined
  isPatching: boolean
  isPerformingBehaviorOperation: boolean
  withHistory: boolean

  /**
   * The engine's live state, handed to consumers unchanged as the public
   * `EditorSnapshot`. Reassigned (new object reference) whenever the
   * editor's observable state changes, and only then. Reads are
   * reference-stable between mutations, which lets `useSyncExternalStore`
   * short-circuit before invoking selectors.
   *
   * `editor.getSnapshot()` returns this property. Internal callers can
   * also read it directly to avoid building snapshots ad-hoc.
   */
  snapshot: EngineSnapshot
}
