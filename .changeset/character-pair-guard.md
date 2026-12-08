---
'@portabletext/plugin-character-pair-decorator': minor
---

feat: add a `guard` prop to `CharacterPairDecoratorPlugin`

`CharacterPairDecoratorPlugin` takes an optional `guard`, an `InputRuleGuard` from `@portabletext/plugin-input-rule` called with the editor `snapshot` after the plugin has matched a pair and before it decorates. Return `false` to leave the pair as typed, `true` to decorate it. This guard blocks the italic pair while the caret is in text marked with the `code` decorator:

```tsx
import {isActiveDecorator} from '@portabletext/editor/selectors'
import {CharacterPairDecoratorPlugin} from '@portabletext/plugin-character-pair-decorator'
import type {InputRuleGuard} from '@portabletext/plugin-input-rule'

const notWhileWritingCode: InputRuleGuard = ({snapshot}) =>
  !isActiveDecorator('code')(snapshot)

function ItalicShortcut() {
  return (
    <CharacterPairDecoratorPlugin
      decorator={({context}) =>
        context.schema.decorators.find((d) => d.name === 'em')?.name
      }
      pair={{char: '_', amount: 1}}
      guard={notWhileWritingCode}
    />
  )
}
```

Plugins without a `guard` decorate every pair they match, as before.
