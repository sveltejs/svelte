## animation_duplicate

> An element can only have one 'animate' directive

## animation_invalid_placement

> An element that uses the `animate:` directive must be the only child of a keyed `{#each ...}` block

## animation_missing_key

> An element that uses the `animate:` directive must be the only child of a keyed `{#each ...}` block. Did you forget to add a key to your each block?

## attribute_contenteditable_dynamic

> 'contenteditable' attribute cannot be dynamic if element uses two-way binding

## attribute_contenteditable_missing

> 'contenteditable' attribute is required for textContent, innerHTML and innerText two-way bindings

## attribute_duplicate

> Attributes need to be unique

## attribute_empty_shorthand

> Attribute shorthand cannot be empty

## attribute_invalid_event_handler

> Event attribute must be a JavaScript expression, not a string

## attribute_invalid_multiple

> 'multiple' attribute must be static if select uses two-way binding

## attribute_invalid_name

> '%name%' is not a valid attribute name

## attribute_invalid_sequence_expression

> Comma-separated expressions are not allowed as attribute/directive values in runes mode, unless wrapped in parentheses

An attribute value cannot be a comma-separated sequence of expressions — in other words this is disallowed:

```svelte
<div class={size, color}>...</div>
```

Instead, make sure that the attribute value contains a single expression. In the example above it's likely that this was intended (see the [class documentation](class) for more details):

```svelte
<div class={[size, color]}>...</div>
```

If you _do_ need to use the comma operator for some reason, wrap the sequence in parentheses:

```svelte
<div class={(size, color)}>...</div>
```

Note that this will evaluate to `color`, ignoring `size`.

## attribute_invalid_type

> 'type' attribute must be a static text value if input uses two-way binding

## attribute_unquoted_sequence

> Attribute values containing `{...}` must be enclosed in quote marks, unless the value only contains the expression

## bind_group_invalid_expression

> `bind:group` can only bind to an Identifier or MemberExpression

## bind_group_invalid_snippet_parameter

> Cannot `bind:group` to a snippet parameter

## bind_invalid_expression

> Can only bind to an Identifier or MemberExpression or a `{get, set}` pair

## bind_invalid_name

> `bind:%name%` is not a valid binding

> `bind:%name%` is not a valid binding. %explanation%

## bind_invalid_parens

> `bind:%name%={get, set}` must not have surrounding parentheses

## bind_invalid_target

> `bind:%name%` can only be used with %elements%

## bind_invalid_value

> Can only bind to state or props

This error can also occur when binding directly to an undeclared identifier, for example because the name of a state variable was misspelled or the variable was renamed or removed. The compiler treats an undeclared identifier as a global variable rather than component state.

Make sure the binding refers to the intended state variable. For example, in runes mode:

```svelte
<script>
	let value = $state('');
</script>

<input bind:value={value} />
```

If you intentionally want to bind to an existing writable property of the global object, you can use `bind:value={globalThis.value}` instead. This does not make the property reactive; in runes mode, a non-reactive property binding can produce a `binding_property_non_reactive` warning during development.

## block_duplicate_clause

> %name% cannot appear more than once within a block

## block_invalid_await

> Cannot use `await` in a block binding pattern

## block_invalid_continuation_placement

> {:...} block is invalid at this position (did you forget to close the preceding element or block?)

## block_invalid_elseif

> 'elseif' should be 'else if'

## block_invalid_placement

