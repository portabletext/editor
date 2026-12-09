Feature: Markdown Behaviors

  Background:
    Given a global keymap

  Scenario: Automatic blockquote
    Given the editor state is "B: >"
    When the editor is focused
    And "{Space}" is pressed
    Then the editor state is "B style=\"blockquote\": |"

  Scenario: Automatic blockquote not toggled by space in the beginning
    Given the editor state is "B: >"
    When the editor is focused
    And the caret is put before ">"
    When "{Space}" is pressed
    Then the editor state is "B:  |>"

  Scenario: Automatic blockquote in non-empty block
    Given the editor state is "B: >foo"
    When the editor is focused
    And the caret is put before "f"
    And "{Space}" is pressed
    Then the editor state is "B style=\"blockquote\": |foo"

  Scenario Outline: Automatic headings
    Given the editor state is <state>
    When the editor is focused
    And "{Space}" is pressed
    Then the editor state is <new state>

    Examples:
      | state        | new state            |
      | "B: #"       | "B style=\"h1\": \|" |
      | "B: ##"      | "B style=\"h2\": \|" |
      | "B: ###"     | "B style=\"h3\": \|" |
      | "B: ####"    | "B style=\"h4\": \|" |
      | "B: #####"   | "B style=\"h5\": \|" |
      | "B: ######"  | "B style=\"h6\": \|" |
      | "B: #######" | "B: ####### \|"      |

  Scenario Outline: Automatic headings not toggled by space in the beginning
    Given the editor state is <state>
    When the editor is focused
    And the caret is put <position>
    When "{Space}" is pressed
    Then the editor state is <new state>

    Examples:
      | state    | position     | new state   |
      | "B: #"   | before "#"   | "B:  \|#"   |
      | "B: ##"  | before "##"  | "B:  \|##"  |
      | "B: ###" | before "###" | "B:  \|###" |

  Scenario Outline: Automatic headings toggled by space mid-heading
    Given the editor state is <state>
    When the editor is focused
    And the caret is put <position>
    When "{ArrowRight}" is pressed
    When "{Space}" is pressed
    Then the editor state is <new state>

    Examples:
      | state    | position     | new state              |
      | "B: ##"  | before "##"  | "B style=\"h1\": \|#"  |
      | "B: ###" | before "###" | "B style=\"h1\": \|##" |

  Scenario Outline: Automatic headings in non-empty block
    Given the editor state is <state>
    When the editor is focused
    And the caret is put <position>
    And "{Space}" is pressed
    Then the editor state is <new state>

    Examples:
      | state           | position     | new state               |
      | "B: foo"        | before "foo" | "B:  \|foo"             |
      | "B: #foo"       | before "foo" | "B style=\"h1\": \|foo" |
      | "B: ##foo"      | before "foo" | "B style=\"h2\": \|foo" |
      | "B: ###foo"     | before "foo" | "B style=\"h3\": \|foo" |
      | "B: ####foo"    | before "foo" | "B style=\"h4\": \|foo" |
      | "B: #####foo"   | before "foo" | "B style=\"h5\": \|foo" |
      | "B: ######foo"  | before "foo" | "B style=\"h6\": \|foo" |
      | "B: #######foo" | before "foo" | "B: ####### \|foo"      |

  Scenario Outline: Clear style on Backspace
    Given the editor state is "B: foo"
    When the editor is focused
    And <style> is toggled
    And "{Backspace}" is pressed 4 times
    Then the editor state is "B: |"

    Examples:
      | style |
      | "h1"  |
      | "h2"  |
      | "h3"  |
      | "h4"  |
      | "h5"  |
      | "h6"  |

  Scenario: Backspace removes an empty previous block instead of clearing style
    Given the editor state is "B:;;B style=\"h1\": foo"
    When the editor is focused
    And the selection is "B:;;B style=\"h1\": |foo"
    And "{Backspace}" is pressed
    Then the editor state is "B style=\"h1\": |foo"

  Scenario: Backspace removes an empty previous block instead of clearing style on an empty heading
    Given the editor state is "B:;;B style=\"h1\":"
    When the editor is focused
    And the selection is "B:;;B style=\"h1\": |"
    And "{Backspace}" is pressed
    Then the editor state is "B style=\"h1\": |"

  Scenario: Backspace removes an empty previous styled block instead of clearing style
    Given the editor state is "B style=\"h2\":;;B style=\"h1\": foo"
    When the editor is focused
    And the selection is "B style=\"h2\":;;B style=\"h1\": |foo"
    And "{Backspace}" is pressed
    Then the editor state is "B style=\"h1\": |foo"

  Scenario: Backspace removes a previous block object instead of clearing style
    Given the editor state is "{IMAGE};;B style=\"h1\": foo"
    When the editor is focused
    And the selection is "{IMAGE};;B style=\"h1\": |foo"
    And "{Backspace}" is pressed
    Then the editor state is "B style=\"h1\": |foo"

  Scenario: Clear style on Backspace still fires when the previous block has content
    Given the editor state is "B: bar;;B style=\"h1\": foo"
    When the editor is focused
    And the selection is "B: bar;;B style=\"h1\": |foo"
    And "{Backspace}" is pressed
    Then the editor state is "B: bar;;B: |foo"

  Scenario: Backspace on a styled list item clears the list before removing the empty previous block
    Given the editor state is "B:;;B style=\"h1\" listItem=\"bullet\": foo"
    When the editor is focused
    And the selection is "B:;;B style=\"h1\" listItem=\"bullet\": |foo"
    And "{Backspace}" is pressed
    Then the editor state is "B:;;B style=\"h1\": |foo"
    When "{Backspace}" is pressed
    Then the editor state is "B style=\"h1\": |foo"

  Scenario: Backspace twice after an automatic heading does not resurface the heading
    Given the editor state is "B: |"
    When the editor is focused
    And "# " is typed
    Then the editor state is "B style=\"h1\": |"
    When "{Backspace}" is pressed
    Then the editor state is "B: |"
    When "{Backspace}" is pressed
    Then the editor state is "B: |"

  Scenario: Unordered list clear-on-enter works on second cycle
    Given the editor state is "B: -"
    When the editor is focused
    And "{Space}" is pressed
    Then the editor state is "B listItem=\"bullet\": |"
    When "{Enter}" is pressed
    Then the editor state is "B: |"
    When "-" is typed
    And "{Space}" is pressed
    Then the editor state is "B listItem=\"bullet\": |"
    When "{Enter}" is pressed
    Then the editor state is "B: |"

  Scenario Outline: Clear style on Backspace in empty block
    Given the editor state is "B: foo"
    When the editor is focused
    And <style> is toggled
    And "{Backspace}" is pressed 4 times
    And "bar" is typed
    Then the editor state is "B: bar|"

    Examples:
      | style |
      | "h1"  |
      | "h2"  |
      | "h3"  |
      | "h4"  |
      | "h5"  |
      | "h6"  |

  Scenario Outline: Pair shortcuts follow CommonMark flanking rules
    Given the editor state is "B: |"
    When the editor is focused
    And <text> is typed
    Then the editor state is <new state>

    Examples:
      | text                            | new state                            |
      | "dataset_assets_upoad_from_url" | "B: dataset_assets_upoad_from_url\|" |
      | "my_var and other_var"          | "B: my_var and other_var\|"          |
      | "2*3*4"                         | "B: 2[em:3]4\|"                      |
      | "2*(3+4)*5"                     | "B: 2*(3+4)*5\|"                     |
      | "*foo**bar*"                    | "B: [em:foobar\|]"                   |
      | "foo _bar_ baz"                 | "B: foo [em:bar] baz\|"              |

  Scenario: Pair shortcuts don't fire across code spans
    Given the editor state is "B: |"
    When the editor is focused
    And "`_id == '<example>'` and `_type`" is typed
    Then the editor state is "B: [code:_id == '<example>'] and [code:_type|]"

  Scenario: Pair shortcuts don't fire inside code
    Given the editor state is "B: foo"
    And "code" around "foo"
    When the editor is focused
    And the caret is put after "foo"
    And " _bar_" is typed
    Then the editor state is "B: [code:foo _bar_|]"

  Scenario: Pair shortcuts decorate around code
    Given the editor state is "B: *foo [code:code] bar|"
    When the editor is focused
    And "*" is typed
    Then the editor state is "B: [em:foo ][code:[em:code]][em: bar|]"

  Scenario: Link shortcut doesn't fire inside code
    Given the editor state is "B: foo"
    And "code" around "foo"
    When the editor is focused
    And the caret is put after "foo"
    And " [[bar](baz)" is typed
    Then the editor state is "B: [code:foo \[bar\](baz)|]"

  Scenario: Link shortcut links text around code
    Given the editor state is "B: \[foo [code:code] bar\](baz|"
    When the editor is focused
    And ")" is typed
    Then the editor state is "B: [@link:foo ][code:[@link:code]][@link: bar|]"

  Scenario Outline: Link shortcut doesn't fire when a marker is in code
    Given the editor state is <state>
    When the editor is focused
    And ")" is typed
    Then the editor state is <new state>

    Examples:
      | state                     | new state                  |
      | "B: [code:\[]foo\](baz\|" | "B: [code:\[]foo\](baz)\|" |
      | "B: \[foo[code:\](]baz\|" | "B: \[foo[code:\](]baz)\|" |
      | "B: \[foo\]([code:ba]z\|" | "B: \[foo\]([code:ba]z)\|" |
