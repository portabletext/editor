import {createContext} from 'react'
import type {RenderPlaceholderFunction} from '../types/editor'

/**
 * SPIKE: carries `renderPlaceholder` from `PortableTextEditable` to the
 * empty root field's slot.
 */
export const RootPlaceholderContext = createContext<
  RenderPlaceholderFunction | undefined
>(undefined)
