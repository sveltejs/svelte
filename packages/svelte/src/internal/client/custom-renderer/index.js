/** @import { CreatedRendererNodes, Renderer, RendererNodes } from "./types.js" */

// In the parameter, `tags` is optional rather than `tags: undefined` when there are no tag typings,
// so that existing renderers (whose records have no `tags` key) can be passed in, including with
// `exactOptionalPropertyTypes`. When an existing renderer with tag typings is passed in, `TTags`
// is inferred from it, so its typings are kept.
//
// Keep the parameter's record a plain object type. Don't build it with an intersection or a conditional type
// (e.g. to only add `tags` when there are typings): `Renderer` reads node types as `N['fragment']` etc.,
// which TypeScript can't resolve on those, so the node types would no longer be inferred from the
// `create*` methods and would all become `object`.
//
// The return type isn't used for inference, so it can be exact: `tags` is required when there are tag
// typings, so that the result can be assigned to `Renderer<{ ...; tags: X }>` (see `CreatedRendererNodes`).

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
 * The record can also include the typings of the renderer's tags (elements), which tooling uses to
 * type check the components that use the renderer. They only affect the types:
 *
 * ```ts
 * interface MyTags {
 * 	box: { attributes: { size?: number }; node: MyBox };
 * }
 *
 * const renderer = createRenderer<{ fragment: MyFragment; element: MyElement; text: MyText; comment: MyComment; tags: MyTags }>({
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
 * @template [TTags=N extends { tags?: infer T extends object } ? T : undefined]
 * @param {Renderer<{ fragment: TFragment; element: TElement; text: TText; comment: TComment; tags?: TTags }>} renderer
 * @returns {Renderer<CreatedRendererNodes<TFragment, TElement, TText, TComment, TTags>>}
 */
export function createRenderer(renderer) {
	// the return type only differs from the parameter's in how it describes `tags`, which doesn't exist at runtime
	return /** @type {any} */ (renderer);
}
