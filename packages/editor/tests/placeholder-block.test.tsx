import {
  applyAll,
  diffMatchPatch,
  insert,
  set,
  setIfMissing,
  unset,
  type Patch,
} from '@portabletext/patches'
import {type PortableTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineSchema, type ChangeEvent} from '../src'
import {createPlaceholderBlock} from '../src/internal-utils/create-placeholder-block'
import {EventListenerPlugin} from '../src/plugins'
import {createTestEditor} from '../src/test/vitest'

describe(createPlaceholderBlock.name, () => {
  test('Scenario: Initial value resembling placeholder block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    let foreignValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ]
    const patches: Array<Patch> = []
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: foreignValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]

      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)

      expect(patches).toEqual([
        diffMatchPatch('', 'f', [
          {_key: blockKey},
          'children',
          {_key: spanKey},
          'text',
        ]),
      ])
    })
  })

  test('Scenario: Initial value resembling placeholder block, but with different style', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    let foreignValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
        markDefs: [],
        style: 'h1',
      },
    ]
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      initialValue: foreignValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'f', marks: []}],
          markDefs: [],
          style: 'h1',
        },
      ]

      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)

      expect(patches).toEqual([
        diffMatchPatch('', 'f', [
          {_key: blockKey},
          'children',
          {_key: spanKey},
          'text',
        ]),
      ])
    })
  })

  describe('Placeholder removed by incoming patch', () => {
    test('Scenario: Placeholder removed by incoming patch after the editor sent it', async () => {
      let foreignValue: Array<PortableTextBlock> | undefined
      const patches: Array<Patch> = []
      const keyGenerator = createTestKeyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: foreignValue,
        children: (
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change' && event.origin === 'local') {
                for (const changePatch of event.patches) {
                  const {origin: _, ...patch} = changePatch
                  patches.push(patch)
                  foreignValue = applyAll(foreignValue, [patch])
                }
              }
            }}
          />
        ),
      })
      const placeholderBlock = {
        _type: 'block',
        _key: 'k0',
        children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
        markDefs: [],
        style: 'normal',
      }

      editor.send({type: 'set', at: [{_key: 'k0'}, 'style'], value: 'normal'})

      await vi.waitFor(() => {
        expect(foreignValue).toEqual([placeholderBlock])
      })

      const unsetPatch = unset([{_key: 'k0'}])
      editor.send({
        type: 'apply',
        patches: [{...unsetPatch, origin: 'remote'}],
      })
      foreignValue = applyAll(foreignValue, [unsetPatch])

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'k2',
            children: [{_type: 'span', _key: 'k3', text: '', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ])
        expect(foreignValue).toEqual([])
        expect(patches).toEqual([
          setIfMissing([], []),
          insert([placeholderBlock], 'before', [0]),
          set('normal', [{_key: 'k0'}, 'style']),
        ])
      })
    })

    test('Scenario: Placeholder removed by incoming `insert` after the last index', async () => {
      const keyGenerator = createTestKeyGenerator()
      const patches: Array<Patch> = []
      let foreignValue: Array<PortableTextBlock> | undefined
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: foreignValue,
        children: (
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change' && event.origin === 'local') {
                for (const changePatch of event.patches) {
                  const {origin: _, ...patch} = changePatch
                  patches.push(patch)
                  foreignValue = applyAll(foreignValue, [patch])
                }
              }
            }}
          />
        ),
      })
      const fooBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const barBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const insertPatch = insert([fooBlock, barBlock], 'after', [-1])
      foreignValue = applyAll(foreignValue, [setIfMissing([], []), insertPatch])

      editor.send({type: 'apply', patches: [insertPatch]})

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([fooBlock, barBlock])
      })

      editor.send({type: 'delete.block', at: [{_key: barBlock._key}]})

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([fooBlock])
        expect(foreignValue).toEqual([fooBlock])
        expect(patches).toEqual([unset([{_key: barBlock._key}])])
      })
    })

    test('Scenario: Placeholder removed by incoming `insert` before the first index', async () => {
      const keyGenerator = createTestKeyGenerator()
      const patches: Array<Patch> = []
      let foreignValue: Array<PortableTextBlock> | undefined
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: foreignValue,
        children: (
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change' && event.origin === 'local') {
                for (const changePatch of event.patches) {
                  const {origin: _, ...patch} = changePatch
                  patches.push(patch)
                  foreignValue = applyAll(foreignValue, [patch])
                }
              }
            }}
          />
        ),
      })
      const fooBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const barBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const insertPatch = insert([fooBlock, barBlock], 'before', [0])
      foreignValue = applyAll(foreignValue, [setIfMissing([], []), insertPatch])

      editor.send({type: 'apply', patches: [insertPatch]})

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([fooBlock, barBlock])
      })

      editor.send({type: 'delete.block', at: [{_key: barBlock._key}]})

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([fooBlock])
        expect(foreignValue).toEqual([fooBlock])
        expect(patches).toEqual([unset([{_key: barBlock._key}])])
      })
    })

    test('Scenario: Placeholder removed by incoming `insert` with a null item', async () => {
      const keyGenerator = createTestKeyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
      })
      const fooBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }

      editor.send({
        type: 'apply',
        patches: [insert([fooBlock, null], 'before', [0])],
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([fooBlock])
      })
    })

    test('Scenario: Placeholder removed by incoming `replace` on the first index', async () => {
      const keyGenerator = createTestKeyGenerator()
      const {editor} = await createTestEditor({keyGenerator})
      const fooBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const barBlock = {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      }
      const replacePatch = insert([fooBlock, barBlock], 'replace', [0])

      editor.send({type: 'apply', patches: [replacePatch]})

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([fooBlock, barBlock])
      })
    })

    test('Scenario: Placeholder removed by incoming patch with a foreign value', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      let foreignValue = [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]
      const patches: Array<Patch> = []
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        initialValue: foreignValue,
        children: (
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change' && event.origin === 'local') {
                for (const changePatch of event.patches) {
                  const {origin: _, ...patch} = changePatch
                  patches.push(patch)
                  foreignValue = applyAll(foreignValue, [patch])
                }
              }
            }}
          />
        ),
      })

      const unsetPatch = unset([{_key: blockKey}])
      editor.send({
        type: 'apply',
        patches: [
          {
            ...unsetPatch,
            origin: 'remote',
          },
        ],
      })
      foreignValue = applyAll(foreignValue, [unsetPatch])

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'k4',
            children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ])
        expect(foreignValue).toEqual([])
        expect(patches).toEqual([])
      })

      await userEvent.click(locator)
      await userEvent.type(locator, 'f')

      await vi.waitFor(() => {
        const expectedValue = [
          {
            _type: 'block',
            _key: 'k4',
            children: [{_type: 'span', _key: 'k5', text: 'f', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ]
        expect(editor.getSnapshot().context.value).toEqual(expectedValue)
        expect(foreignValue).toEqual(expectedValue)
      })
    })

    test('Scenario: Undoing placeholder insertion after an incoming patch is a noop', async () => {
      const patches: Array<Patch> = []
      const keyGenerator = createTestKeyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          {
            _type: 'block',
            _key: 'k0',
          },
        ],
        children: (
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change' && event.origin === 'local') {
                for (const changePatch of event.patches) {
                  const {origin: _, ...patch} = changePatch
                  patches.push(patch)
                }
              }
            }}
          />
        ),
      })

      editor.send({
        type: 'apply',
        patches: [
          {
            type: 'unset',
            origin: 'remote',
            path: [{_key: 'k0'}],
          },
        ],
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'k3',
            children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ])
        expect(patches).toEqual([
          {
            type: 'set',
            path: [
              {
                _key: 'k0',
              },
              'children',
            ],
            value: [],
          },
          {
            type: 'setIfMissing',
            path: [
              {
                _key: 'k0',
              },
              'children',
            ],
            value: [],
          },
          {
            type: 'insert',
            path: [
              {
                _key: 'k0',
              },
              'children',
              0,
            ],
            position: 'before',
            items: [
              {
                _type: 'span',
                _key: 'k2',
                text: '',
                marks: [],
              },
            ],
          },
        ])
      })

      editor.send({
        type: 'history.undo',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'k3',
            children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ])
        expect(patches).toEqual([
          {
            type: 'set',
            path: [
              {
                _key: 'k0',
              },
              'children',
            ],
            value: [],
          },
          {
            type: 'setIfMissing',
            path: [
              {
                _key: 'k0',
              },
              'children',
            ],
            value: [],
          },
          {
            type: 'insert',
            path: [
              {
                _key: 'k0',
              },
              'children',
              0,
            ],
            position: 'before',
            items: [
              {
                _type: 'span',
                _key: 'k2',
                text: '',
                marks: [],
              },
            ],
          },
        ])
      })
    })
  })

  test('Scenario: Lonely block object removed by incoming patch', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    let foreignValue: Array<PortableTextBlock> | undefined = [
      {
        _type: 'image',
        _key: imageKey,
      },
    ]
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'image'}],
      }),
      initialValue: foreignValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    await userEvent.click(locator)

    foreignValue = undefined
    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'unset',
          origin: 'remote',
          path: [{_key: imageKey}],
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k3',
          children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])

      expect(patches).toEqual([])
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: 'k3',
          children: [{_type: 'span', _key: 'k4', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]

      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)
      expect(patches).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _type: 'block',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        diffMatchPatch('', 'f', [
          {_key: 'k3'},
          'children',
          {_key: 'k4'},
          'text',
        ]),
      ])
    })
  })

  test('Scenario: Adding and removing text in an empty editor', async () => {
    const patches: Array<Patch> = []
    const {editor, locator} = await createTestEditor({
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
              }
            }
          }}
        />
      ),
    })

    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])

      expect(patches).toEqual([
        // The editor is set up
        setIfMissing([], []),
        // A placeholder block is inserted
        insert(
          [
            {
              _type: 'block',
              _key: 'k0',
              children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        // The text is added
        diffMatchPatch('', 'f', [
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          'text',
        ]),
      ])
    })

    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])

      expect(patches.slice(3)).toEqual([
        // The text is deleted
        diffMatchPatch('f', '', [
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          'text',
        ]),
        // The editor is reset
        unset([]),
      ])
    })

    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])

      expect(patches.slice(5)).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _type: 'block',
              _key: 'k0',
              children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        diffMatchPatch('', 'f', [
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          'text',
        ]),
      ])
    })
  })

  test('Scenario: Setting custom props on placeholder after clearing it', async () => {
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        block: {fields: [{name: 'foo', type: 'string'}]},
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)
      expect(patches).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _type: 'block',
              _key: 'k0',
              children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        diffMatchPatch('', 'f', [
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          'text',
        ]),
      ])
    })

    await userEvent.keyboard('{Backspace}')

    editor.send({
      type: 'block.set',
      at: [{_key: 'k0'}],
      props: {
        foo: 'bar',
      },
    })

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
          foo: 'bar',
          markDefs: [],
          style: 'normal',
        },
      ]
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue, 'Unexpected foreign value').toEqual(expectedValue)

      expect(patches.slice(3)).toEqual([
        diffMatchPatch('f', '', [
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          'text',
        ]),
        unset([]),
        setIfMissing([], []),
        insert(
          [
            {
              _type: 'block',
              _key: 'k0',
              children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        set('bar', [{_key: 'k0'}, 'foo']),
      ])
    })
  })

  test('Scenario: Setting properties on the placeholder to their pristine values and typing', async () => {
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const placeholder = {
      _type: 'block',
      _key: 'k0',
      children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }

    editor.send({type: 'set', at: [{_key: 'k0'}, 'style'], value: 'normal'})
    editor.send({type: 'set', at: [{_key: 'k0'}, 'markDefs'], value: []})
    editor.send({
      type: 'set',
      at: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'marks'],
      value: [],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([placeholder])
      expect(foreignValue).toEqual([placeholder])
      expect(patches).toEqual([
        setIfMissing([], []),
        insert([placeholder], 'before', [0]),
        set('normal', [{_key: 'k0'}, 'style']),
        set([], [{_key: 'k0'}, 'markDefs']),
        set([], [{_key: 'k0'}, 'children', {_key: 'k1'}, 'marks']),
      ])
    })

    editor.send({
      type: 'insert.text',
      at: [{_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 0,
      text: 'f',
    })

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)
      expect(patches.slice(5)).toEqual([
        diffMatchPatch('', 'f', [
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          'text',
        ]),
      ])
    })
  })

  test('Scenario: A remote root insert after setting a property on the placeholder to its pristine value', async () => {
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const placeholder = {
      _type: 'block',
      _key: 'k0',
      children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }

    editor.send({type: 'set', at: [{_key: 'k0'}, 'style'], value: 'normal'})

    await vi.waitFor(() => {
      expect(foreignValue).toEqual([placeholder])
      expect(patches).toEqual([
        setIfMissing([], []),
        insert([placeholder], 'before', [0]),
        set('normal', [{_key: 'k0'}, 'style']),
      ])
    })

    const fooBlock = {
      _type: 'block',
      _key: keyGenerator(),
      children: [{_type: 'span', _key: keyGenerator(), text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const remoteInsert = insert([fooBlock], 'after', [0])
    foreignValue = applyAll(foreignValue, [remoteInsert])
    editor.send({
      type: 'apply',
      patches: [{...remoteInsert, origin: 'remote'}],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        placeholder,
        fooBlock,
      ])
    })
    expect(foreignValue).toEqual([placeholder, fooBlock])
    expect(patches).toEqual([
      setIfMissing([], []),
      insert([placeholder], 'before', [0]),
      set('normal', [{_key: 'k0'}, 'style']),
    ])
  })

  test('Scenario: Deleting back to an empty paragraph this editor sent while it was pristine', async () => {
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const {editor, locator} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const placeholder = {
      _type: 'block',
      _key: 'k0',
      children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }

    editor.send({type: 'set', at: [{_key: 'k0'}, 'style'], value: 'normal'})

    await vi.waitFor(() => {
      expect(foreignValue).toEqual([placeholder])
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      expect(foreignValue).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })

    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([placeholder])
      expect(foreignValue).toEqual(undefined)
      expect(patches).toEqual([
        setIfMissing([], []),
        insert([placeholder], 'before', [0]),
        set('normal', [{_key: 'k0'}, 'style']),
        diffMatchPatch('', 'f', [
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          'text',
        ]),
        diffMatchPatch('f', '', [
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          'text',
        ]),
        unset([]),
      ])
    })
  })

  test("Scenario: Typing into a collaborator's empty paragraph in an empty field", async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const emptyParagraph = {
      _type: 'block',
      _key: blockKey,
      children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const remotePatches = [
      setIfMissing([], []),
      insert([emptyParagraph], 'before', [0]),
    ]
    foreignValue = applyAll(foreignValue, remotePatches)
    editor.send({
      type: 'apply',
      patches: remotePatches.map((patch) => ({...patch, origin: 'remote'})),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([emptyParagraph])
    })

    editor.send({
      type: 'insert.text',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 0,
      text: 'f',
    })

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)
      expect(patches).toEqual([
        diffMatchPatch('', 'f', [
          {_key: blockKey},
          'children',
          {_key: spanKey},
          'text',
        ]),
      ])
    })
  })

  test('Scenario: A collaborator adds a block after their empty paragraph in an empty field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const emptyBlockKey = keyGenerator()
    const emptySpanKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const emptyParagraph = {
      _type: 'block',
      _key: emptyBlockKey,
      children: [{_type: 'span', _key: emptySpanKey, text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const fooBlock = {
      _type: 'block',
      _key: fooBlockKey,
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const firstPatches = [
      setIfMissing([], []),
      insert([emptyParagraph], 'before', [0]),
    ]
    foreignValue = applyAll(foreignValue, firstPatches)
    editor.send({
      type: 'apply',
      patches: firstPatches.map((patch) => ({...patch, origin: 'remote'})),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([emptyParagraph])
    })

    const secondPatch = insert([fooBlock], 'after', [0])
    foreignValue = applyAll(foreignValue, [secondPatch])
    editor.send({
      type: 'apply',
      patches: [{...secondPatch, origin: 'remote'}],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        emptyParagraph,
        fooBlock,
      ])
      expect(foreignValue).toEqual([emptyParagraph, fooBlock])
      expect(patches).toEqual([])
    })
  })

  test('Scenario: A collaborator filling an empty field emits only their remote change and adds no undo step', async () => {
    const keyGenerator = createTestKeyGenerator()
    const changes: Array<ChangeEvent> = []
    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change') {
              changes.push(event)
            }
          }}
        />
      ),
    })
    const fooBlock = {
      _type: 'block',
      _key: keyGenerator(),
      children: [{_type: 'span', _key: keyGenerator(), text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }

    editor.send({
      type: 'apply',
      patches: [
        {...setIfMissing([], []), origin: 'remote'},
        {...insert([fooBlock], 'before', [0]), origin: 'remote'},
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([fooBlock])
      expect(changes).toEqual([
        {
          type: 'change',
          origin: 'remote',
          operations: [
            {type: 'unset', path: [{_key: 'k0'}]},
            {type: 'set', path: [], value: []},
            {type: 'insert', path: [0], node: fooBlock, position: 'before'},
          ],
        },
      ])
    })

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([fooBlock])
    expect(changes).toHaveLength(1)
  })

  test("Scenario: A collaborator's patches that leave an empty field empty keep the placeholder and the caret and emit nothing", async () => {
    const keyGenerator = createTestKeyGenerator()
    const changes: Array<ChangeEvent> = []
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change') {
              changes.push(event)
            }
          }}
        />
      ),
    })
    const placeholderBlock = {
      _type: 'block',
      _key: 'k0',
      children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const caret = {
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      backward: false,
    }

    await userEvent.click(locator)
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual(caret)
    })

    const fooBlockKey = keyGenerator()
    editor.send({
      type: 'apply',
      patches: [
        {...setIfMissing([], []), origin: 'remote'},
        {
          ...insert(
            [
              {
                _type: 'block',
                _key: fooBlockKey,
                children: [
                  {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
            'before',
            [0],
          ),
          origin: 'remote',
        },
        {...unset([{_key: fooBlockKey}]), origin: 'remote'},
      ],
    })

    expect(editor.getSnapshot().context.value).toEqual([placeholderBlock])
    expect(editor.getSnapshot().context.selection).toEqual(caret)
    expect(changes).toEqual([])

    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      expect(changes).toEqual([
        {
          type: 'change',
          origin: 'local',
          operations: [
            {
              type: 'insert.text',
              path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
              offset: 0,
              text: 'f',
            },
          ],
          patches: [
            {...setIfMissing([], []), origin: 'local'},
            {...insert([placeholderBlock], 'before', [0]), origin: 'local'},
            {
              ...diffMatchPatch('', 'f', [
                {_key: 'k0'},
                'children',
                {_key: 'k1'},
                'text',
              ]),
              origin: 'local',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A collaborator unsetting the field after the placeholder was sent gives a new placeholder that the next edit sends', async () => {
    const keyGenerator = createTestKeyGenerator()
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      expect(foreignValue).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })

    foreignValue = undefined
    editor.send({type: 'apply', patches: [{...unset([]), origin: 'remote'}]})
    patches.splice(0)

    const newPlaceholderBlock = {
      _type: 'block',
      _key: 'k2',
      children: [{_type: 'span', _key: 'k3', text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([newPlaceholderBlock])
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'b')

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: 'k2',
          children: [{_type: 'span', _key: 'k3', text: 'b', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)
      expect(patches).toEqual([
        setIfMissing([], []),
        insert([newPlaceholderBlock], 'before', [0]),
        diffMatchPatch('', 'b', [
          {_key: 'k2'},
          'children',
          {_key: 'k3'},
          'text',
        ]),
      ])
    })
  })

  test("Scenario: A collaborator inserts a block with the placeholder's key and then sets a property on it", async () => {
    const keyGenerator = createTestKeyGenerator()
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const remotePatches = [
      setIfMissing([], []),
      insert(
        [
          {
            _type: 'block',
            _key: 'k0',
            children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
        'before',
        [0],
      ),
      set('h1', [{_key: 'k0'}, 'style']),
    ]
    foreignValue = applyAll(foreignValue, remotePatches)
    editor.send({
      type: 'apply',
      patches: remotePatches.map((patch) => ({...patch, origin: 'remote'})),
    })

    const expectedValue = [
      {
        _type: 'block',
        _key: 'k0',
        children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
        markDefs: [],
        style: 'h1',
      },
    ]
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
    })
    expect(foreignValue).toEqual(expectedValue)
    expect(patches).toEqual([])
  })

  test("Scenario: A collaborator inserts a block and then replaces it with a block with the placeholder's key and sets a property on it", async () => {
    const keyGenerator = createTestKeyGenerator()
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const fooBlock = {
      _type: 'block',
      _key: fooBlockKey,
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const remotePatches = [
      setIfMissing([], []),
      insert([fooBlock], 'before', [0]),
      set({...fooBlock, _key: 'k0'}, [{_key: fooBlockKey}]),
      set('h1', [{_key: 'k0'}, 'style']),
    ]
    foreignValue = applyAll(foreignValue, remotePatches)
    editor.send({
      type: 'apply',
      patches: remotePatches.map((patch) => ({...patch, origin: 'remote'})),
    })

    const expectedValue = [
      {
        _type: 'block',
        _key: 'k0',
        children: [{_type: 'span', _key: 'k3', text: 'foo', marks: []}],
        markDefs: [],
        style: 'h1',
      },
    ]
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
    })
    expect(foreignValue).toEqual(expectedValue)
    expect(patches).toEqual([])
  })

  test("Scenario: A collaborator's patch addressing the placeholder's key in an empty field leaves the placeholder unchanged and emits nothing", async () => {
    const keyGenerator = createTestKeyGenerator()
    const changes: Array<ChangeEvent> = []
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change') {
              changes.push(event)
            }
          }}
        />
      ),
    })
    const placeholderBlock = {
      _type: 'block',
      _key: 'k0',
      children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }

    editor.send({
      type: 'apply',
      patches: [{...set('h1', [{_key: 'k0'}, 'style']), origin: 'remote'}],
    })

    expect(editor.getSnapshot().context.value).toEqual([placeholderBlock])
    expect(changes).toEqual([])

    await userEvent.click(locator)
    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      expect(changes).toEqual([
        {
          type: 'change',
          origin: 'local',
          operations: [
            {
              type: 'insert.text',
              path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
              offset: 0,
              text: 'f',
            },
          ],
          patches: [
            {...setIfMissing([], []), origin: 'local'},
            {...insert([placeholderBlock], 'before', [0]), origin: 'local'},
            {
              ...diffMatchPatch('', 'f', [
                {_key: 'k0'},
                'children',
                {_key: 'k1'},
                'text',
              ]),
              origin: 'local',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Typing into an empty paragraph a remote `set` replaced the value with', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    let foreignValue: Array<PortableTextBlock> | undefined = [
      {
        _type: 'block',
        _key: fooBlockKey,
        children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ]
    const patches: Array<Patch> = []
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: foreignValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const emptyParagraph = {
      _type: 'block',
      _key: blockKey,
      children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const setPatch = set([emptyParagraph], [])
    foreignValue = applyAll(foreignValue, [setPatch])
    editor.send({
      type: 'apply',
      patches: [{...setPatch, origin: 'remote'}],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([emptyParagraph])
    })

    editor.send({
      type: 'insert.text',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 0,
      text: 'f',
    })

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)
      expect(patches).toEqual([
        diffMatchPatch('', 'f', [
          {_key: blockKey},
          'children',
          {_key: spanKey},
          'text',
        ]),
      ])
    })
  })

  test('Scenario: Deleting the placeholder block and typing', async () => {
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    editor.send({type: 'delete.block', at: [{_key: 'k0'}]})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k2',
          children: [{_type: 'span', _key: 'k3', text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(patches).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _type: 'block',
              _key: 'k0',
              children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        unset([{_key: 'k0'}]),
        unset([]),
      ])
      expect(foreignValue, 'Unexpected foreign value').toEqual(undefined)
    })

    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: 'k2',
          children: [{_type: 'span', _key: 'k3', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)
      expect(patches.slice(4)).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _type: 'block',
              _key: 'k2',
              children: [{_type: 'span', _key: 'k3', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        diffMatchPatch('', 'f', [
          {_key: 'k2'},
          'children',
          {_key: 'k3'},
          'text',
        ]),
      ])
    })
  })

  test('Scenario: Replacing all block objects with a text block', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const imageKeyA = keyGenerator()
    const imageKeyB = keyGenerator()
    let foreignValue: Array<PortableTextBlock> | undefined = [
      {_type: 'image', _key: imageKeyA},
      {_type: 'image', _key: imageKeyB},
    ]
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: foreignValue,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'image'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    await userEvent.click(locator)

    const imagesSelection = {
      anchor: {path: [{_key: imageKeyA}], offset: 0},
      focus: {path: [{_key: imageKeyB}], offset: 0},
    }

    editor.send({type: 'select', at: imagesSelection})

    const dataTransfer = new DataTransfer()
    dataTransfer.setData('text/plain', 'foo')

    editor.send({
      type: 'clipboard.paste',
      originEvent: {dataTransfer},
      position: {selection: imagesSelection},
    })

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: 'k4',
          children: [{_type: 'span', _key: 'k5', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)
      expect(patches).toEqual([
        unset([{_key: imageKeyB}]),
        unset([{_key: imageKeyA}]),
        unset([]),
        setIfMissing([], []),
        insert(
          [
            {
              _type: 'block',
              _key: 'k4',
              children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        set([], [{_key: 'k4'}, 'markDefs']),
        setIfMissing([], [{_key: 'k4'}, 'children']),
        insert([{_type: 'span', _key: 'k8', text: 'foo', marks: []}], 'after', [
          {_key: 'k4'},
          'children',
          {_key: 'k5'},
        ]),
        diffMatchPatch('', 'foo', [
          {_key: 'k4'},
          'children',
          {_key: 'k5'},
          'text',
        ]),
        unset([{_key: 'k4'}, 'children', {_key: 'k8'}]),
      ])
    })
  })

  test('Scenario: Deleting lonely block object and typing', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    let foreignValue = [
      {
        _type: 'image',
        _key: imageKey,
      },
    ]
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: foreignValue,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'image'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    await userEvent.click(locator)
    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k3',
          children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: 'k3'}, 'children', {_key: 'k4'}],
          offset: 0,
        },
        focus: {
          path: [{_key: 'k3'}, 'children', {_key: 'k4'}],
          offset: 0,
        },
        backward: false,
      })
      expect(patches).toEqual([unset([{_key: imageKey}]), unset([])])
      expect(foreignValue, 'Unexpected foreign value').toEqual(undefined)
    })

    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: 'k3',
          children: [{_type: 'span', _key: 'k4', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)

      expect(patches.slice(2)).toEqual([
        // The editor is reset
        setIfMissing([], []),
        // A placeholder block is inserted
        insert(
          [
            {
              _type: 'block',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        // The text is added
        diffMatchPatch('', 'f', [
          {_key: 'k3'},
          'children',
          {_key: 'k4'},
          'text',
        ]),
      ])
    })
  })

  test('Scenario: Undoing the deletion of the placeholder and typing', async () => {
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const placeholder = {
      _type: 'block',
      _key: 'k0',
      children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }

    editor.send({type: 'delete.block', at: [{_key: 'k0'}]})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k2',
          children: [{_type: 'span', _key: 'k3', text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(patches).toEqual([
        setIfMissing([], []),
        insert([placeholder], 'before', [0]),
        unset([{_key: 'k0'}]),
        unset([]),
      ])
      expect(foreignValue).toEqual(undefined)
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([placeholder])
      expect(patches.slice(4)).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _type: 'block',
              _key: 'k2',
              children: [{_type: 'span', _key: 'k3', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        unset([{_key: 'k2'}]),
        unset([]),
        setIfMissing([], []),
        insert([placeholder], 'before', [0]),
      ])
      expect(foreignValue).toEqual([placeholder])
    })

    editor.send({type: 'insert.text', text: 'f'})

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]
      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)
      expect(patches.slice(10)).toEqual([
        diffMatchPatch('', 'f', [
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          'text',
        ]),
      ])
    })
  })

  test.fails('Scenario: Redoing the deletion of a lonely block object', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    let foreignValue: Array<PortableTextBlock> | undefined = [
      {_type: 'image', _key: imageKey},
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: foreignValue,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'image'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const placeholder = {
      _type: 'block',
      _key: 'k3',
      children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
      markDefs: [],
      style: 'normal',
    }

    editor.send({type: 'delete.block', at: [{_key: imageKey}]})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([placeholder])
      expect(patches).toEqual([unset([{_key: imageKey}]), unset([])])
      expect(foreignValue).toEqual(undefined)
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_type: 'image', _key: imageKey},
      ])
      expect(foreignValue).toEqual([{_type: 'image', _key: imageKey}])
    })

    editor.send({type: 'history.redo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([placeholder])
      expect(foreignValue).toEqual(undefined)
    })
  })

  describe('Placeholder can be represented by a custom React Node', () => {
    test('Scenario: Custom placeholder renders with no initial value', async () => {
      const renderPlaceholder = () => <div>Placeholder</div>
      const {locator} = await createTestEditor({
        editableProps: {renderPlaceholder},
      })

      await vi.waitFor(() => {
        expect(locator.getByText('Placeholder')).toBeInTheDocument()
      })
    })

    test('Scenario: Custom placeholder renders for an initial empty text block', async () => {
      const renderPlaceholder = () => <div>Placeholder</div>
      const {locator} = await createTestEditor({
        initialValue: [
          {
            _type: 'block',
            _key: 'k0',
            children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
        editableProps: {renderPlaceholder},
      })

      await vi.waitFor(() => {
        expect(locator.getByText('Placeholder')).toBeInTheDocument()
      })
    })

    test('Scenario: Custom placeholder does not render for an initial empty heading', async () => {
      const renderPlaceholder = () => <div>Placeholder</div>
      const {locator} = await createTestEditor({
        schemaDefinition: defineSchema({
          styles: [{name: 'h1'}],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: 'k0',
            children: [{_type: 'span', _key: 'k1', text: '', marks: []}],
            markDefs: [],
            style: 'h1',
          },
        ],
        editableProps: {renderPlaceholder},
      })

      await vi.waitFor(() => {
        expect(locator.getByText('Placeholder')).not.toBeInTheDocument()
      })
    })
  })
})

