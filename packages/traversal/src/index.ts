// Keep in sync with `packages/editor/src/traversal/index.ts`.
export type {Node} from './engine/interfaces/node'
export type {TextDirection} from './engine/types/types'
export {isKeyedSegment} from './is-keyed-segment'
export {pathContains} from './path-contains'
export {pathEquals} from './path-equals'
export {compileContainers} from './schema/compile-containers'
export {isTextBlockIn} from './schema/is-text-block-type'
export type {
  AnnotationDeclaration,
  BlockObjectDeclaration,
  ContainerDeclaration,
  DecoratorDeclaration,
  InlineObjectDeclaration,
  SpanDeclaration,
  TextBlockDeclaration,
} from './schema/compile-containers'
export type {
  Containers,
  RegisteredContainer,
  RegisteredPositional,
} from './schema/container-types'
export {getEnclosingContainer} from './schema/get-enclosing-container'
export {comparePoints} from './traversal/compare-points'
export {getAncestor} from './traversal/get-ancestor'
export {getAncestors} from './traversal/get-ancestors'
export {getAnnotation} from './traversal/get-annotation'
export {getChildren} from './traversal/get-children'
export {getContainer} from './traversal/get-container'
export {getContainerChildren} from './traversal/get-container-children'
export {getEnclosingBlock} from './traversal/get-enclosing-block'
export {getFirstChild} from './traversal/get-first-child'
export {getLastChild} from './traversal/get-last-child'
export {getLeaf} from './traversal/get-leaf'
export {getNearestSpan} from './traversal/get-nearest-span'
export {getNode} from './traversal/get-node'
export {getNodes} from './traversal/get-nodes'
export {getParent} from './traversal/get-parent'
export {getPathSubSchema} from './traversal/get-path-sub-schema'
export {getSibling} from './traversal/get-sibling'
export {getSpan} from './traversal/get-span'
export {getTextBlock} from './traversal/get-text-block'
export {getUnionSchema} from './traversal/get-union-schema'
export {hasNode} from './traversal/has-node'
export {getBlock, isBlock} from './traversal/is-block'
export {isInline} from './traversal/is-inline'
export {isLeafObject} from './traversal/is-leaf-object'
export {rangeIntersects} from './traversal/range-intersects'
export type {TraversalSnapshot} from './traversal/traversal-snapshot'
export {walkPath} from './traversal/walk-path'
export type {
  NodeChildren,
  NodeKind,
  PathWalk,
  WalkedNode,
} from './traversal/walk-path'
export type {EditorSelection, EditorSelectionPoint} from './types/editor'
