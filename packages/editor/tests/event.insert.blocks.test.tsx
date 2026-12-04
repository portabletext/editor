import {isTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineSchema} from '../src'
import {defineBehavior, type InsertPlacement} from '../src/behaviors'
import {BehaviorPlugin} from '../src/plugins'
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

  describe('Inserting blocks with placement auto over an expanded selection', () => {
    test('Scenario: A backward selection from the second block into the first is replaced by the blocks', async () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazBlockKey = keyGenerator()
      const bazSpanKey = keyGenerator()
      const quxBlockKey = keyGenerator()
      const quxSpanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          textBlock(fooBlockKey, fooSpanKey, 'foo'),
          textBlock(barBlockKey, barSpanKey, 'bar'),
        ],
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
            offset: 2,
          },
          focus: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 1,
          },
          backward: true,
        },
      })

      editor.send({
        type: 'insert.blocks',
        placement: 'auto',
        blocks: [
          textBlock(bazBlockKey, bazSpanKey, 'baz'),
          textBlock(quxBlockKey, quxSpanKey, 'qux'),
        ],
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'fbaz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: quxBlockKey,
            children: [
              {_type: 'span', _key: quxSpanKey, text: 'quxr', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: A selection of the whole first block is replaced by the blocks', async () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazBlockKey = keyGenerator()
      const bazSpanKey = keyGenerator()
      const quxBlockKey = keyGenerator()
      const quxSpanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          textBlock(fooBlockKey, fooSpanKey, 'foo'),
          textBlock(barBlockKey, barSpanKey, 'bar'),
        ],
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 3,
          },
        },
      })

      editor.send({
        type: 'insert.blocks',
        placement: 'auto',
        blocks: [
          textBlock(bazBlockKey, bazSpanKey, 'baz'),
          textBlock(quxBlockKey, quxSpanKey, 'qux'),
        ],
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: bazBlockKey,
            children: [
              {_type: 'span', _key: bazSpanKey, text: 'baz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: quxBlockKey,
            children: [
              {_type: 'span', _key: quxSpanKey, text: 'qux', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: barBlockKey,
            children: [
              {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Inserting no blocks leaves the selected text in place', async () => {
      const keyGenerator = createTestKeyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [textBlock(barBlockKey, barSpanKey, 'bar')],
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
            offset: 1,
          },
          focus: {
            path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
            offset: 3,
          },
        },
      })

      editor.send({
        type: 'insert.blocks',
        placement: 'auto',
        blocks: [],
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: barBlockKey,
            children: [
              {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: A collapsed selection in the middle of a block splits it around the blocks', async () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazBlockKey = keyGenerator()
      const bazSpanKey = keyGenerator()
      const quxBlockKey = keyGenerator()
      const quxSpanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          textBlock(fooBlockKey, fooSpanKey, 'foo'),
          textBlock(barBlockKey, barSpanKey, 'bar'),
        ],
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 1,
          },
          focus: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 1,
          },
        },
      })

      editor.send({
        type: 'insert.blocks',
        placement: 'auto',
        blocks: [
          textBlock(bazBlockKey, bazSpanKey, 'baz'),
          textBlock(quxBlockKey, quxSpanKey, 'qux'),
        ],
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'fbaz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: quxBlockKey,
            children: [
              {_type: 'span', _key: quxSpanKey, text: 'quxoo', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: barBlockKey,
            children: [
              {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Undoing once restores the value from before the blocks replaced the selection', async () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazBlockKey = keyGenerator()
      const bazSpanKey = keyGenerator()
      const quxBlockKey = keyGenerator()
      const quxSpanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          textBlock(fooBlockKey, fooSpanKey, 'foo'),
          textBlock(barBlockKey, barSpanKey, 'bar'),
        ],
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 1,
          },
          focus: {
            path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
            offset: 2,
          },
        },
      })

      editor.send({
        type: 'insert.blocks',
        placement: 'auto',
        blocks: [
          textBlock(bazBlockKey, bazSpanKey, 'baz'),
          textBlock(quxBlockKey, quxSpanKey, 'qux'),
        ],
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'fbaz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: quxBlockKey,
            children: [
              {_type: 'span', _key: quxSpanKey, text: 'quxr', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ])
      })

      editor.send({type: 'history.undo'})

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: barBlockKey,
            children: [
              {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Blocks of unknown types leave the document unchanged', async () => {
      const keyGenerator = createTestKeyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({blockObjects: [{name: 'image'}]}),
        initialValue: [textBlock(barBlockKey, barSpanKey, 'bar')],
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
            offset: 1,
          },
          focus: {
            path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
            offset: 2,
          },
        },
      })

      editor.send({
        type: 'insert.blocks',
        placement: 'auto',
        blocks: [{_type: 'unknown'}, {_type: 'unknown'}],
      })

      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: barBlockKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 2,
        },
        backward: false,
      })
    })

    test('Scenario: Blocks of unknown types are skipped and the rest replace the selection', async () => {
      const keyGenerator = createTestKeyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const imageKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({blockObjects: [{name: 'image'}]}),
        initialValue: [textBlock(barBlockKey, barSpanKey, 'bar')],
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
            offset: 1,
          },
          focus: {
            path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
            offset: 2,
          },
        },
      })

      editor.send({
        type: 'insert.blocks',
        placement: 'auto',
        blocks: [{_type: 'unknown'}, {_type: 'image', _key: imageKey}],
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: barBlockKey,
            children: [{_type: 'span', _key: barSpanKey, text: 'b', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {_type: 'image', _key: imageKey},
          {
            _type: 'block',
            _key: 'k6',
            children: [{_type: 'span', _key: barSpanKey, text: 'r', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ])
      })
    })
  })
})

function textBlock(blockKey: string, spanKey: string, text: string) {
  return {
    _type: 'block',
    _key: blockKey,
    children: [{_type: 'span', _key: spanKey, text, marks: []}],
    markDefs: [],
    style: 'normal',
  }
}
