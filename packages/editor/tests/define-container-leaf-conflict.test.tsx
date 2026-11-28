import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, onTestFinished, test, vi} from 'vitest'
import {NodePlugin} from '../src/plugins/plugin.node'
import {
  defineBlockObject,
  defineContainer,
  defineDecorator,
} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

const cardSchemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'card',
      fields: [
        {name: 'content', type: 'array', of: [{type: 'block'}]},
        {name: 'aside', type: 'array', of: [{type: 'block'}]},
      ],
    },
  ],
})

const calloutSchemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

const factBoxSchemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'fact-box',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

describe('defineContainer / defineBlockObject conflict resolution', () => {
  test('Scenario: Registering the same scope twice as a container with different fields keeps the first registration', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: cardSchemaDefinition,
      initialValue: [],
      children: (
        <>
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'card',
                arrayField: 'content',
              }),
            ]}
          />
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'card',
                arrayField: 'aside',
              }),
            ]}
          />
        </>
      ),
    })

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('already registered'),
    )

    expect(
      editor.getSnapshot().context.containers.get('card')?.field.name,
    ).toBe('content')
  })

  test('Scenario: Registering the same scope twice as a container with the same field warns and keeps the first', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())

    await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: calloutSchemaDefinition,
      initialValue: [],
      children: (
        <>
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'callout',
                arrayField: 'content',
              }),
            ]}
          />
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'callout',
                arrayField: 'content',
              }),
            ]}
          />
        </>
      ),
    })

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('already registered'),
    )
  })

  test('Scenario: Registering the same scope twice as a leaf warns and keeps the first', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())

    await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: calloutSchemaDefinition,
      initialValue: [],
      children: (
        <>
          <NodePlugin
            nodes={[
              defineBlockObject({
                type: 'callout',
                render: ({children}) => <>{children}</>,
              }),
            ]}
          />
          <NodePlugin
            nodes={[
              defineBlockObject({
                type: 'callout',
                render: ({children}) => <>{children}</>,
              }),
            ]}
          />
        </>
      ),
    })

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('already registered'),
    )
  })

  test('Scenario: Registering a scope as a container then a leaf warns and rejects the leaf', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: factBoxSchemaDefinition,
      initialValue: [],
      children: (
        <>
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'fact-box',
                arrayField: 'content',
              }),
            ]}
          />
          <NodePlugin
            nodes={[
              defineBlockObject({
                type: 'fact-box',
                render: ({children}) => <>{children}</>,
              }),
            ]}
          />
        </>
      ),
    })

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('registered as a container'),
    )

    expect(editor.getSnapshot().context.containers.has('fact-box')).toBe(true)
  })

  test('Scenario: Registering a scope as a leaf then a container warns and rejects the container', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: factBoxSchemaDefinition,
      initialValue: [],
      children: (
        <>
          <NodePlugin
            nodes={[
              defineBlockObject({
                type: 'fact-box',
                render: ({children}) => <>{children}</>,
              }),
            ]}
          />
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'fact-box',
                arrayField: 'content',
              }),
            ]}
          />
        </>
      ),
    })

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('registered as a blockObject'),
    )

    expect(editor.getSnapshot().context.containers.has('fact-box')).toBe(false)
  })
})