test('Scenario: Lonely block object removed by a remote `unset`', async () => {
  const patches: Array<Patch> = []
  const keyGenerator = createTestKeyGenerator()
  const imageKey = keyGenerator()
  let foreignValue: Array<PortableTextBlock> | undefined = [
    {
      _type: 'image',
      _key: imageKey,
    },
  ]
  const {editor, locator} = await createTestEditor({
    keyGenerator,
    initialValue: foreignValue,
    schemaDefinition: defineSchema({
      blockObjects: [{name: 'image'}],
    }),
    children: (
      <EventListenerPlugin
        on={(event) => {
          if (event.type === 'change' && event.origin === 'local') {
            for (const changePatch of event.patches) {
              const {origin: _, ...patch} = changePatch
              patches.push(patch)
              foreignValue = applyAll(foreignValue, [patch])
            }
          }
        }}
      />
    ),
  })

  await userEvent.click(locator)

  foreignValue = undefined
  editor.send({type: 'apply', patches: [unset([{_key: imageKey}])]})

  await vi.waitFor(() => {
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k3',
        children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(patches).toEqual([])
  })

  await userEvent.click(locator)
  await userEvent.type(locator, 'f')

  await vi.waitFor(() => {
    const expectedValue = [
      {
        _type: 'block',
        _key: 'k3',
        children: [{_type: 'span', _key: 'k4', text: 'f', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ]
    expect(editor.getSnapshot().context.value).toEqual(expectedValue)
    expect(foreignValue).toEqual(expectedValue)
    expect(patches).toEqual([
      setIfMissing([], []),
      insert(
        [
          {
            _type: 'block',
            _key: 'k3',
            children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
        'before',
        [0],
      ),
      diffMatchPatch('', 'f', [{_key: 'k3'}, 'children', {_key: 'k4'}, 'text']),
    ])
  })
})
