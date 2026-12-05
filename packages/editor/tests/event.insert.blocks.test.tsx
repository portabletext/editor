import {isTextBlock, type PortableTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineSchema} from '../src'
import {
  defineBehavior,
  raise,
  type Behavior,
  type InsertPlacement,
} from '../src/behaviors'
import {BehaviorPlugin, NodePlugin} from '../src/plugins'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'
import {getTextBlockText} from '../src/utils'

describe('event.insert.blocks', () => {
  test('Scenario: Inserting text block with lonely inline object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {
            name: 'image',
            fields: [
              {name: 'src', type: 'string'},
              {name: 'alt', type: 'string'},
            ],
          },
        ],
      }),
    })

    editor.send({
      type: 'insert.blocks',
      placement: 'auto',
      blocks: [
        {
          _key: keyGenerator(),
          children: [
            {
              _type: 'image',
              src: 'https://example.com/image.jpg',
              alt: 'Image',
              _key: keyGenerator(),
            },
          ],
          markDefs: [],
          _type: 'block',
          style: 'normal',
        },
        {
          _key: keyGenerator(),
          children: [
            {
              _type: 'span',
              _key: keyGenerator(),
              text: '',
              marks: [],
            },
          ],
          markDefs: [],
          _type: 'block',
          style: 'normal',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        [
          'B: {image alt="Image" src="https://example.com/image.jpg"}',
          'B: |',
        ].join('\n'),
      )
    })
  })

  describe('Inserting blocks with duplicate _keys', () => {
    async function createTest(options: {
      target:
        | 'text-start'
        | 'text-end'
        | 'text-mid'
        | 'empty text'
        | 'block object'
      placement: InsertPlacement
      select: 'start' | 'end' | 'none'
      useAtProp?: boolean
    }) {
      const keyGenerator = createTestKeyGenerator()
      const imageAKey = keyGenerator()
      const imageBKey = keyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const imageA = {
        _key: imageAKey,
        _type: 'image',
        src: 'https://example.com/image-a.jpg',
      }
      const imageB = {
        _key: imageBKey,
        _type: 'image',
        src: 'https://example.com/image-b.jpg',
      }
      const block = {
        _key: blockKey,
        _type: 'block',
        children: [
          {
            _type: 'span',
            _key: spanKey,
            text:
              options.target === 'text-start' ||
              options.target === 'text-mid' ||
              options.target === 'text-end'
                ? 'foobar'
                : '',
            marks: [],
          },
        ],
        markDefs: [],
        style: 'normal',
      }
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          blockObjects: [
            {name: 'image', fields: [{name: 'src', type: 'string'}]},
          ],
        }),
        initialValue: [imageA, imageB, block],
      })

      const initialSelection =
        options.target === 'empty text' || options.target === 'text-start'
          ? {
              anchor: {
                path: [{_key: blockKey}, 'children', {_key: spanKey}],
                offset: 0,
              },
              focus: {
                path: [{_key: blockKey}, 'children', {_key: spanKey}],
                offset: 0,
              },
              backward: false,
            }
          : options.target === 'text-end'
            ? {
                anchor: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 6,
                },
                focus: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 6,
                },
                backward: false,
              }
            : options.target === 'text-mid'
              ? {
                  anchor: {
                    path: [{_key: blockKey}, 'children', {_key: spanKey}],
                    offset: 3,
                  },
                  focus: {
                    path: [{_key: blockKey}, 'children', {_key: spanKey}],
                    offset: 3,
                  },
                  backward: false,
                }
              : {
                  anchor: {
                    path: [{_key: imageAKey}],
                    offset: 0,
                  },
                  focus: {
                    path: [{_key: imageAKey}],
                    offset: 0,
                  },
                  backward: false,
                }

      if (!options.useAtProp) {
        await userEvent.click(locator)

        editor.send({
          type: 'select',
          at: initialSelection,
        })

        await vi.waitFor(() => {
          expect(editor.getSnapshot().context.selection).toEqual(
            initialSelection,
          )
        })
      }

      editor.send({
        type: 'insert.blocks',
        blocks: [imageA, imageB],
        placement: options.placement,
        select: options.select,
        ...(options.useAtProp ? {at: initialSelection} : {}),
      })

      return {editor, imageA, imageB, block, initialSelection}
    }

    test('Scenario: Inserting duplicate blocks into an empty text block with placement auto and select end gives them new keys', async () => {
      const {editor, imageA, imageB} = await createTest({
        target: 'empty text',
        placement: 'auto',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block given by `at` with placement auto and select end gives them new keys', async () => {
      const {editor, imageA, imageB} = await createTest({
        target: 'empty text',
        placement: 'auto',
        select: 'end',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block with placement auto and select start gives them new keys', async () => {
      const {editor, imageA, imageB} = await createTest({
        target: 'empty text',
        placement: 'auto',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block given by `at` with placement auto and select start gives them new keys', async () => {
      const {editor, imageA, imageB} = await createTest({
        target: 'empty text',
        placement: 'auto',
        select: 'start',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block with placement auto and select none gives them new keys', async () => {
      const {editor, imageA, imageB} = await createTest({
        target: 'empty text',
        placement: 'auto',
        select: 'none',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toBeNull()
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block given by `at` with placement auto and select none gives them new keys', async () => {
      const {editor, imageA, imageB} = await createTest({
        target: 'empty text',
        placement: 'auto',
        select: 'none',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toBeNull()
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block with placement before and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'empty text',
        placement: 'before',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block given by `at` with placement before and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'empty text',
        placement: 'before',
        select: 'end',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block with placement before and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'empty text',
        placement: 'before',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block given by `at` with placement before and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'empty text',
        placement: 'before',
        select: 'start',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block with placement before and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block, initialSelection} =
        await createTest({
          target: 'empty text',
          placement: 'before',
          select: 'none',
        })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual(initialSelection)
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block given by `at` with placement before and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'empty text',
        placement: 'before',
        select: 'none',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toBeNull()
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block with placement after and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'empty text',
        placement: 'after',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block given by `at` with placement after and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'empty text',
        placement: 'after',
        select: 'end',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block with placement after and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'empty text',
        placement: 'after',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block given by `at` with placement after and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'empty text',
        placement: 'after',
        select: 'start',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block with placement after and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block, initialSelection} =
        await createTest({
          target: 'empty text',
          placement: 'after',
          select: 'none',
        })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual(initialSelection)
      })
    })

    test('Scenario: Inserting duplicate blocks into an empty text block given by `at` with placement after and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'empty text',
        placement: 'after',
        select: 'none',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toBeNull()
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object with placement auto and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'auto',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object given by `at` with placement auto and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'auto',
        select: 'end',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object with placement auto and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'auto',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object given by `at` with placement auto and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'auto',
        select: 'start',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object with placement auto and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'auto',
        select: 'none',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: imageA._key}],
            offset: 0,
          },
          focus: {
            path: [{_key: imageA._key}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object given by `at` with placement auto and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'auto',
        select: 'none',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toBeNull()
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object with placement before and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'before',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageA,
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object given by `at` with placement before and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'before',
        select: 'end',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageA,
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object with placement before and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'before',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageA,
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object given by `at` with placement before and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'before',
        select: 'start',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageA,
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object with placement before and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'before',
        select: 'none',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageA,
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: imageA._key}],
            offset: 0,
          },
          focus: {
            path: [{_key: imageA._key}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object given by `at` with placement before and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'before',
        select: 'none',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageA,
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toBeNull()
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object with placement after and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'after',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object given by `at` with placement after and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'after',
        select: 'end',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object with placement after and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'after',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object given by `at` with placement after and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'after',
        select: 'start',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object with placement after and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'after',
        select: 'none',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: imageA._key}],
            offset: 0,
          },
          focus: {
            path: [{_key: imageA._key}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at a block object given by `at` with placement after and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'block object',
        placement: 'after',
        select: 'none',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          imageB,
          block,
        ])

        expect(editor.getSnapshot().context.selection).toBeNull()
      })
    })

    test('Scenario: Inserting duplicate blocks at the start of a text block with placement auto and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-start',
        placement: 'auto',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at the start of a text block given by `at` with placement auto and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-start',
        placement: 'auto',
        select: 'end',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at the start of a text block with placement auto and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-start',
        placement: 'auto',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at the start of a text block given by `at` with placement auto and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-start',
        placement: 'auto',
        select: 'start',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at the start of a text block with placement auto and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block, initialSelection} =
        await createTest({
          target: 'text-start',
          placement: 'auto',
          select: 'none',
        })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toEqual(initialSelection)
      })
    })

    test('Scenario: Inserting duplicate blocks at the start of a text block given by `at` with placement auto and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-start',
        placement: 'auto',
        select: 'none',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          block,
        ])

        expect(editor.getSnapshot().context.selection).toBeNull()
      })
    })

    test('Scenario: Inserting duplicate blocks at the end of a text block with placement auto and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-end',
        placement: 'auto',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at the end of a text block given by `at` with placement auto and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-end',
        placement: 'auto',
        select: 'end',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at the end of a text block with placement auto and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-end',
        placement: 'auto',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at the end of a text block given by `at` with placement auto and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-end',
        placement: 'auto',
        select: 'start',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks at the end of a text block with placement auto and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block, initialSelection} =
        await createTest({
          target: 'text-end',
          placement: 'auto',
          select: 'none',
        })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual(initialSelection)
      })
    })

    test('Scenario: Inserting duplicate blocks at the end of a text block given by `at` with placement auto and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-end',
        placement: 'auto',
        select: 'none',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          block,
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
        ])

        expect(editor.getSnapshot().context.selection).toBeNull()
      })
    })

    test('Scenario: Inserting duplicate blocks in the middle of a text block with placement auto and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-mid',
        placement: 'auto',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          {
            ...block,
            children: [
              {
                ...block.children[0],
                text: 'foo',
              },
            ],
          },
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          {
            ...block,
            _key: 'k8',
            children: [
              {
                ...block.children[0],
                text: 'bar',
              },
            ],
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks in the middle of a text block given by `at` with placement auto and select end gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-mid',
        placement: 'auto',
        select: 'end',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          {
            ...block,
            children: [
              {
                ...block.children[0],
                text: 'foo',
              },
            ],
          },
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          {
            ...block,
            _key: 'k8',
            children: [
              {
                ...block.children[0],
                text: 'bar',
              },
            ],
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k7'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks in the middle of a text block with placement auto and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-mid',
        placement: 'auto',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          {
            ...block,
            children: [
              {
                ...block.children[0],
                text: 'foo',
              },
            ],
          },
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          {
            ...block,
            _key: 'k8',
            children: [
              {
                ...block.children[0],
                text: 'bar',
              },
            ],
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks in the middle of a text block given by `at` with placement auto and select start gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-mid',
        placement: 'auto',
        select: 'start',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          {
            ...block,
            children: [
              {
                ...block.children[0],
                text: 'foo',
              },
            ],
          },
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          {
            ...block,
            _key: 'k8',
            children: [
              {
                ...block.children[0],
                text: 'bar',
              },
            ],
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k6'}],
            offset: 0,
          },
          backward: false,
        })
      })
    })

    test('Scenario: Inserting duplicate blocks in the middle of a text block with placement auto and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block, initialSelection} =
        await createTest({
          target: 'text-mid',
          placement: 'auto',
          select: 'none',
        })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          {
            ...block,
            children: [
              {
                ...block.children[0],
                text: 'foo',
              },
            ],
          },
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          {
            ...block,
            _key: 'k8',
            children: [
              {
                ...block.children[0],
                text: 'bar',
              },
            ],
          },
        ])

        expect(editor.getSnapshot().context.selection).toEqual(initialSelection)
      })
    })

    test('Scenario: Inserting duplicate blocks in the middle of a text block given by `at` with placement auto and select none gives them new keys', async () => {
      const {editor, imageA, imageB, block} = await createTest({
        target: 'text-mid',
        placement: 'auto',
        select: 'none',
        useAtProp: true,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          imageA,
          imageB,
          {
            ...block,
            children: [
              {
                ...block.children[0],
                text: 'foo',
              },
            ],
          },
          // Inserting the same images again will generate new _keys to avoid
          // conflicts
          {
            ...imageA,
            _key: 'k6',
          },
          {
            ...imageB,
            _key: 'k7',
          },
          {
            ...block,
            _key: 'k8',
            children: [
              {
                ...block.children[0],
                text: 'bar',
              },
            ],
          },
        ])

        expect(editor.getSnapshot().context.selection).toBeNull()
      })
    })
  })

  test('Scenario: aborting `insert.block` of a specific block', async () => {
    const {editor} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.block',
              guard: ({snapshot, event}) => {
                if (!isTextBlock(snapshot.context, event.block)) {
                  return false
                }

                const text = getTextBlockText(event.block)

                return text === 'bar'
              },

              actions: [],
            }),
          ]}
        />
      ),
    })

    editor.send({
      type: 'insert.blocks',
      blocks: [
        {
          _type: 'block',
          children: [
            {
              _type: 'span',
              text: 'foo',
            },
          ],
        },
        {
          _type: 'block',
          children: [
            {
              _type: 'span',
              text: 'bar',
            },
          ],
        },
        {
          _type: 'block',
          children: [
            {
              _type: 'span',
              text: 'baz',
            },
          ],
        },
      ],
      placement: 'auto',
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        ['B: foo', 'B: baz|'].join('\n'),
      )
    })
  })

  test('Scenario: Inserting three blocks `before` without a selection', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: fooKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        },
        {
          _type: 'block',
          _key: barKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
        },
      ],
    })

    expect(editor.getSnapshot().context.selection).toEqual(null)

    editor.send({
      type: 'insert.blocks',
      blocks: ['x1', 'x2', 'x3'].map((text) => ({
        _type: 'block',
        children: [{_type: 'span', text}],
      })),
      placement: 'before',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k6',
          children: [{_type: 'span', _key: 'k9', text: 'x1', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'k7',
          children: [{_type: 'span', _key: 'k10', text: 'x2', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'k8',
          children: [{_type: 'span', _key: 'k11', text: 'x3', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
        },
        {
          _type: 'block',
          _key: 'k2',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k3', text: 'bar', marks: []}],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k8'}, 'children', {_key: 'k11'}], offset: 2},
        focus: {path: [{_key: 'k8'}, 'children', {_key: 'k11'}], offset: 2},
        backward: false,
      })
    })
  })

  describe('Inserting at a path with numeric segments', () => {
    const blocks = ['x1', 'x2', 'x3'].map((text) => ({
      _type: 'block',
      children: [{_type: 'span', text}],
    }))

    test('Scenario: Inserting three blocks `before` a numeric `at`', async () => {
      const {editor} = await createEditor()
      const point = {path: [0, 'children', 0], offset: 3}

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'before',
        at: {anchor: point, focus: point},
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          [
            'B: x1',
            'B: x2',
            'B: x3|',
            'B: foo',
            'CALLOUT:',
            '  B: bar',
            '  B: baz',
          ].join('\n'),
        )
      })
    })

    test('Scenario: Inserting three blocks `after` a numeric `at`', async () => {
      const {editor} = await createEditor()
      const point = {path: [0, 'children', 0], offset: 3}

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'after',
        at: {anchor: point, focus: point},
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          [
            'B: foo',
            'B: x1',
            'B: x2',
            'B: x3|',
            'CALLOUT:',
            '  B: bar',
            '  B: baz',
          ].join('\n'),
        )
      })
    })

    test('Scenario: Inserting three blocks `before` a numeric `at` inside a container', async () => {
      const {editor} = await createEditor()
      const point = {path: [1, 'content', 0, 'children', 0], offset: 3}

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'before',
        at: {anchor: point, focus: point},
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          [
            'B: foo',
            'CALLOUT:',
            '  B: x1',
            '  B: x2',
            '  B: x3|',
            '  B: bar',
            '  B: baz',
          ].join('\n'),
        )
      })
    })

    test('Scenario: Inserting three blocks `after` a numeric `at` inside a container', async () => {
      const {editor} = await createEditor()
      const point = {path: [1, 'content', 0, 'children', 0], offset: 3}

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'after',
        at: {anchor: point, focus: point},
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          [
            'B: foo',
            'CALLOUT:',
            '  B: bar',
            '  B: x1',
            '  B: x2',
            '  B: x3|',
            '  B: baz',
          ].join('\n'),
        )
      })
    })

    function createEditor() {
      const keyGenerator = createTestKeyGenerator()
      const fooKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const calloutKey = keyGenerator()
      const barKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazKey = keyGenerator()
      const bazSpanKey = keyGenerator()

      return createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          blockObjects: [
            {
              name: 'callout',
              fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
            },
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: fooKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            ],
          },
          {
            _type: 'callout',
            _key: calloutKey,
            content: [
              {
                _type: 'block',
                _key: barKey,
                style: 'normal',
                markDefs: [],
                children: [
                  {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
                ],
              },
              {
                _type: 'block',
                _key: bazKey,
                style: 'normal',
                markDefs: [],
                children: [
                  {_type: 'span', _key: bazSpanKey, text: 'baz', marks: []},
                ],
              },
            ],
          },
        ],
        children: (
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'callout',
                arrayField: 'content',
                render: ({attributes, children}) => (
                  <div {...attributes}>{children}</div>
                ),
              }),
            ]}
          />
        ),
      })
    }
  })

  describe('Inserting a container followed by more blocks', () => {
    const callout = {
      _type: 'callout',
      content: [{_type: 'block', children: [{_type: 'span', text: 'x2'}]}],
    }
    const x1 = {_type: 'block', children: [{_type: 'span', text: 'x1'}]}
    const x3 = {_type: 'block', children: [{_type: 'span', text: 'x3'}]}

    test('Scenario: Inserting a callout and a text block into an empty editor', async () => {
      const {editor} = await createEditor([])

      editor.send({
        type: 'insert.blocks',
        blocks: [callout, x3],
        placement: 'auto',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['CALLOUT:', '  B: x2', 'B: x3|'].join('\n'),
        )
      })
    })

    test('Scenario: Inserting a callout and a text block `after` a text block', async () => {
      const keyGenerator = createTestKeyGenerator()
      const fooKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const {editor} = await createEditor(
        [
          {
            _type: 'block',
            _key: fooKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            ],
          },
        ],
        keyGenerator,
      )
      const point = {
        path: [{_key: fooKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }

      editor.send({
        type: 'insert.blocks',
        blocks: [callout, x3],
        placement: 'after',
        at: {anchor: point, focus: point},
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: foo', 'CALLOUT:', '  B: x2', 'B: x3|'].join('\n'),
        )
      })
    })

    test('Scenario: Inserting a callout between two text blocks with `auto` inside a text block', async () => {
      const keyGenerator = createTestKeyGenerator()
      const fooKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const {editor} = await createEditor(
        [
          {
            _type: 'block',
            _key: fooKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            ],
          },
        ],
        keyGenerator,
      )
      const point = {
        path: [{_key: fooKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      }

      editor.send({
        type: 'insert.blocks',
        blocks: [x1, callout, x3],
        placement: 'auto',
        at: {anchor: point, focus: point},
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: fx1', 'CALLOUT:', '  B: x2', 'B: x3|oo'].join('\n'),
        )
      })
    })

    test('Scenario: Inserting a callout and a text block `after` a backward selection', async () => {
      const keyGenerator = createTestKeyGenerator()
      const fooKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazKey = keyGenerator()
      const bazSpanKey = keyGenerator()
      const {editor} = await createEditor(
        [
          {
            _type: 'block',
            _key: fooKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            ],
          },
          {
            _type: 'block',
            _key: barKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
            ],
          },
          {
            _type: 'block',
            _key: bazKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: bazSpanKey, text: 'baz', marks: []},
            ],
          },
        ],
        keyGenerator,
      )

      editor.send({
        type: 'insert.blocks',
        blocks: [callout, x3],
        placement: 'after',
        at: {
          anchor: {
            path: [{_key: barKey}, 'children', {_key: barSpanKey}],
            offset: 3,
          },
          focus: {
            path: [{_key: fooKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          backward: true,
        },
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: foo', 'B: bar', 'CALLOUT:', '  B: x2', 'B: x3|', 'B: baz'].join(
            '\n',
          ),
        )
      })
    })

    function createEditor(
      initialValue: Array<PortableTextBlock>,
      keyGenerator = createTestKeyGenerator(),
    ) {
      return createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          blockObjects: [
            {
              name: 'callout',
              fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
            },
          ],
        }),
        initialValue,
        children: (
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'callout',
                arrayField: 'content',
                render: ({attributes, children}) => (
                  <div {...attributes}>{children}</div>
                ),
              }),
            ]}
          />
        ),
      })
    }
  })

  describe('Aborting `insert.block` of one of the blocks', () => {
    const blocks = ['x1', 'x2', 'x3'].map((text) => ({
      _type: 'block',
      children: [{_type: 'span', text}],
    }))

    test('Scenario: Aborting the second of three blocks inserted `after` an explicit `at`', async () => {
      const {editor, fooSpanPath} = await createAbortingEditor('x2')

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'after',
        at: {
          anchor: {path: fooSpanPath, offset: 3},
          focus: {path: fooSpanPath, offset: 3},
        },
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: foo', 'B: x1', 'B: x3|', 'B: bar', 'B: baz'].join('\n'),
        )
      })
    })

    test('Scenario: Aborting the first of three blocks inserted `after` an explicit `at`', async () => {
      const {editor, fooSpanPath} = await createAbortingEditor('x1')

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'after',
        at: {
          anchor: {path: fooSpanPath, offset: 3},
          focus: {path: fooSpanPath, offset: 3},
        },
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: foo', 'B: x2', 'B: x3|', 'B: bar', 'B: baz'].join('\n'),
        )
      })
    })

    test("Scenario: Aborting the first of three blocks inserted `after` an explicit `at` with `select: 'none'`", async () => {
      const {editor, fooSpanPath} = await createAbortingEditor('x1')

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'after',
        select: 'none',
        at: {
          anchor: {path: fooSpanPath, offset: 3},
          focus: {path: fooSpanPath, offset: 3},
        },
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: foo', 'B: x2', 'B: x3', 'B: bar', 'B: baz|'].join('\n'),
        )
      })
    })

    test("Scenario: Aborting the last of three blocks inserted `after` an explicit `at` with `select: 'end'`", async () => {
      const {editor, fooSpanPath} = await createAbortingEditor('x3')

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'after',
        select: 'end',
        at: {
          anchor: {path: fooSpanPath, offset: 3},
          focus: {path: fooSpanPath, offset: 3},
        },
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: foo', 'B: x1', 'B: x2|', 'B: bar', 'B: baz'].join('\n'),
        )
      })
    })

    test('Scenario: Aborting the first of three blocks inserted `before` the selection', async () => {
      const {editor} = await createAbortingEditor('x1')

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'before',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: foo', 'B: bar', 'B: x2', 'B: x3|', 'B: baz'].join('\n'),
        )
      })
    })

    test('Scenario: Aborting the second of three blocks inserted with `auto` inside a text block', async () => {
      const {editor, fooSpanPath} = await createAbortingEditor('x2')

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        at: {
          anchor: {path: fooSpanPath, offset: 1},
          focus: {path: fooSpanPath, offset: 1},
        },
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: fx1', 'B: x3|oo', 'B: bar', 'B: baz'].join('\n'),
        )
      })
    })

    test("Scenario: Aborting the last of three blocks inserted with `auto` inside a text block with `select: 'end'`", async () => {
      const {editor, fooSpanPath} = await createAbortingEditor('x3')

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        select: 'end',
        at: {
          anchor: {path: fooSpanPath, offset: 1},
          focus: {path: fooSpanPath, offset: 1},
        },
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: fx1', 'B: x2|oo', 'B: bar', 'B: baz'].join('\n'),
        )
      })
    })

    test("Scenario: Aborting the last of three blocks inserted with `auto` inside a text block with `select: 'none'`", async () => {
      const {editor, fooSpanPath} = await createAbortingEditor('x3')

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        select: 'none',
        at: {
          anchor: {path: fooSpanPath, offset: 1},
          focus: {path: fooSpanPath, offset: 1},
        },
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: fx1', 'B: x2oo', 'B: bar', 'B: baz|'].join('\n'),
        )
      })
    })

    async function createAbortingEditor(abortedText: string) {
      const keyGenerator = createTestKeyGenerator()
      const fooKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazKey = keyGenerator()
      const bazSpanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          {
            _type: 'block',
            _key: fooKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            ],
          },
          {
            _type: 'block',
            _key: barKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
            ],
          },
          {
            _type: 'block',
            _key: bazKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: bazSpanKey, text: 'baz', marks: []},
            ],
          },
        ],
        children: (
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.block',
                guard: ({snapshot, event}) =>
                  isTextBlock(snapshot.context, event.block) &&
                  getTextBlockText(event.block) === abortedText,
                actions: [],
              }),
            ]}
          />
        ),
      })

      const fooSpanPath = [{_key: fooKey}, 'children', {_key: fooSpanKey}]
      const bazSpanPath = [{_key: bazKey}, 'children', {_key: bazSpanKey}]

      editor.send({
        type: 'select',
        at: {
          anchor: {path: bazSpanPath, offset: 3},
          focus: {path: bazSpanPath, offset: 3},
        },
      })

      return {editor, fooSpanPath}
    }
  })

  describe('Inserting with `auto` over an expanded selection', () => {
    const blocks = ['x1', 'x2', 'x3'].map((text) => ({
      _type: 'block',
      children: [{_type: 'span', text}],
    }))

    test("Scenario: Inserting three blocks with `auto` over a forward selection with `select: 'start'`", async () => {
      const {editor, fooSpanPath, bazSpanPath} = await createEditor()

      editor.send({
        type: 'select',
        at: {
          anchor: {path: fooSpanPath, offset: 1},
          focus: {path: bazSpanPath, offset: 2},
        },
      })
      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: fx1', 'B: x2', 'B: x3z', 'B: qux'].join('\n'),
        )
        expect(editor.getSnapshot().context.selection).toEqual(null)
      })
    })

    test("Scenario: Inserting three blocks with `auto` over a forward selection with `select: 'end'`", async () => {
      const {editor, fooSpanPath, bazSpanPath} = await createEditor()

      editor.send({
        type: 'select',
        at: {
          anchor: {path: fooSpanPath, offset: 1},
          focus: {path: bazSpanPath, offset: 2},
        },
      })
      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: fx1', 'B: x2', 'B: x3|z', 'B: qux'].join('\n'),
        )
        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {path: [{_key: 'k12'}, 'children', {_key: 'k16'}], offset: 2},
          focus: {path: [{_key: 'k12'}, 'children', {_key: 'k16'}], offset: 2},
          backward: false,
        })
      })
    })

    test("Scenario: Inserting three blocks with `auto` over a forward selection with `select: 'none'`", async () => {
      const {editor, fooSpanPath, bazSpanPath} = await createEditor()

      editor.send({
        type: 'select',
        at: {
          anchor: {path: fooSpanPath, offset: 1},
          focus: {path: bazSpanPath, offset: 2},
        },
      })
      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        select: 'none',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: fx1', 'B: x2', 'B: x3z', 'B: qux'].join('\n'),
        )
        expect(editor.getSnapshot().context.selection).toEqual(null)
      })
    })

    test("Scenario: Inserting three blocks with `auto` over a backward selection with `select: 'start'`", async () => {
      const {editor, fooSpanPath, bazSpanPath} = await createEditor()

      editor.send({
        type: 'select',
        at: {
          anchor: {path: bazSpanPath, offset: 2},
          focus: {path: fooSpanPath, offset: 1},
          backward: true,
        },
      })
      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        select: 'start',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: f|x1z', 'B: x2', 'B: x3oo', 'B: qux'].join('\n'),
        )
        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
          focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
          backward: false,
        })
      })
    })

    test("Scenario: Inserting three blocks with `auto` over a backward selection with `select: 'end'`", async () => {
      const {editor, fooSpanPath, bazSpanPath} = await createEditor()

      editor.send({
        type: 'select',
        at: {
          anchor: {path: bazSpanPath, offset: 2},
          focus: {path: fooSpanPath, offset: 1},
          backward: true,
        },
      })
      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        select: 'end',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: fx1z', 'B: x2', 'B: x3|oo', 'B: qux'].join('\n'),
        )
        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {path: [{_key: 'k12'}, 'children', {_key: 'k16'}], offset: 2},
          focus: {path: [{_key: 'k12'}, 'children', {_key: 'k16'}], offset: 2},
          backward: false,
        })
      })
    })

    test("Scenario: Inserting three blocks with `auto` over a backward selection with `select: 'none'`", async () => {
      const {editor, fooSpanPath, bazSpanPath} = await createEditor()

      editor.send({
        type: 'select',
        at: {
          anchor: {path: bazSpanPath, offset: 2},
          focus: {path: fooSpanPath, offset: 1},
          backward: true,
        },
      })
      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        select: 'none',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: fx1z', 'B: x2', 'B: x3oo', 'B: qux'].join('\n'),
        )
        expect(editor.getSnapshot().context.selection).toEqual(null)
      })
    })

    async function createEditor() {
      const keyGenerator = createTestKeyGenerator()
      const fooKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazKey = keyGenerator()
      const bazSpanKey = keyGenerator()
      const quxKey = keyGenerator()
      const quxSpanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          {
            _type: 'block',
            _key: fooKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            ],
          },
          {
            _type: 'block',
            _key: barKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
            ],
          },
          {
            _type: 'block',
            _key: bazKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: bazSpanKey, text: 'baz', marks: []},
            ],
          },
          {
            _type: 'block',
            _key: quxKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: quxSpanKey, text: 'qux', marks: []},
            ],
          },
        ],
      })

      return {
        editor,
        fooSpanPath: [{_key: fooKey}, 'children', {_key: fooSpanKey}],
        bazSpanPath: [{_key: bazKey}, 'children', {_key: bazSpanKey}],
      }
    }
  })

  test('Scenario: inheriting list level and listItem for keyless inserted blocks', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        lists: [{name: 'bullet'}, {name: 'number'}],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          listItem: 'bullet',
          level: 2,
          markDefs: [],
          children: [
            {
              _type: 'span',
              _key: spanKey,
              text: 'foo',
              marks: [],
            },
          ],
        },
      ],
    })

    editor.send({
      type: 'insert.blocks',
      placement: 'after',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
        backward: false,
      },
      blocks: [
        {
          _type: 'block',
          style: 'normal',
          children: [{_type: 'span', text: 'bar'}],
        },
        {
          _type: 'block',
          style: 'normal',
          listItem: 'number',
          level: 1,
          children: [{_type: 'span', text: 'baz'}],
        },
      ],
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        [
          'B level=2 listItem="bullet": foo',
          'B: bar',
          'B level=2 listItem="bullet": baz|',
        ].join('\n'),
      )
    })
  })

  describe('Inserting with `auto` at a path with numeric segments', () => {
    const blocks = ['x1', 'x2', 'x3'].map((text) => ({
      _type: 'block',
      children: [{_type: 'span', text}],
    }))

    test('Scenario: Inserting three blocks with `auto` at a numeric `at` inside a text block', async () => {
      const {editor} = await createEditor()
      const point = {path: [0, 'children', 0], offset: 1}

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        at: {anchor: point, focus: point},
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          [
            'B: fx1',
            'B: x2',
            'B: x3|oo',
            'CALLOUT:',
            '  B: bar',
            '  B: baz',
          ].join('\n'),
        )
      })
    })

    test('Scenario: Inserting three blocks with `auto` at a numeric `at` inside a container', async () => {
      const {editor} = await createEditor()
      const point = {path: [1, 'content', 0, 'children', 0], offset: 1}

      editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
        at: {anchor: point, focus: point},
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          [
            'B: foo',
            'CALLOUT:',
            '  B: bx1',
            '  B: x2',
            '  B: x3|ar',
            '  B: baz',
          ].join('\n'),
        )
      })
    })

    test.fails('Scenario: Inserting a container last with `auto` inside a text block', async () => {
      const {editor} = await createEditor()
      const point = {path: [0, 'children', 0], offset: 1}

      editor.send({
        type: 'insert.blocks',
        blocks: [
          {_type: 'block', children: [{_type: 'span', text: 'x1'}]},
          {
            _type: 'callout',
            content: [
              {_type: 'block', children: [{_type: 'span', text: 'x2'}]},
            ],
          },
        ],
        placement: 'auto',
        at: {anchor: point, focus: point},
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          [
            'B: fx1',
            'CALLOUT:',
            '  B: x2|',
            'B: oo',
            'CALLOUT:',
            '  B: bar',
            '  B: baz',
          ].join('\n'),
        )
      })
    })

    test('Scenario: Aborting a container inserted last with `auto` inside a text block', async () => {
      const {editor} = await createEditor([
        defineBehavior({
          on: 'insert.block',
          guard: ({event}) => event.block._type === 'callout',
          actions: [],
        }),
      ])
      const point = {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1}

      editor.send({type: 'select', at: {anchor: point, focus: point}})
      editor.send({
        type: 'insert.blocks',
        blocks: [
          {_type: 'block', children: [{_type: 'span', text: 'x1'}]},
          {
            _type: 'callout',
            content: [
              {_type: 'block', children: [{_type: 'span', text: 'x2'}]},
            ],
          },
        ],
        placement: 'auto',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: fx1|oo', 'CALLOUT:', '  B: bar', '  B: baz'].join('\n'),
        )
      })
    })

    test('Scenario: Inserting a container last with `auto` inside a container that does not allow it', async () => {
      const {editor} = await createEditor()
      const point = {path: [1, 'content', 0, 'children', 0], offset: 1}

      editor.send({type: 'select', at: {anchor: point, focus: point}})
      editor.send({
        type: 'insert.blocks',
        blocks: [
          {_type: 'block', children: [{_type: 'span', text: 'x1'}]},
          {
            _type: 'callout',
            content: [
              {_type: 'block', children: [{_type: 'span', text: 'x2'}]},
            ],
          },
        ],
        placement: 'auto',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          ['B: foo', 'CALLOUT:', '  B: bx1|ar', '  B: baz'].join('\n'),
        )
      })
    })

    test.fails('Scenario: Inserting a text block last with `auto` inside a text block when a Behavior turns it into a container', async () => {
      const {editor} = await createEditor([
        defineBehavior({
          on: 'insert.block',
          guard: ({snapshot, event}) =>
            isTextBlock(snapshot.context, event.block) &&
            getTextBlockText(event.block) === 'x2',
          actions: [
            ({event}) => [
              raise({
                ...event,
                block: {_type: 'callout', content: [event.block]},
              }),
            ],
          ],
        }),
      ])
      const point = {path: [0, 'children', 0], offset: 1}

      editor.send({
        type: 'insert.blocks',
        blocks: [
          {_type: 'block', children: [{_type: 'span', text: 'x1'}]},
          {_type: 'block', children: [{_type: 'span', text: 'x2'}]},
        ],
        placement: 'auto',
        at: {anchor: point, focus: point},
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(
          [
            'B: fx1',
            'CALLOUT:',
            '  B: x2|',
            'B: oo',
            'CALLOUT:',
            '  B: bar',
            '  B: baz',
          ].join('\n'),
        )
      })
    })

    function createEditor(behaviors: Array<Behavior> = []) {
      const keyGenerator = createTestKeyGenerator()
      const fooKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const calloutKey = keyGenerator()
      const barKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazKey = keyGenerator()
      const bazSpanKey = keyGenerator()

      return createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          blockObjects: [
            {
              name: 'callout',
              fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
            },
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: fooKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            ],
          },
          {
            _type: 'callout',
            _key: calloutKey,
            content: [
              {
                _type: 'block',
                _key: barKey,
                style: 'normal',
                markDefs: [],
                children: [
                  {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
                ],
              },
              {
                _type: 'block',
                _key: bazKey,
                style: 'normal',
                markDefs: [],
                children: [
                  {_type: 'span', _key: bazSpanKey, text: 'baz', marks: []},
                ],
              },
            ],
          },
        ],
        children: (
          <>
            <NodePlugin
              nodes={[
                defineContainer({
                  type: 'callout',
                  arrayField: 'content',
                  render: ({attributes, children}) => (
                    <div {...attributes}>{children}</div>
                  ),
                }),
              ]}
            />
            <BehaviorPlugin behaviors={behaviors} />
          </>
        ),
      })
    }
  })
})
