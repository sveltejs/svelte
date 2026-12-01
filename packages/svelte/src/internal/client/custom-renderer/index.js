/** @import { CreatedRendererNodes, Renderer, RendererNodes } from "./types.js" */

// In the parameter, `elements` is optional rather than `elements: undefined` when there are no element typings,
// so that existing renderers (whose records have no `elements` key) can be passed in, including with
// `exactOptionalPropertyTypes`. When an existing renderer with element typings is passed in, `TElements`
// is inferred from it, so its typings are kept.
//
// Keep the parameter's record a plain object type. Don't build it with an intersection or a conditional type
// (e.g. to only add `elements` when there are typings): `Renderer` reads node types as `N['fragment']` etc.,
// which TypeScript can't resolve on those, so the node types would no longer be inferred from the
// `create*` methods and would all become `object`.
//
// The return type isn't used for inference, so it can be exact: `elements` is required when there are element
// typings, so that the result can be assigned to `Renderer<{ ...; elements: X }>` (see `CreatedRendererNodes`).

/**
 * Creates a custom renderer.
 *
 * The types of the renderer's nodes are inferred from the return types of `createFragment`,
 * `createElement`, `createTextNode` and `createComment`, as long as those methods come before
 * the others. Alternatively, pass them as the type argument:
 *
 * ```ts
 * const renderer = createRenderer<{ fragment: MyFragment; element: MyElement; text: MyText; comment: MyComment }>({
 * 	// ...
 * });
 * ```
 *
 * The record can also include the typings of the renderer's elements, which tooling uses to
 * type check the components that use the renderer. They only affect the types:
 *
 * ```ts
 * interface MyElements {
 * 	box: { attributes: RendererAttributes<MyBox> & { size?: number }; node: MyBox };
 * }
 *
 * const renderer = createRenderer<{ fragment: MyFragment; element: MyElement; text: MyText; comment: MyComment; elements: MyElements }>({
 * 	// ...
 * });
 * ```
 *
 * Only the first type parameter is meant to be passed; the others exist so that the node types can be
 * inferred from the methods (TypeScript can't infer the record itself from them).
 * @template {RendererNodes} [N=RendererNodes]
 * @template {object} [TFragment=N['fragment']]
 * @template {object} [TElement=N['element']]
 * @template {object} [TText=N['text']]
 * @template {object} [TComment=N['comment']]
 * @template [TElements=N extends { elements?: infer E extends object } ? E : undefined]
 * @param {Renderer<{ fragment: TFragment; element: TElement; text: TText; comment: TComment; elements?: TElements }>} renderer
 * @returns {Renderer<CreatedRendererNodes<TFragment, TElement, TText, TComment, TElements>>}
 */
export function createRenderer(renderer) {
	// the return type only differs from the parameter's in how it describes `elements`, which doesn't exist at runtime
	return /** @type {any} */ (renderer);
}
