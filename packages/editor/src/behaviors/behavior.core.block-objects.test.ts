import {compileSchema, defineSchema} from '@portabletext/schema'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import type {EditorDom} from '../editor/editor-dom'
import {coreBlockObjectBehaviors} from './behavior.core.block-objects'

// The editor adds `children` to a root text block when it loads, so this
// shape only reaches the click guards when they are called directly. The
// guards never read `dom`.
const dom = {} as EditorDom

describe('clicking beside a root text block without children', () => {
  test.each(['block', 'text'])(
    'root block named %s is not treated as a block object',
    (blockName) => {
      const snapshot = createTestSnapshot({
        context: {
          schema: compileSchema(defineSchema({block: {name: blockName}})),
          value: [{_type: blockName, _key: 'k0'}],
        },
      })
      const selection = {
        anchor: {path: [{_key: 'k0'}], offset: 0},
        focus: {path: [{_key: 'k0'}], offset: 0},
      }

      expect(
        coreBlockObjectBehaviors.clickingAboveLonelyBlockObject.guard?.({
          snapshot,
          dom,
          event: {
            type: 'mouse.click',
            position: {
              block: 'start',
              isEditor: true,
              isContainer: false,
              selection,
            },
          },
        }),
      ).toEqual(false)
      expect(
        coreBlockObjectBehaviors.clickingBelowLonelyBlockObject.guard?.({
          snapshot,
          dom,
          event: {
            type: 'mouse.click',
            position: {
              block: 'end',
              isEditor: true,
              isContainer: false,
              selection,
            },
          },
        }),
      ).toEqual(false)
    },
  )
})
