import type {
  PortableTextObject,
  PortableTextSpan,
  PortableTextTextBlock,
} from '@portabletext/schema'
import {
  isSpan,
  isSpanNode,
  isTextBlock,
  isTextBlockNode,
} from '@portabletext/schema'
import React, {useCallback, useContext, useRef, type JSX} from 'react'
import {NewPipelineContext} from '../../../editor/new-pipeline-context'
import {
  ParentContainerContext,
  useParentContainer,
} from '../../../editor/parent-container-context'
import {
  buildChunks,
  reconcileChildChunks,
  type Chunk,
} from '../../../internal-utils/chunks'
import {
  getEmptyContainerField,
  getEmptyField,
} from '../../../internal-utils/empty-field'
import {nodeSegment} from '../../../paths/node-segment'
import type {ContainerConfig} from '../../../renderers/renderer.types'
import {isBlock} from '../../../traversal/is-block'
import {isInline} from '../../../traversal/is-inline'
import {isNonArrayObject} from '../../../utils/is-non-array-object'
import {isEditor} from '../../editor/is-editor'
import type {Editor} from '../../interfaces/editor'
import type {Node} from '../../interfaces/node'
import type {Path} from '../../interfaces/path'
import type {DecoratedRange} from '../../interfaces/text'
import type {
  RenderElementProps,
  RenderLeafProps,
  RenderTextProps,
} from '../components/editable'
import type ElementComponentType from '../components/element'
import {EmptyFieldBlock} from '../components/empty-field-block'
import ObjectNodeComponent from '../components/object-node'
import TextComponent from '../components/text'
import {useDecorationsByChild} from './use-decorations-by-child'
import {useEngineStatic} from './use-engine-static'

/**
 * Resolve the container config for `node` given its immediate parent's
 * container config. Returns the config or `undefined` if `node` is not
 * a container at this position (positional leaf override, or no
 * registration at all).
 *
 * Walks the parent's `of` array for a positional entry matching
 * `node._type`, then falls back to the global `editor.containers`
 * registration. Same descent shape as the engine-internal
 * `resolveContainerByPath` so the React render path and the
 * traversal path stay in sync.
 */
function resolveContainerForNode(
  editor: Editor,
  parentContainer: ContainerConfig | undefined,
  node: PortableTextObject,
): ContainerConfig | undefined {
  if (parentContainer?.of) {
    for (const entry of parentContainer.of) {
      if ('container' in entry && entry.container.type === node._type) {
        return entry
      }
    }
  }
  return editor.containers.get(node._type)
}

