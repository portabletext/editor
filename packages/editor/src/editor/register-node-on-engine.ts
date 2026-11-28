import {normalize} from '../engine/editor/normalize'
import type {RegistrableNode} from '../renderers/renderer.types'
import {buildPublicContainers} from '../schema/build-public-containers'
import {
  resolveNestedContainer,
  resolveTextBlockConfig,
} from '../schema/resolve-containers'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import {
  findRegistrationConflict,
  isTypeAlreadyRegistered,
} from './registration-helpers'

/**
 * Mutate the engine's registration maps for a single `RegistrableNode`.
 * Used by the editor machine's `register` action and by the drain step
 * for registrations that arrived before the engine was attached.
 *
 * For containers, force-normalizes the editor so existing nodes of the
 * registered `_type` pick up the container shape (e.g. `rows: []`).
 *
 * No-op returning `false` when the type is already registered as an
 * exclusive kind or the node cannot be resolved; `true` once the node
 * is on the engine.
 */
export function registerNodeOnEngine(
  engine: PortableTextEditorEngine,
  node: RegistrableNode,
): boolean {
  if (node.kind === 'container') {
    if (isTypeAlreadyRegistered(engine, 'container', node.type)) {
      return false
    }
    const containerConfig = resolveNestedContainer(
      engine.snapshot.context.schema,
      node,
    )
    if (!containerConfig) {
      // resolveNestedContainer has already warned with chain context.
      return false
    }
    const containers = new Map(engine.containers)
    containers.set(node.type, containerConfig)
    engine.containers = containers
    engine.snapshot.context.containers = buildPublicContainers(containers)
    normalize(engine, {force: true})
    notifyRegistrationsChanged(engine)
    return true
  }
  if (node.kind === 'textBlock') {
    if (isTypeAlreadyRegistered(engine, 'textBlock', node.type)) {
      return false
    }
    const textBlocks = new Map(engine.textBlocks)
    textBlocks.set(node.type, resolveTextBlockConfig(node))
    engine.textBlocks = textBlocks
    notifyRegistrationsChanged(engine)
    return true
  }
  if (node.kind === 'span') {
    if (isTypeAlreadyRegistered(engine, 'span', node.type)) {
      return false
    }
    const spans = new Map(engine.spans)
    spans.set(node.type, {span: node})
    engine.spans = spans
    notifyRegistrationsChanged(engine)
    return true
  }
  if (node.kind === 'blockObject') {
    if (isTypeAlreadyRegistered(engine, 'blockObject', node.type)) {
      return false
    }
    const blockObjects = new Map(engine.blockObjects)
    blockObjects.set(node.type, {blockObject: node})
    engine.blockObjects = blockObjects
    notifyRegistrationsChanged(engine)
    return true
  }
  if (node.kind === 'inlineObject') {
    if (isTypeAlreadyRegistered(engine, 'inlineObject', node.type)) {
      return false
    }
    const inlineObjects = new Map(engine.inlineObjects)
    inlineObjects.set(node.type, {inlineObject: node})
    engine.inlineObjects = inlineObjects
    notifyRegistrationsChanged(engine)
    return true
  }
  // Decorator mark names and annotation `_type`s live in namespaces
  // separate from the node-kind maps above, so registration here is
  // exclusive within its own map only: no cross-kind check applies.
  if (node.kind === 'decorator') {
    if (engine.decorators.has(node.type)) {
      console.warn(
        `registerNode: type "${node.type}" is already registered as a decorator. Registration skipped.`,
      )
      return false
    }
    const decorators = new Map(engine.decorators)
    decorators.set(node.type, {decorator: node})
    engine.decorators = decorators
    notifyRegistrationsChanged(engine)
    return true
  }
  // annotation
  if (engine.annotations.has(node.type)) {
    console.warn(
      `registerNode: type "${node.type}" is already registered as an annotation. Registration skipped.`,
    )
    return false
  }
  const annotations = new Map(engine.annotations)
  annotations.set(node.type, {annotation: node})
  engine.annotations = annotations
  notifyRegistrationsChanged(engine)
  return true
}

/**
 * Mutate the engine's registration maps to remove a registered node.
 * Reverse of {@link registerNodeOnEngine}; used by the editor machine's
 * `unregister` action.
 */
export function unregisterNodeOnEngine(
  engine: PortableTextEditorEngine,
  node: RegistrableNode,
): void {
  if (node.kind === 'container') {
    const containers = new Map(engine.containers)
    containers.delete(node.type)
    engine.containers = containers
    engine.snapshot.context.containers = buildPublicContainers(containers)
    normalize(engine, {force: true})
    notifyRegistrationsChanged(engine)
    return
  }
  if (node.kind === 'textBlock') {
    const textBlocks = new Map(engine.textBlocks)
    textBlocks.delete(node.type)
    engine.textBlocks = textBlocks
    notifyRegistrationsChanged(engine)
    return
  }
  if (node.kind === 'span') {
    const spans = new Map(engine.spans)
    spans.delete(node.type)
    engine.spans = spans
    notifyRegistrationsChanged(engine)
    return
  }
  if (node.kind === 'blockObject') {
    const blockObjects = new Map(engine.blockObjects)
    blockObjects.delete(node.type)
    engine.blockObjects = blockObjects
    notifyRegistrationsChanged(engine)
    return
  }
  if (node.kind === 'inlineObject') {
    const inlineObjects = new Map(engine.inlineObjects)
    inlineObjects.delete(node.type)
    engine.inlineObjects = inlineObjects
    notifyRegistrationsChanged(engine)
    return
  }
  if (node.kind === 'decorator') {
    const decorators = new Map(engine.decorators)
    decorators.delete(node.type)
    engine.decorators = decorators
    notifyRegistrationsChanged(engine)
    return
  }
  // annotation
  const annotations = new Map(engine.annotations)
  annotations.delete(node.type)
  engine.annotations = annotations
  notifyRegistrationsChanged(engine)
}

/**
 * One `registerNode` call. A record rather than the node itself, so a
 * node definition shared by several plugins keeps one entry per mount.
 */
export type NodeRegistration = {
  node: RegistrableNode
}

/**
 * After the active registration of `type` is removed, register the
 * earliest of `registrations` that the exclusivity rules now admit and
 * add it to `activeRegistrations`. Candidates that are still blocked
 * are passed over silently: they already warned when they were first
 * registered.
 */
export function promoteNextRegistration(
  engine: PortableTextEditorEngine,
  registrations: ReadonlyArray<NodeRegistration>,
  activeRegistrations: Set<NodeRegistration>,
  type: string,
): void {
  for (const registration of registrations) {
    if (
      registration.node.type !== type ||
      !canRegisterNodeOnEngine(engine, registration.node)
    ) {
      continue
    }
    if (registerNodeOnEngine(engine, registration.node)) {
      activeRegistrations.add(registration)
    }
  }
}

function canRegisterNodeOnEngine(
  engine: PortableTextEditorEngine,
  node: RegistrableNode,
): boolean {
  if (node.kind === 'decorator') {
    return !engine.decorators.has(node.type)
  }
  if (node.kind === 'annotation') {
    return !engine.annotations.has(node.type)
  }
  return findRegistrationConflict(engine, node.kind, node.type) === undefined
}

/**
 * The registration maps are mutated only in this module, so the React
 * layer's 'registrations' selector channel is armed here alone. The
 * pending flag is consumed by the `onContextChange` dispatch, so it
 * survives notifications that fire before the React layer is wired.
 */
function notifyRegistrationsChanged(engine: PortableTextEditorEngine): void {
  engine.selectorChannelsPending.registrations = true
  engine.onChange()
}
