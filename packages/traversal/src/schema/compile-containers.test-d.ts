import {describe, expectTypeOf, test} from 'vitest'
import type {ContainerDeclaration} from './compile-containers'

describe('ContainerDeclaration', () => {
  test('accepts an editor container registration as it is', () => {
    const registration = {
      kind: 'container' as const,
      type: 'callout',
      arrayField: 'content',
      render: (props: {children: unknown}) => props.children,
      of: [
        {
          kind: 'textBlock' as const,
          type: 'block',
          render: (props: {children: unknown}) => props.children,
          of: [
            {kind: 'span' as const, type: 'span'},
            {kind: 'inlineObject' as const, type: 'stock-ticker'},
            {kind: 'decorator' as const, type: 'strong'},
            {kind: 'annotation' as const, type: 'link'},
          ],
        },
        {
          kind: 'blockObject' as const,
          type: '*',
          render: (props: {children: unknown}) => props.children,
        },
      ],
    }

    expectTypeOf(registration).toExtend<ContainerDeclaration>()
  })

  test('rejects an unknown kind', () => {
    expectTypeOf({
      kind: 'contianer' as const,
      type: 'callout',
      arrayField: 'content',
    }).not.toExtend<ContainerDeclaration>()
    expectTypeOf({
      kind: 'container' as const,
      type: 'callout',
      arrayField: 'content',
      of: [{kind: 'textBlok' as const, type: 'block'}],
    }).not.toExtend<ContainerDeclaration>()
  })
})