const useChildren = (
  props: {
    decorations: DecoratedRange[]
    node: Editor | Node
    path: Path
    renderElement: (props: RenderElementProps) => JSX.Element
    renderText?: (props: RenderTextProps) => JSX.Element
    renderLeaf?: (props: RenderLeafProps) => JSX.Element
  },
  ElementComponent: typeof ElementComponentType,
): React.ReactNode => {
  const {
    decorations,
    node,
    path: parentPath,
    renderElement,
    renderText,
    renderLeaf,
  } = props
  const renderAsChunks = isEditor(node)
  const editor = useEngineStatic()
  editor.isNodeMapDirty = false

  const parentIsTextBlock =
    !isEditor(node) &&
    isBlock(editor.snapshot, parentPath) &&
    isTextBlockNode(editor.snapshot.context, node)
  const parentContainer = useParentContainer()
  const parentIsInNewPipeline = useContext(NewPipelineContext)

  const decorationsByChild = useDecorationsByChild(
    editor,
    node,
    parentPath,
    decorations,
  )

  let children: Array<Node> = []
  let arrayFieldName = 'children'
  let isContainerNode = false
  // The container config to propagate down to node's children: it becomes
  // their parent's container config. Stays as parentContainer for text
  // blocks and the editor root; updates to node's own config when node
  // is itself a container object.
  let childContainer: ContainerConfig | undefined = parentContainer

  if (isEditor(node)) {
    children = node.snapshot.context.value
  } else if (
    parentIsTextBlock &&
    isTextBlock({schema: editor.snapshot.context.schema}, node)
  ) {
    children = node.children
  } else if (
    !isEditor(node) &&
    !parentIsTextBlock &&
    !(
      isInline(editor.snapshot, parentPath) &&
      isSpanNode(editor.snapshot.context, node)
    )
  ) {
    const containerConfig = resolveContainerForNode(
      editor,
      parentContainer,
      node as PortableTextObject,
    )

    if (containerConfig) {
      isContainerNode = true
      const fieldValue = (node as Record<string, unknown>)[
        containerConfig.field.name
      ]
      if (Array.isArray(fieldValue)) {
        children = fieldValue as Array<Node>
        arrayFieldName = containerConfig.field.name
      }

      childContainer = containerConfig
    }
  }

  const renderElementComponent = useCallback(
    (
      node: PortableTextTextBlock | PortableTextObject,
      i: number,
      isContainer: boolean,
    ) => {
      const nodePath: Path =
        parentPath.length === 0
          ? [{_key: node._key}]
          : [...parentPath, arrayFieldName, {_key: node._key}]

      return (
        <ElementComponent
          decorations={decorationsByChild[i] ?? []}
          element={node}
          isContainer={isContainer}
          key={node._key}
          path={nodePath}
          renderElement={renderElement}
          renderLeaf={renderLeaf}
          renderText={renderText}
        />
      )
    },
    [
      arrayFieldName,
      decorationsByChild,
      parentPath,
      renderElement,
      renderLeaf,
      renderText,
    ],
  )

  const textBlockParent =
    parentIsTextBlock &&
    isTextBlock({schema: editor.snapshot.context.schema}, node)
      ? node
      : undefined

  /**
   * Wrap a rendered child in `NewPipelineContext.Provider value={true}`
   * when needed. `parentIsInNewPipeline` already true ⇒ context is
   * inherited; no extra wrap. Otherwise, wrap when the child itself
   * kicks off a new-pipeline subtree at this position.
   */
  const wrapNewPipeline = (
    child: React.ReactNode,
    isInNewPipelineForChild: boolean,
    key: string,
  ): React.ReactNode => {
    if (parentIsInNewPipeline) {
      // Already inside a new-pipeline subtree; the child inherits.
      return child
    }
    if (!isInNewPipelineForChild) {
      return child
    }
    return (
      <NewPipelineContext.Provider value={true} key={key}>
        {child}
      </NewPipelineContext.Provider>
    )
  }

  const renderTextComponent = (node: PortableTextSpan, index: number) => {
    if (!textBlockParent) {
      throw new Error(
        'Cannot render text component without a text block parent',
      )
    }

    const nodePath: Path =
      parentPath.length === 0
        ? [{_key: node._key}]
        : [...parentPath, 'children', {_key: node._key}]

    return (
      <TextComponent
        decorations={decorationsByChild[index] ?? []}
        key={node._key}
        isLast={index === children.length - 1}
        parent={textBlockParent}
        path={nodePath}
        renderLeaf={renderLeaf}
        renderText={renderText}
        text={node}
      />
    )
  }

  const renderObjectNodeComponent = (
    node: PortableTextObject,
    index: number,
  ) => {
    const nodePath: Path =
      parentPath.length === 0
        ? [{_key: node._key}]
        : [...parentPath, arrayFieldName, {_key: node._key}]

    return (
      <ObjectNodeComponent
        decorations={decorationsByChild[index] ?? []}
        isInline={textBlockParent !== undefined}
        key={node._key}
        objectNode={node}
        path={nodePath}
        renderElement={renderElement}
      />
    )
  }

  /**
   * Compute whether the child kicks off a new-pipeline subtree. Used
   * by `wrapNewPipeline` to decide whether to wrap the child in
   * `NewPipelineContext.Provider value={true}`. `parentIsInNewPipeline`
   * short-circuits to `true` upstream of this call.
   */
  const isInNewPipelineForChild = (
    childNode: Node,
    isContainerChild: boolean,
    path: Path,
  ) => {
    if (isContainerChild) {
      return true
    }
    if (
      isBlock(editor.snapshot, path) &&
      isTextBlock({schema: editor.snapshot.context.schema}, childNode)
    ) {
      if (
        editor.textBlocks.has(childNode._type) ||
        editor.textBlocks.has('*')
      ) {
        return true
      }
      if (parentContainer?.of) {
        for (const entry of parentContainer.of) {
          if (
            'textBlock' in entry &&
            entry.textBlock.type === childNode._type
          ) {
            return true
          }
        }
      }
      return false
    }
    if (
      isBlock(editor.snapshot, path)
        ? !isTextBlockNode(editor.snapshot.context, childNode)
        : !isSpanNode(editor.snapshot.context, childNode)
    ) {
      if (textBlockParent !== undefined) {
        // Inline-object position: pipeline mode is inherited from the
        // parent text block. An inline object never kicks off a new-
        // pipeline subtree on its own.
        return false
      }
      // Block object position
      if (
        editor.blockObjects.has(childNode._type) ||
        editor.blockObjects.has('*')
      ) {
        return true
      }
      if (parentContainer?.of) {
        for (const entry of parentContainer.of) {
          if (
            'blockObject' in entry &&
            entry.blockObject.type === childNode._type
          ) {
            return true
          }
        }
      }
      return false
    }
    if (
      isInline(editor.snapshot, path) &&
      isSpan({schema: editor.snapshot.context.schema}, childNode)
    ) {
      // Span position: pipeline mode is inherited from the parent text
      // block, same as inline objects above. `parentIsInNewPipeline`
      // short-circuits upstream when the text block is itself in the
      // new pipeline.
      return false
    }
    return false
  }

  const renderChild = (childNode: Node, childIndex: number) => {
    if (!isNonArrayObject(childNode)) {
      return null
    }
    const path: Path = isEditor(node)
      ? [nodeSegment(childNode, childIndex)]
      : [...parentPath, arrayFieldName, nodeSegment(childNode, childIndex)]
    if (
      isBlock(editor.snapshot, path) &&
      isTextBlock({schema: editor.snapshot.context.schema}, childNode)
    ) {
      return wrapNewPipeline(
        renderElementComponent(childNode, childIndex, false),
        isInNewPipelineForChild(childNode, false, path),
        childNode._key,
      )
    }
    // Fallback for text block nodes without `children`
    if (
      isBlock(editor.snapshot, path) &&
      isTextBlockNode({schema: editor.snapshot.context.schema}, childNode)
    ) {
      return null
    }
    if (
      isBlock(editor.snapshot, path)
        ? !isTextBlockNode(editor.snapshot.context, childNode)
        : !isSpanNode(editor.snapshot.context, childNode)
    ) {
      const objectNode = childNode as PortableTextObject
      // Does `childNode` resolve as a container at this position?
      // (positional override in childContainer.container.of, or global)
      if (resolveContainerForNode(editor, childContainer, objectNode)) {
        return wrapNewPipeline(
          renderElementComponent(objectNode, childIndex, true),
          true,
          childNode._key,
        )
      }
      return wrapNewPipeline(
        renderObjectNodeComponent(objectNode, childIndex),
        isInNewPipelineForChild(childNode, false, path),
        childNode._key,
      )
    }
    if (
      isInline(editor.snapshot, path) &&
      isSpan({schema: editor.snapshot.context.schema}, childNode)
    ) {
      return wrapNewPipeline(
        renderTextComponent(childNode, childIndex),
        isInNewPipelineForChild(childNode, false, path),
        childNode._key,
      )
    }
    // Fallback for span nodes without `text`
    if (
      isInline(editor.snapshot, path) &&
      isSpanNode({schema: editor.snapshot.context.schema}, childNode)
    ) {
      return null
    }
    throw new Error(`Unexpected node type`)
  }

  const chunksRef = useRef<Array<Chunk> | undefined>(undefined)
  let renderChunks: Array<Chunk> | undefined
  if (renderAsChunks || isContainerNode) {
    renderChunks = chunksRef.current
      ? reconcileChildChunks(chunksRef.current, children)
      : buildChunks(children)
    chunksRef.current = renderChunks
  }
  const chunkElementCacheRef = useRef<Map<string, ChunkElementCache> | null>(
    null,
  )
  if (chunkElementCacheRef.current === null) {
    chunkElementCacheRef.current = new Map()
  }
  const chunkElementCache = chunkElementCacheRef.current
  let chunkStart = 0
  const elements = renderChunks
    ? renderChunks.flatMap((chunk) => {
        const start = chunkStart
        chunkStart += chunk.blocks.length
        const hit = getFreshChunkElements(chunkElementCache, chunk, {
          childContainer,
          blockObjects: editor.blockObjects,
          containers: editor.containers,
          textBlocks: editor.textBlocks,
          renderElement,
          renderLeaf,
        })
        if (hit) {
          return hit
        }
        const chunkElements = chunk.blocks.map((child, index) =>
          renderChild(child, start + index),
        )
        chunkElementCache.set(chunk.id, {
          blockObjects: editor.blockObjects,
          childContainer,
          chunk,
          containers: editor.containers,
          elements: chunkElements,
          renderElement,
          renderLeaf,
          textBlocks: editor.textBlocks,
        })
        return chunkElements
      })
    : children.map(renderChild)

  if (renderChunks) {
    const renderedChunkIds = new Set(renderChunks.map((chunk) => chunk.id))
    for (const chunkId of chunkElementCache.keys()) {
      if (!renderedChunkIds.has(chunkId)) {
        chunkElementCache.delete(chunkId)
      }
    }
  }

  if (children.length === 0) {
    // SPIKE: an empty field renders a text block for display and caret only.
    // It is not in the value; its DOM carries the field's path.
    const emptyField = isEditor(node)
      ? getEmptyField(editor.snapshot, [])
      : isContainerNode
        ? getEmptyContainerField(editor.snapshot, parentPath)
        : undefined
    if (emptyField) {
      elements.push(
        <EmptyFieldBlock
          key="empty-field"
          fieldPath={emptyField.fieldPath}
          owner={
            isEditor(node)
              ? {kind: 'root'}
              : {
                  kind: 'container',
                  node: node as PortableTextObject,
                  path: parentPath,
                  placeholder: childContainer?.container.placeholder,
                }
          }
          spanType={editor.snapshot.context.schema.span.name}
          renderLeaf={renderLeaf}
        />,
      )
    }
  }

  if (childContainer && childContainer !== parentContainer) {
    // `useChildren` is running for a node that is itself a registered
    // container. Wrap its children in `ParentContainerContext` (so
    // positional `of` lookups resolve against this container) AND in
    // `NewPipelineContext.Provider value={true}` (so descendants emit
    // the new-pipeline DOM shape).
    return (
      <ParentContainerContext value={childContainer}>
        <NewPipelineContext.Provider value={true}>
          {elements}
        </NewPipelineContext.Provider>
      </ParentContainerContext>
    )
  }

  return <>{elements}</>
}

