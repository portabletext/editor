import {compileSchema, defineSchema} from '@portabletext/schema'
import {describe, expect, test, vi} from 'vitest'
import {compileContainers} from './compile-containers'

describe(compileContainers.name, () => {
  const calloutSchema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    }),
  )

  test('pre-resolves a top-level container with no `of` overrides', () => {
    expect(
      compileContainers(calloutSchema, [
        {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
        },
      ]),
    ).toEqual(
      new Map([
        [
          'callout',
          {
            kind: 'container',
            type: 'callout',
            field: {
              name: 'content',
              type: 'array',
              of: [
                {
                  type: 'block',
                  annotations: [],
                  decorators: [],
                  inlineObjects: [],
                  lists: [],
                  styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
                },
              ],
            },
          },
        ],
      ]),
    )
  })

  test('drops a text block entry in `of`', () => {
    expect(
      compileContainers(calloutSchema, [
        {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
          of: [
            {
              kind: 'textBlock',
              type: 'block',
            },
          ],
        },
      ]),
    ).toEqual(
      new Map([
        [
          'callout',
          {
            kind: 'container',
            type: 'callout',
            field: {
              name: 'content',
              type: 'array',
              of: [
                {
                  type: 'block',
                  annotations: [],
                  decorators: [],
                  inlineObjects: [],
                  lists: [],
                  styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
                },
              ],
            },
            of: [],
          },
        ],
      ]),
    )
  })

  test('skips a declaration of the text block type', () => {
    const schema = compileSchema(defineSchema({block: {name: 'myBlock'}}))
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(
        compileContainers(schema, [
          {kind: 'container', type: 'myBlock', arrayField: 'children'},
        ]),
      ).toEqual(new Map())
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: type "myBlock" is the text block type, which holds spans, not blocks. Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('skips a nested declaration of a text block type its parent field renames', () => {
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block', name: 'paragraph'}],
              },
            ],
          },
        ],
      }),
    )
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(
        compileContainers(schema, [
          {
            kind: 'container',
            type: 'callout',
            arrayField: 'content',
            of: [
              {kind: 'container', type: 'paragraph', arrayField: 'children'},
            ],
          },
        ]),
      ).toEqual(
        new Map([
          [
            'callout',
            {
              kind: 'container',
              type: 'callout',
              field: schema.blockObjects[0]!.fields[0],
              of: [],
            },
          ],
        ]),
      )
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: type "paragraph" is the text block type, which holds spans, not blocks (nested inside "callout"). Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('pre-resolves nested containers, attaching resolved fields at each level', () => {
    const tableSchema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'table',
            fields: [
              {
                name: 'rows',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'row',
                    fields: [
                      {
                        name: 'cells',
                        type: 'array',
                        of: [
                          {
                            type: 'object',
                            name: 'cell',
                            fields: [
                              {
                                name: 'content',
                                type: 'array',
                                of: [
                                  {
                                    type: 'block',
                                    annotations: [],
                                    decorators: [],
                                    inlineObjects: [],
                                    lists: [],
                                    styles: [
                                      {
                                        name: 'normal',
                                        title: 'Normal',
                                        value: 'normal',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )
    expect(
      compileContainers(tableSchema, [
        {
          kind: 'container',
          type: 'table',
          arrayField: 'rows',
          of: [
            {
              kind: 'container',
              type: 'row',
              arrayField: 'cells',
              of: [
                {
                  kind: 'container',
                  type: 'cell',
                  arrayField: 'content',
                },
              ],
            },
          ],
        },
      ]),
    ).toEqual(
      new Map([
        [
          'table',
          {
            kind: 'container',
            type: 'table',
            field: {
              name: 'rows',
              type: 'array',
              of: [
                {
                  type: 'object',
                  name: 'row',
                  fields: [
                    {
                      name: 'cells',
                      type: 'array',
                      of: [
                        {
                          type: 'object',
                          name: 'cell',
                          fields: [
                            {
                              name: 'content',
                              type: 'array',
                              of: [
                                {
                                  type: 'block',
                                  annotations: [],
                                  decorators: [],
                                  inlineObjects: [],
                                  lists: [],
                                  styles: [
                                    {
                                      name: 'normal',
                                      title: 'Normal',
                                      value: 'normal',
                                    },
                                  ],
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            of: [
              {
                kind: 'container',
                type: 'row',
                field: {
                  name: 'cells',
                  type: 'array',
                  of: [
                    {
                      type: 'object',
                      name: 'cell',
                      fields: [
                        {
                          name: 'content',
                          type: 'array',
                          of: [
                            {
                              type: 'block',
                              annotations: [],
                              decorators: [],
                              inlineObjects: [],
                              lists: [],
                              styles: [
                                {
                                  name: 'normal',
                                  title: 'Normal',
                                  value: 'normal',
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                of: [
                  {
                    kind: 'container',
                    type: 'cell',
                    field: {
                      name: 'content',
                      type: 'array',
                      of: [
                        {
                          type: 'block',
                          annotations: [],
                          decorators: [],
                          inlineObjects: [],
                          lists: [],
                          styles: [
                            {name: 'normal', title: 'Normal', value: 'normal'},
                          ],
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          },
        ],
      ]),
    )
  })

  test('emits a block-object entry in `of` as a positional block object', () => {
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'image',
                    fields: [
                      {name: 'caption', type: 'array', of: [{type: 'block'}]},
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )

    expect(
      compileContainers(schema, [
        {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
          of: [{kind: 'blockObject', type: 'image'}],
        },
      ]),
    ).toEqual(
      new Map([
        [
          'callout',
          {
            kind: 'container',
            type: 'callout',
            field: {
              name: 'content',
              type: 'array',
              of: [
                {
                  type: 'object',
                  name: 'image',
                  fields: [
                    {
                      name: 'caption',
                      type: 'array',
                      of: [
                        {
                          type: 'block',
                          annotations: [],
                          decorators: [],
                          inlineObjects: [],
                          lists: [],
                          styles: [
                            {name: 'normal', title: 'Normal', value: 'normal'},
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            of: [{kind: 'blockObject', type: 'image'}],
          },
        ],
      ]),
    )
  })

  test('resolves an inline type from the same-name declaration that has the field', () => {
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'a',
            fields: [
              {
                name: 'cells',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'cell',
                    fields: [{name: 'title', type: 'string'}],
                  },
                ],
              },
            ],
          },
          {
            name: 'b',
            fields: [
              {
                name: 'cells',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'cell',
                    fields: [
                      {name: 'content', type: 'array', of: [{type: 'block'}]},
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )

    expect(
      compileContainers(schema, [
        {kind: 'container', type: 'cell', arrayField: 'content'},
      ]),
    ).toEqual(
      new Map([
        [
          'cell',
          {
            kind: 'container',
            type: 'cell',
            field: {
              name: 'content',
              type: 'array',
              of: [
                {
                  type: 'block',
                  annotations: [],
                  decorators: [],
                  inlineObjects: [],
                  lists: [],
                  styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
                },
              ],
            },
          },
        ],
      ]),
    )
  })

  test('resolves an inline type from the same-name declaration whose field can hold block content', () => {
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'a',
            fields: [
              {
                name: 'cells',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'cell',
                    fields: [
                      {name: 'content', type: 'array', of: [{type: 'string'}]},
                    ],
                  },
                ],
              },
            ],
          },
          {
            name: 'b',
            fields: [
              {
                name: 'cells',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'cell',
                    fields: [
                      {name: 'content', type: 'array', of: [{type: 'block'}]},
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )

    expect(
      compileContainers(schema, [
        {kind: 'container', type: 'cell', arrayField: 'content'},
      ]),
    ).toEqual(
      new Map([
        [
          'cell',
          {
            kind: 'container',
            type: 'cell',
            field: {
              name: 'content',
              type: 'array',
              of: [
                {
                  type: 'block',
                  annotations: [],
                  decorators: [],
                  inlineObjects: [],
                  lists: [],
                  styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
                },
              ],
            },
          },
        ],
      ]),
    )
  })

  test('warns with chain context when a nested registration is unresolvable', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const tableSchema = compileSchema(
        defineSchema({
          blockObjects: [
            {
              name: 'table',
              fields: [
                {
                  name: 'rows',
                  type: 'array',
                  of: [
                    {
                      type: 'object',
                      name: 'row',
                      fields: [
                        {
                          name: 'cells',
                          type: 'array',
                          of: [
                            {
                              type: 'object',
                              name: 'cell',
                              fields: [
                                {
                                  name: 'content',
                                  type: 'array',
                                  of: [{type: 'block'}],
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        }),
      )
      const containers = compileContainers(tableSchema, [
        {
          kind: 'container',
          type: 'table',
          arrayField: 'rows',
          of: [
            {
              kind: 'container',
              type: 'row',
              arrayField: 'cells',
              of: [
                {
                  kind: 'container',
                  type: 'cell',
                  // intentionally wrong field name
                  arrayField: 'contents' as 'content',
                },
              ],
            },
          ],
        },
      ])
      // The nested cell is skipped; table + row remain resolved.
      expect(containers).toEqual(
        new Map([
          [
            'table',
            {
              kind: 'container',
              type: 'table',
              field: {
                name: 'rows',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'row',
                    fields: [
                      {
                        name: 'cells',
                        type: 'array',
                        of: [
                          {
                            type: 'object',
                            name: 'cell',
                            fields: [
                              {
                                name: 'content',
                                type: 'array',
                                of: [
                                  {
                                    type: 'block',
                                    annotations: [],
                                    decorators: [],
                                    inlineObjects: [],
                                    lists: [],
                                    styles: [
                                      {
                                        name: 'normal',
                                        title: 'Normal',
                                        value: 'normal',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              of: [
                {
                  kind: 'container',
                  type: 'row',
                  field: {
                    name: 'cells',
                    type: 'array',
                    of: [
                      {
                        type: 'object',
                        name: 'cell',
                        fields: [
                          {
                            name: 'content',
                            type: 'array',
                            of: [
                              {
                                type: 'block',
                                annotations: [],
                                decorators: [],
                                inlineObjects: [],
                                lists: [],
                                styles: [
                                  {
                                    name: 'normal',
                                    title: 'Normal',
                                    value: 'normal',
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  of: [],
                },
              ],
            },
          ],
        ]),
      )
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('(nested inside "table" inside "row")'),
      )
    } finally {
      warnSpy.mockRestore()
    }
  })
})

describe('registration warnings', () => {
  const warningSchema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'table',
          fields: [
            {name: 'rows', type: 'array', of: [{type: 'block'}]},
            {name: 'title', type: 'string'},
            {name: 'tags', type: 'array', of: [{type: 'string'}]},
          ],
        },
      ],
    }),
  )

  test('unknown type names the type, not the field', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const containers = compileContainers(warningSchema, [
        {
          kind: 'container',
          type: 'tabel',
          arrayField: 'rows',
        },
      ])
      expect(containers).toEqual(new Map())
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: type "tabel" not found in the schema. Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('missing field names the field on the (existing) type', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const containers = compileContainers(warningSchema, [
        {
          kind: 'container',
          type: 'table',
          arrayField: 'cols',
        },
      ])
      expect(containers).toEqual(new Map())
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: field "cols" not found on type "table". Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('non-array field is reported as such', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const containers = compileContainers(warningSchema, [
        {
          kind: 'container',
          type: 'table',
          arrayField: 'title',
        },
      ])
      expect(containers).toEqual(new Map())
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: field "title" on type "table" is not an array. Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('primitive-only array warns exactly once', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const containers = compileContainers(warningSchema, [
        {
          kind: 'container',
          type: 'table',
          arrayField: 'tags',
        },
      ])
      expect(containers).toEqual(new Map())
      // Full-calls assertion: pins both the message and that the failure
      // does not double-warn (it used to emit a second, wrong "not
      // found" message).
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: field "tags" on type "table" contains only primitive types and cannot hold block content. Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('an unknown type in `of` warns and is skipped', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const calloutSchema = compileSchema(
        defineSchema({
          blockObjects: [
            {
              name: 'callout',
              fields: [
                {
                  name: 'content',
                  type: 'array',
                  of: [{type: 'block'}, {type: 'image'}],
                },
              ],
            },
            {name: 'image'},
          ],
        }),
      )
      expect(
        compileContainers(calloutSchema, [
          {
            kind: 'container',
            type: 'callout',
            arrayField: 'content',
            of: [
              {kind: 'blockObject', type: 'image'},
              {kind: 'blockObject', type: 'missing'},
            ],
          },
        ]),
      ).toEqual(
        new Map([
          [
            'callout',
            {
              kind: 'container',
              type: 'callout',
              field: {
                name: 'content',
                type: 'array',
                of: [
                  {
                    type: 'block',
                    styles: [
                      {name: 'normal', title: 'Normal', value: 'normal'},
                    ],
                    decorators: [],
                    annotations: [],
                    lists: [],
                    inlineObjects: [],
                  },
                  {type: 'image'},
                ],
              },
              of: [{kind: 'blockObject', type: 'image'}],
            },
          ],
        ]),
      )
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: type "missing" not found in the schema (nested inside "callout"). Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('an editor registration compiles silently, using only its structure', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const schema = compileSchema(
        defineSchema({
          blockObjects: [
            {
              name: 'callout',
              fields: [
                {
                  name: 'content',
                  type: 'array',
                  of: [{type: 'block'}, {type: 'image'}],
                },
              ],
            },
            {name: 'image'},
          ],
          inlineObjects: [{name: 'stock-ticker'}],
          decorators: [{name: 'strong'}],
          annotations: [{name: 'link'}],
        }),
      )
      const render = () => null

      expect(
        compileContainers(schema, [
          {
            kind: 'container',
            type: 'callout',
            arrayField: 'content',
            render,
            of: [
              {
                kind: 'textBlock',
                type: 'block',
                render,
                of: [
                  {kind: 'span', type: 'span', render},
                  {kind: 'inlineObject', type: 'stock-ticker', render},
                  {kind: 'decorator', type: 'strong', render},
                  {kind: 'annotation', type: 'link', render},
                ],
              },
              {kind: 'blockObject', type: '*', render},
              {kind: 'blockObject', type: 'image', render},
            ],
          },
        ]),
      ).toEqual(
        new Map([
          [
            'callout',
            {
              kind: 'container',
              type: 'callout',
              field: {
                name: 'content',
                type: 'array',
                of: [
                  {
                    type: 'block',
                    styles: [
                      {name: 'normal', title: 'Normal', value: 'normal'},
                    ],
                    decorators: [{name: 'strong', value: 'strong'}],
                    annotations: [{name: 'link', fields: []}],
                    lists: [],
                    inlineObjects: [{name: 'stock-ticker', fields: []}],
                  },
                  {type: 'image'},
                ],
              },
              of: [{kind: 'blockObject', type: 'image'}],
            },
          ],
        ]),
      )
      expect(warnSpy).not.toHaveBeenCalled()
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('a type declared twice keeps the first declaration and warns', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(
        compileContainers(warningSchema, [
          {kind: 'container', type: 'table', arrayField: 'rows'},
          {kind: 'container', type: 'table', arrayField: 'tags'},
        ]),
      ).toEqual(
        new Map([
          [
            'table',
            {
              kind: 'container',
              type: 'table',
              field: {
                name: 'rows',
                type: 'array',
                of: [
                  {
                    type: 'block',
                    styles: [
                      {name: 'normal', title: 'Normal', value: 'normal'},
                    ],
                    decorators: [],
                    annotations: [],
                    lists: [],
                    inlineObjects: [],
                  },
                ],
              },
            },
          ],
        ]),
      )
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: type "table" is already declared. Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })
})

describe('the root block name in a container field that does not accept it', () => {
  const renamingSchema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [
            {
              name: 'content',
              type: 'array',
              of: [{type: 'block', name: 'paragraph'}],
            },
          ],
        },
      ],
    }),
  )

  test('a nested `blockObject` entry for the root block name is unknown there', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const containers = compileContainers(renamingSchema, [
        {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
          of: [{kind: 'blockObject', type: 'block'}],
        },
      ])

      expect(containers.get('callout')?.of).toEqual([])
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: type "block" not found in the schema (nested inside "callout"). Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('a nested container declaration for the root block name is unknown there', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const containers = compileContainers(renamingSchema, [
        {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
          of: [{kind: 'container', type: 'block', arrayField: 'children'}],
        },
      ])

      expect(containers.get('callout')?.of).toEqual([])
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: type "block" not found in the schema (nested inside "callout"). Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('a nested container declaration for the name the field renames the text block to is the text block type', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const containers = compileContainers(renamingSchema, [
        {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
          of: [{kind: 'container', type: 'paragraph', arrayField: 'children'}],
        },
      ])

      expect(containers.get('callout')?.of).toEqual([])
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: type "paragraph" is the text block type, which holds spans, not blocks (nested inside "callout"). Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })
})

describe('a container field that declares no text block', () => {
  const noTextBlockSchema = compileSchema(
    defineSchema({
      blockObjects: [
        {name: 'image'},
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'image'}]}],
        },
      ],
    }),
  )

  test('a nested `blockObject` entry for the root block name is unknown there', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const containers = compileContainers(noTextBlockSchema, [
        {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
          of: [{kind: 'blockObject', type: 'block'}],
        },
      ])

      expect(containers.get('callout')?.of).toEqual([])
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: type "block" not found in the schema (nested inside "callout"). Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('a nested container declaration for the root block name is unknown there', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const containers = compileContainers(noTextBlockSchema, [
        {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
          of: [{kind: 'container', type: 'block', arrayField: 'children'}],
        },
      ])

      expect(containers.get('callout')?.of).toEqual([])
      expect(warnSpy.mock.calls).toEqual([
        [
          'compileContainers: type "block" not found in the schema (nested inside "callout"). Declaration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })
})
