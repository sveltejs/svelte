## css_component_invalid_pseudo_class

> `:%name%` is not supported on component selectors

Component wrappers share a tag name, so `:first-of-type`, `:last-of-type`, `:only-of-type`, `:nth-of-type(...)` and `:nth-last-of-type(...)` cannot distinguish different components. Use a child-position selector such as `:first-child` or `:nth-child(odd)` instead. The `of <selector>` syntax is not supported on component selectors.

## css_component_mixed_selector

> `:%name%(...)` cannot mix component props or positions with rendered element selectors

For example, `Button:is(.large, :disabled)` would have to check the `class` prop on the component and the disabled state of each rendered element. Write `Button.large, Button > :disabled` instead. For an intersection, use `Button.large > :disabled`.

## css_component_root_selector

> `%selector%` cannot be applied directly to a component. Use `%component% > %selector%` to target its rendered roots

For example, `Button > :hover` selects hovered top-level elements rendered by `Button`, and `Button > ::before` selects their `::before` pseudo-elements. To style all the roots when any one of them is hovered, use `Button:has(> :hover)`.

## css_component_selector_limit

> Component selector matching exceeds the compilation limit

Matching component selectors would retain too many selector-instance associations or generate too many prop markers. Simplify component selectors or reduce the number of matching component calls. The compiler shares a budget across the entire stylesheet and checks it during analysis, before retaining matches. Each match costs one unit, plus 64 units and the selector and marker-name lengths for each prop predicate, reserving space for marker maps, generated attributes and predicate code. The budget is one million units or ten times the stylesheet's source length, whichever is larger.

## css_empty_declaration

> Declaration cannot be empty

## css_expected_identifier

> Expected a valid CSS identifier

## css_global_block_invalid_combinator

> A `:global` selector cannot follow a `%name%` combinator

## css_global_block_invalid_declaration

> A top-level `:global {...}` block can only contain rules, not declarations

## css_global_block_invalid_list

> A `:global` selector cannot be part of a selector list with entries that don't contain `:global`

The following CSS is invalid:

```css
:global, x {
    y {
        color: red;
    }
}
```

This is mixing a `:global` block, which means "everything in here is unscoped", with a scoped selector (`x` in this case). As a result it's not possible to transform the inner selector (`y` in this case) into something that satisfies both requirements. You therefore have to split this up into two selectors:

```css
:global {
    y {
        color: red;
    }
}

x y {
    color: red;
}
```

## css_global_block_invalid_modifier

> A `:global` selector cannot modify an existing selector

## css_global_block_invalid_modifier_start

> A `:global` selector can only be modified if it is a descendant of other selectors

## css_global_block_invalid_placement

> A `:global` selector cannot be inside a pseudoclass

## css_global_invalid_placement

> `:global(...)` can be at the start or end of a selector sequence, but not in the middle

## css_global_invalid_selector

> `:global(...)` must contain exactly one selector

## css_global_invalid_selector_list

> `:global(...)` must not contain type or universal selectors when used in a compound selector

## css_nesting_selector_invalid_placement

> Nesting selectors can only be used inside a rule or as the first selector inside a lone `:global(...)`

## css_selector_expansion_limit

> CSS selector expansion exceeds the compilation limit

Rewriting nested component selectors would copy too much selector text. Simplify deeply nested selector lists, or split them into separate rules. The compiler allows up to one million characters of selector copying per stylesheet, or ten times the stylesheet's source length, whichever is larger.

## css_selector_invalid

> Invalid selector

## css_type_selector_invalid_placement

> `:global(...)` must not be followed by a type selector