type ChunkRenderInputs = Pick<
  ChunkElementCache,
  | 'blockObjects'
  | 'childContainer'
  | 'containers'
  | 'textBlocks'
  | 'renderElement'
  | 'renderLeaf'
>

// The lookup lives outside the render callback so the callback's scope never
// references a previous cache entry.
function getFreshChunkElements(
  cache: Map<string, ChunkElementCache>,
  chunk: Chunk,
  inputs: ChunkRenderInputs,
): Array<React.ReactNode> | undefined {
  const cached = cache.get(chunk.id)
  if (
    cached?.chunk === chunk &&
    cached.blockObjects === inputs.blockObjects &&
    cached.childContainer === inputs.childContainer &&
    cached.containers === inputs.containers &&
    cached.textBlocks === inputs.textBlocks &&
    cached.renderElement === inputs.renderElement &&
    cached.renderLeaf === inputs.renderLeaf
  ) {
    return cached.elements
  }
  return undefined
}

type ChunkElementCache = {
  blockObjects: Editor['blockObjects']
  childContainer: ContainerConfig | undefined
  chunk: Chunk
  containers: Editor['containers']
  elements: Array<React.ReactNode>
  renderElement: (props: RenderElementProps) => JSX.Element
  renderLeaf?: (props: RenderLeafProps) => JSX.Element
  textBlocks: Editor['textBlocks']
}

export default useChildren