> {#%name% ...} block cannot be %location%

## block_unclosed

> Block was left open

## block_unexpected_character

> Expected a `%character%` character immediately following the opening bracket

## block_unexpected_close

> Unexpected block closing tag

## component_invalid_directive

> This type of directive is not valid on components

## const_tag_cycle

> Cyclical dependency detected: %cycle%

## const_tag_invalid_expression

> {@const ...} must consist of a single variable declaration

## const_tag_invalid_placement

> `{@const}` must be the immediate child of `{#snippet}`, `{#if}`, `{:else if}`, `{:else}`, `{#each}`, `{:then}`, `{:catch}`, `<svelte:fragment>`, `<svelte:boundary>` or `<Component>`

## const_tag_invalid_reference

> The `{@const %name% = ...}` declaration is not available in this snippet

The following is an error:

```svelte
<svelte:boundary>
    {@const foo = 'bar'}

    {#snippet failed()}
        {foo}
    {/snippet}
</svelte:boundary>
```

Here, `foo` is not available inside `failed`. The top level code inside `<svelte:boundary>` becomes part of the implicit `children` snippet, in other words the above code is equivalent to this:

```svelte
<svelte:boundary>
    {#snippet children()}
        {@const foo = 'bar'}
    {/snippet}

    {#snippet failed()}
        {foo}
    {/snippet}
</svelte:boundary>
```

The same applies to components:

```svelte
<Component>
    {@const foo = 'bar'}

    {#snippet someProp()}
        <!-- error -->
        {foo}
    {/snippet}
</Component>
```

## debug_tag_invalid_arguments

> {@debug ...} arguments must be identifiers, not arbitrary expressions

## declaration_tag_invalid_type

> Declaration tags must be `let` or `const` declarations

## declaration_tag_no_legacy_mode

> Declaration tags cannot be used in legacy mode

## directive_invalid_value

> Directive value must be a JavaScript expression enclosed in curly braces

## directive_missing_name

> `%type%` name cannot be empty

## each_key_without_as

> An `{#each ...}` block without an `as` clause cannot have a key

## element_invalid_closing_tag

> `</%name%>` attempted to close an element that was not open

## element_invalid_closing_tag_autoclosed

> `</%name%>` attempted to close element that was already automatically closed by `<%reason%>` (cannot nest `<%reason%>` inside `<%name%>`)

## element_unclosed

> `<%name%>` was left open

## event_handler_invalid_component_modifier

> Event modifiers other than 'once' can only be used on DOM elements

## event_handler_invalid_modifier

> Valid event modifiers are %list%

## event_handler_invalid_modifier_combination

> The '%modifier1%' and '%modifier2%' modifiers cannot be used together

## expected_attribute_value

> Expected attribute value

## expected_block_type

> Expected 'if', 'each', 'await', 'key' or 'snippet'

## expected_identifier

> Expected an identifier

## expected_pattern

> Expected identifier or destructure pattern

## expected_tag

> Expected 'html', 'render', 'attach', 'const', or 'debug'

## expected_token

> Expected token %token%

## expected_whitespace

> Expected whitespace

## illegal_await_expression

> `use:`, `transition:` and `animate:` directives, attachments and bindings do not support await expressions

## illegal_element_attribute

> `<%name%>` does not support non-event attributes or spread attributes

## incompatible_with_custom_renderer

> %message% is not compatible with `customRenderer`

## js_parse_error

> %message%

## let_directive_invalid_placement

> `let:` directive at invalid position

## let_directive_snippet_conflict

> Cannot use `let:` directives on a component that has a `children` snippet. Use snippet parameters instead (e.g. `{#snippet children({ %name% })}`)

## mixed_event_handler_syntaxes

> Mixing old (on:%name%) and new syntaxes for event handling is not allowed. Use only the on%name% syntax

## node_invalid_placement

> %message%. The browser will 'repair' the HTML (by moving, removing, or inserting elements) which breaks Svelte's assumptions about the structure of your components.

HTML restricts where certain elements can appear. In case of a violation the browser will 'repair' the HTML in a way that breaks Svelte's assumptions about the structure of your components. Some examples:

- `<p>hello <div>world</div></p>` will result in `<p>hello </p><div>world</div><p></p>` (the `<div>` autoclosed the `<p>` because `<p>` cannot contain block-level elements)
- `<option><div>option a</div></option>` will result in `<option>option a</option>` (the `<div>` is removed)
- `<table><tr><td>cell</td></tr></table>` will result in `<table><tbody><tr><td>cell</td></tr></tbody></table>` (a `<tbody>` is auto-inserted)

## render_tag_invalid_expression

> `{@render ...}` tags can only contain call expressions

## render_tag_invalid_spread_argument

> cannot use spread arguments in `{@render ...}` tags

## script_duplicate

> A component can have a single top-level `<script>` element and/or a single top-level `<script module>` element

## script_invalid_attribute_value

> If the `%name%` attribute is supplied, it must be a boolean attribute

## script_invalid_context

> If the context attribute is supplied, its value must be "module"

## script_reserved_attribute

> The `%name%` attribute is reserved and cannot be used

## slot_attribute_duplicate

> Duplicate slot name '%name%' in <%component%>

## slot_attribute_invalid

> slot attribute must be a static value

## slot_attribute_invalid_placement

> Element with a slot='...' attribute must be a child of a component or a descendant of a custom element

## slot_default_duplicate

> Found default slot content alongside an explicit slot="default"

## slot_element_invalid_attribute

> `<slot>` can only receive attributes and (optionally) let directives

## slot_element_invalid_name

> slot attribute must be a static value

## slot_element_invalid_name_default

> `default` is a reserved word — it cannot be used as a slot name

## slot_snippet_conflict

> Cannot use `<slot>` syntax and `{@render ...}` tags in the same component. Migrate towards `{@render ...}` tags completely

## snippet_conflict

> Cannot use explicit children snippet at the same time as implicit children content. Remove either the non-whitespace content or the children snippet block

## snippet_invalid_rest_parameter

> Snippets do not support rest parameters; use an array instead

## snippet_shadowing_prop

> This snippet is shadowing the prop `%prop%` with the same name

## style_directive_invalid_modifier

> `style:` directive can only use the `important` modifier

## style_duplicate

> A component can have a single top-level `<style>` element

## svelte_body_illegal_attribute

> `<svelte:body>` does not support non-event attributes or spread attributes

## svelte_boundary_invalid_attribute

> Valid attributes on `<svelte:boundary>` are `onerror` and `failed`

## svelte_boundary_invalid_attribute_value

> Attribute value must be a non-string expression

## svelte_component_invalid_this

> Invalid component definition — must be an `{expression}`

## svelte_component_missing_this

> `<svelte:component>` must have a 'this' attribute

## svelte_element_missing_this

> `<svelte:element>` must have a 'this' attribute with a value

## svelte_fragment_invalid_attribute

> `<svelte:fragment>` can only have a slot attribute and (optionally) a let: directive

## svelte_fragment_invalid_placement

> `<svelte:fragment>` must be the direct child of a component

## svelte_head_illegal_attribute

> `<svelte:head>` cannot have attributes nor directives

## svelte_meta_duplicate

> A component can only have one `<%name%>` element

## svelte_meta_invalid_content

> <%name%> cannot have children

## svelte_meta_invalid_placement

> `<%name%>` tags cannot be inside elements or blocks

## svelte_meta_invalid_tag

> Valid `<svelte:...>` tag names are %list%

## svelte_options_customrenderer_disabled

> `customRenderer` cannot be set in `<svelte:options>` unless the `experimental.customRenderer` compiler option is enabled

## svelte_options_deprecated_tag

> "tag" option is deprecated — use "customElement" instead

## svelte_options_invalid_attribute

> `<svelte:options>` can only receive static attributes

## svelte_options_invalid_attribute_value

> Value must be %list%, if specified

## svelte_options_invalid_customelement

> "customElement" must be a string literal defining a valid custom element name or an object of the form { tag?: string; shadow?: "open" | "none" | `ShadowRootInit`; props?: { [key: string]: { attribute?: string; reflect?: boolean; type: .. } } }

## svelte_options_invalid_customelement_props

> "props" must be a statically analyzable object literal of the form "{ [key: string]: { attribute?: string; reflect?: boolean; type?: "String" | "Boolean" | "Number" | "Array" | "Object" }"

## svelte_options_invalid_customelement_shadow

> "shadow" must be either "open", "none" or `ShadowRootInit` object.

See https://developer.mozilla.org/en-US/docs/Web/API/Element/attachShadow#options for more information on valid shadow root constructor options

## svelte_options_invalid_tagname

> Tag name must be lowercase and hyphenated

See https://html.spec.whatwg.org/multipage/custom-elements.html#valid-custom-element-name for more information on valid tag names

## svelte_options_reserved_tagname

> Tag name is reserved

See https://html.spec.whatwg.org/multipage/custom-elements.html#valid-custom-element-name for more information on valid tag names

## svelte_options_unknown_attribute

> `<svelte:options>` unknown attribute '%name%'

## svelte_self_invalid_placement

> `<svelte:self>` components can only exist inside `{#if}` blocks, `{#each}` blocks, `{#snippet}` blocks or slots passed to components

## tag_invalid_name

> Expected a valid element or component name. Components must have a valid variable name or dot notation expression

## tag_invalid_placement

> {@%name% ...} tag cannot be %location%

## template_too_deep

> Template nesting exceeds the maximum depth of %limit% levels

Each open element, component or block adds one level of nesting. Each `{:else if}` counts as a nested `{#if}` block. Reduce the nesting or split the template into smaller components.

## textarea_invalid_content

> A `<textarea>` can have either a value attribute or (equivalently) child content, but not both

## title_illegal_attribute

> `<title>` cannot have attributes nor directives

## title_invalid_content

> `<title>` can only contain text and {tags}

## transition_conflict

> Cannot use `%type%:` alongside existing `%existing%:` directive

## transition_duplicate

> Cannot use multiple `%type%:` directives on a single element

## transition_invalid_modifier

> Invalid transition modifier `%modifier%`. Valid modifiers are `local` and `global`

## unexpected_eof

> Unexpected end of input

## unexpected_reserved_word

> '%word%' is a reserved word in JavaScript and cannot be used here

## unterminated_string_constant

> Unterminated string constant

## void_element_invalid_content

> Void elements cannot have children or closing tags
