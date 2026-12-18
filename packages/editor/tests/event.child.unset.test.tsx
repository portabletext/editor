import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {makeDiff, makePatches, stringifyPatches} from '@sanity/diff-match-patch'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineSchema, type Patch} from '../src'
import {execute} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {EventListenerPlugin} from '../src/plugins'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

describe('event.child.unset', () => {
  test('Scenario: Unsetting span marks', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {
            _type: 'span',
            _key: spanKey,
            text: 'Hello',
            marks: ['strong'],
          },
        ],
        style: 'normal',
        markDefs: [],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: [strong:Hello]',
      )
      expect(patches).toEqual([])
    })

    editor.send({
      type: 'child.unset',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      props: ['marks'],
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: Hello')
      expect(patches).toEqual([
        {
          origin: 'local',
          type: 'unset',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, 'marks'],
        },
        {
          origin: 'local',
          type: 'set',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, 'marks'],
          value: [],
        },
      ])
    })
  })

  test('Scenario: Unsetting span _key', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {
            _type: 'span',
            _key: spanKey,
            text: 'Hello',
            marks: [],
          },
        ],
        style: 'normal',
        markDefs: [],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: Hello')
      expect(patches).toEqual([])
    })

    editor.send({
      type: 'child.unset',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      props: ['_key'],
    })

    await vi.waitFor(() => {
      expect(patches).toEqual([
        {
          origin: 'local',
          type: 'set',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, '_key'],
          value: 'k4',
        },
      ])
    })
  })

  test('Scenario: Unsetting span _type', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {
            _type: 'span',
            _key: spanKey,
            text: 'Hell',
            marks: [],
          },
        ],
        style: 'normal',
        markDefs: [],
      },
    ]
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: Hell')
      expect(patches).toEqual([])
    })

    editor.send({
      type: 'child.unset',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      props: ['_type'],
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'o')

    await vi.waitFor(() => {
      expect(patches).toEqual([
        {
          origin: 'local',
          type: 'diffMatchPatch',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
          value: stringifyPatches(makePatches(makeDiff('Hell', 'Hello'))),
        },
      ])
    })
  })

  test('Scenario: Unsetting span text', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {
            _type: 'span',
            _key: spanKey,
            text: 'Hello',
            marks: [],
          },
        ],
        style: 'normal',
        markDefs: [],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: Hello')
      expect(patches).toEqual([])
    })

    editor.send({
      type: 'child.unset',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      props: ['text'],
    })

    await vi.waitFor(() => {
      expect(patches).toEqual([
        {
          origin: 'local',
          type: 'unset',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        },
        // Normalization restores text to ''
        {
          origin: 'local',
          type: 'set',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
          value: '',
        },
        // Unsetting the entire editor since it was made empty
        {
          origin: 'local',
          type: 'unset',
          path: [],
        },
      ])
    })
  })

  test('Scenario: Unsetting reserved properties on span', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {
            _type: 'span',
            _key: spanKey,
            text: 'Hell',
            marks: ['strong'],
          },
        ],
        style: 'normal',
        markDefs: [],
      },
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'o')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: [strong:Hello|]',
      )
      expect(patches).toEqual([
        {
          origin: 'local',
          type: 'diffMatchPatch',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
          value: stringifyPatches(makePatches(makeDiff('Hell', 'Hello'))),
        },
      ])
    })

    editor.send({
      type: 'child.unset',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      props: ['_type', '_key', 'text', 'marks'],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {
              _type: 'span',
              _key: 'k4',
              text: '',
              marks: [],
            },
          ],
          style: 'normal',
          markDefs: [],
        },
      ])
      expect(patches.slice(1)).toEqual([
        {
          origin: 'local',
          type: 'set',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, '_key'],
          value: 'k4',
        },
        {
          origin: 'local',
          type: 'unset',
          path: [{_key: blockKey}, 'children', {_key: 'k4'}, 'text'],
        },
        // The repair restores text to '' before the next unset runs
        {
          origin: 'local',
          type: 'set',
          path: [{_key: blockKey}, 'children', {_key: 'k4'}, 'text'],
          value: '',
        },
        {
          origin: 'local',
          type: 'unset',
          path: [{_key: blockKey}, 'children', {_key: 'k4'}, 'marks'],
        },
        // Unsetting the entire editor since it was made empty
        {
          origin: 'local',
          type: 'unset',
          path: [],
        },
        {
          origin: 'local',
          type: 'setIfMissing',
          path: [],
          value: [],
        },
        {
          origin: 'local',
          type: 'insert',
          path: [0],
          position: 'before',
          items: [
            {
              _key: blockKey,
              _type: 'block',
              children: [{_type: 'span', _key: 'k4', text: ''}],
              style: 'normal',
              markDefs: [],
            },
          ],
        },
        {
          origin: 'local',
          type: 'set',
          path: [{_key: blockKey}, 'children', {_key: 'k4'}, 'marks'],
          value: [],
        },
      ])
    })

    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: f|')
      expect(patches.slice(9)).toEqual([
        {
          origin: 'local',
          type: 'diffMatchPatch',
          path: [{_key: blockKey}, 'children', {_key: 'k4'}, 'text'],
          value: stringifyPatches(makePatches(makeDiff('', 'f'))),
        },
      ])
    })
  })

  test('Scenario: A Behavior group unsetting span text and then span marks', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
        ],
        style: 'normal',
        markDefs: [],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}],
      }),
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'custom.unset-text-and-marks',
              actions: [
                () => [
                  execute({
                    type: 'child.unset',
                    at: [{_key: blockKey}, 'children', {_key: spanKey}],
                    props: ['text'],
                  }),
                  execute({
                    type: 'child.unset',
                    at: [{_key: blockKey}, 'children', {_key: spanKey}],
                    props: ['marks'],
                  }),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    editor.send({type: 'custom.unset-text-and-marks'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
          style: 'normal',
          markDefs: [],
        },
      ])
    })
  })

  test('Scenario: Unsetting properties on inline object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const imageKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {
            _type: 'span',
            _key: keyGenerator(),
            text: '',
            marks: [],
          },
          {
            _type: 'image',
            _key: imageKey,
            url: 'https://www.sanity.io/logo.svg',
            alt: 'Sanity Logo',
          },
          {
            _type: 'span',
            _key: keyGenerator(),
            text: '',
            marks: [],
          },
        ],
        style: 'normal',
        markDefs: [],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue,
      schemaDefinition: defineSchema({
        inlineObjects: [{name: 'image'}],
      }),
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: {image alt="Sanity Logo" url="https://www.sanity.io/logo.svg"}',
      )
    })

    editor.send({
      type: 'child.unset',
      at: [{_key: blockKey}, 'children', {_key: imageKey}],
      props: ['_type', '_key', 'alt'],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          ...initialValue[0],
          children: [
            {
              ...initialValue[0]!.children[0],
            },
            {
              // _type can't be unset
              _type: 'image',
              // unsetting _key will generate a new _key
              _key: 'k6',
              url: 'https://www.sanity.io/logo.svg',
            },
            {
              ...initialValue[0]!.children[2],
            },
          ],
        },
      ])
    })
  })

  test("Scenario: `child.unset` at a path into a container's data unsets props on the container", async () => {
    const keyGenerator = createTestKeyGenerator()
    const sectionKey = keyGenerator()
    const metadataKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}],
        blockObjects: [
          {
            name: 'section',
            fields: [
              {name: 'title', type: 'string'},
              {name: 'metadata', type: 'array', of: [{type: 'meta'}]},
              {name: 'body', type: 'array', of: [{type: 'block'}]},
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'section',
          _key: sectionKey,
          title: 'foo',
          metadata: [{_type: 'meta', _key: metadataKey}],
          body: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'bar', marks: ['strong']},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'section',
              arrayField: 'body',
              render: ({attributes, children}) => (
                <section {...attributes}>{children}</section>
              ),
            }),
          ]}
        />
      ),
    })

    editor.send({
      type: 'child.unset',
      at: [{_key: sectionKey}, 'metadata', {_key: metadataKey}],
      props: ['title'],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'section',
          _key: sectionKey,
          metadata: [{_type: 'meta', _key: metadataKey}],
          body: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'bar', marks: ['strong']},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})