describe('duplicate registration of a block object and a decorator', () => {
  test('Scenario: The second registration never renders while the first is mounted', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())
    const keyGenerator = createTestKeyGenerator()

    await createTestEditor({
      keyGenerator,
      schemaDefinition: imageSchemaDefinition,
      initialValue: duplicateValue(keyGenerator),
      children: (
        <>
          <NodePlugin nodes={[...firstImage, ...firstStrong]} />
          <NodePlugin nodes={[...secondImage, ...secondStrong]} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="first-image"]'),
      ).not.toBeNull()
      expect(document.querySelector('[data-testid="second-image"]')).toBeNull()
      expect(
        document.querySelector('[data-testid="first-strong"]'),
      ).not.toBeNull()
      expect(document.querySelector('[data-testid="second-strong"]')).toBeNull()
    })
  })

  test('Scenario: When the first registration unmounts, the second takes over', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())
    const keyGenerator = createTestKeyGenerator()
    const initialValue = duplicateValue(keyGenerator)
    const second = [...secondImage, ...secondStrong]

    const {editor, rerender} = await createTestEditor({
      keyGenerator,
      schemaDefinition: imageSchemaDefinition,
      initialValue,
      children: (
        <>
          <NodePlugin nodes={[...firstImage, ...firstStrong]} />
          <NodePlugin nodes={second} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="first-image"]'),
      ).not.toBeNull()
    })

    await rerender({
      keyGenerator,
      schemaDefinition: imageSchemaDefinition,
      initialValue,
      children: (
        <>
          {null}
          <NodePlugin nodes={second} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(document.querySelector('[data-testid="first-image"]')).toBeNull()
      expect(
        document.querySelector('[data-testid="second-image"]'),
      ).not.toBeNull()
      expect(document.querySelector('[data-testid="first-strong"]')).toBeNull()
      expect(
        document.querySelector('[data-testid="second-strong"]'),
      ).not.toBeNull()
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: 'k0', _type: 'image'},
        {
          _key: 'k1',
          _type: 'block',
          children: [
            {_key: 'k2', _type: 'span', text: 'bar', marks: ['strong']},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: When the skipped second registration unmounts, the first stays', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())
    const keyGenerator = createTestKeyGenerator()
    const initialValue = duplicateValue(keyGenerator)
    const first = [...firstImage, ...firstStrong]

    const {editor, rerender} = await createTestEditor({
      keyGenerator,
      schemaDefinition: imageSchemaDefinition,
      initialValue,
      children: (
        <>
          <NodePlugin nodes={first} />
          <NodePlugin nodes={[...secondImage, ...secondStrong]} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="first-image"]'),
      ).not.toBeNull()
    })

    await rerender({
      keyGenerator,
      schemaDefinition: imageSchemaDefinition,
      initialValue,
      children: (
        <>
          <NodePlugin nodes={first} />
          {null}
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="first-image"]'),
      ).not.toBeNull()
      expect(document.querySelector('[data-testid="second-image"]')).toBeNull()
      expect(
        document.querySelector('[data-testid="first-strong"]'),
      ).not.toBeNull()
      expect(document.querySelector('[data-testid="second-strong"]')).toBeNull()
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: 'k0', _type: 'image'},
        {
          _key: 'k1',
          _type: 'block',
          children: [
            {_key: 'k2', _type: 'span', text: 'bar', marks: ['strong']},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: When the first registration re-renders with new nodes, it stays ahead of the second', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())
    const keyGenerator = createTestKeyGenerator()
    const initialValue = duplicateValue(keyGenerator)

    const {rerender} = await createTestEditor({
      keyGenerator,
      schemaDefinition: imageSchemaDefinition,
      initialValue,
      children: (
        <>
          <NodePlugin nodes={firstImage} />
          <NodePlugin nodes={secondImage} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="first-image"]'),
      ).not.toBeNull()
    })

    await rerender({
      keyGenerator,
      schemaDefinition: imageSchemaDefinition,
      initialValue,
      children: (
        <>
          <NodePlugin
            nodes={[
              defineBlockObject({
                type: 'image',
                render: ({attributes, children}) => (
                  <div {...attributes} data-testid="first-image-rerendered">
                    {children}
                  </div>
                ),
              }),
            ]}
          />
          <NodePlugin nodes={secondImage} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="first-image-rerendered"]'),
      ).not.toBeNull()
      expect(document.querySelector('[data-testid="second-image"]')).toBeNull()
    })
  })

  test('Scenario: When the first of two mounts of a shared definition unmounts, the registration in between takes over', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())
    const keyGenerator = createTestKeyGenerator()
    const initialValue = duplicateValue(keyGenerator)

    const {rerender} = await createTestEditor({
      keyGenerator,
      schemaDefinition: imageSchemaDefinition,
      initialValue,
      children: (
        <>
          <NodePlugin nodes={firstImage} />
          <NodePlugin nodes={secondImage} />
          <NodePlugin nodes={firstImage} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="first-image"]'),
      ).not.toBeNull()
      expect(document.querySelector('[data-testid="second-image"]')).toBeNull()
    })

    await rerender({
      keyGenerator,
      schemaDefinition: imageSchemaDefinition,
      initialValue,
      children: (
        <>
          {null}
          <NodePlugin nodes={secondImage} />
          <NodePlugin nodes={firstImage} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(document.querySelector('[data-testid="first-image"]')).toBeNull()
      expect(
        document.querySelector('[data-testid="second-image"]'),
      ).not.toBeNull()
    })
  })

  test('Scenario: When a container unmounts, the rejected leaf of the same scope takes over', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warnSpy.mockRestore())
    const keyGenerator = createTestKeyGenerator()
    const leaf = [
      defineBlockObject({
        type: 'fact-box',
        render: ({attributes, children}) => (
          <div {...attributes} data-testid="fact-box-leaf">
            {children}
          </div>
        ),
      }),
    ]
    const initialValue = [{_key: keyGenerator(), _type: 'fact-box'}]

    const {editor, rerender} = await createTestEditor({
      keyGenerator,
      schemaDefinition: factBoxSchemaDefinition,
      initialValue,
      children: (
        <>
          <NodePlugin
            nodes={[defineContainer({type: 'fact-box', arrayField: 'content'})]}
          />
          <NodePlugin nodes={leaf} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.containers.has('fact-box')).toBe(true)
    })

    await rerender({
      keyGenerator,
      schemaDefinition: factBoxSchemaDefinition,
      initialValue,
      children: (
        <>
          {null}
          <NodePlugin nodes={leaf} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.containers.has('fact-box')).toBe(
        false,
      )
      expect(
        document.querySelector('[data-testid="fact-box-leaf"]'),
      ).not.toBeNull()
    })
  })
})

const imageSchemaDefinition = defineSchema({
  blockObjects: [{name: 'image'}],
  decorators: [{name: 'strong'}],
})

const firstImage = [
  defineBlockObject({
    type: 'image',
    render: ({attributes, children}) => (
      <div {...attributes} data-testid="first-image">
        {children}
      </div>
    ),
  }),
]
const secondImage = [
  defineBlockObject({
    type: 'image',
    render: ({attributes, children}) => (
      <div {...attributes} data-testid="second-image">
        {children}
      </div>
    ),
  }),
]
const firstStrong = [
  defineDecorator({
    type: 'strong',
    render: ({children}) => (
      <strong data-testid="first-strong">{children}</strong>
    ),
  }),
]
const secondStrong = [
  defineDecorator({
    type: 'strong',
    render: ({children}) => <b data-testid="second-strong">{children}</b>,
  }),
]

function duplicateValue(keyGenerator: () => string) {
  return [
    {_key: keyGenerator(), _type: 'image'},
    {
      _key: keyGenerator(),
      _type: 'block',
      children: [
        {_key: keyGenerator(), _type: 'span', text: 'bar', marks: ['strong']},
      ],
      markDefs: [],
      style: 'normal',
    },
  ]
}
