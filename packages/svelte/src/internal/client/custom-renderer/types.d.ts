/**
 * A custom renderer. `N` describes the types of the renderer's nodes, for example:
 *
 * ```ts
 * const renderer: Renderer<{ fragment: MyFragment; element: MyElement; text: MyText; comment: MyComment }> = ...
 * ```
 */
export type Renderer<N extends RendererNodes = RendererNodes> = {
	/**
	 * The record of node types, including the tag typings passed as `tags`.
	 * This property only exists in the types: it is never set at runtime, so don't read or set it.
	 * Use `RendererTagsOf` to get the tag typings.
	 *
	 * The key is a string (rather than a symbol) so that tooling can read it structurally,
	 * without importing anything from `svelte/renderer`.
	 */
	readonly '~nodes'?: N;

	/** Creates a fragment, a container for multiple nodes. Inserting a fragment should insert all of its children. */
	createFragment(): N['fragment'];

	/** Creates an element with the given name. */
	createElement(name: string): N['element'];

	/** Creates a text node with the given text. */
	createText(data: string): N['text'];

	/**
	 * Creates a comment node with the given data.
	 * This is often used as an anchor for inserting elements; it doesn't necessarily need to be rendered.
	 */
	createComment(data: string): N['comment'];

	/** Return the type of the node: `'fragment'`, `'element'`, `'text'` or `'comment'`. */
	getNodeType(node: AnyNode<N>): NodeType;

	/** Return the text of a text node, or the data of a comment. */
	getText(node: N['text'] | N['comment']): string | null;

	/** Return the value of the attribute with the given name on the element, or null if it doesn't exist. */
	getAttribute(element: N['element'], name: string): string | null;

	/** Set the attribute with the given name and value on the element. */
	setAttribute(element: N['element'], key: string, value: any): void;

	/** Remove the attribute with the given name from the element. */
	removeAttribute(element: N['element'], name: string): void;

	/** Return true if the element has an attribute with the given name. */
	hasAttribute(element: N['element'], name: string): boolean;

	/** Set the text of a text node. */
	setText(node: N['text'], text: string): void;

	/** Return the first child of the element or fragment, or null if it has no children. */
	getFirstChild(element: N['element'] | N['fragment']): AnyNode<N> | null;

	/** Return the last child of the element or fragment, or null if it has no children. */
	getLastChild(element: N['element'] | N['fragment']): AnyNode<N> | null;

	/** Return the next sibling of the node, or null if it has no next sibling. */
	getNextSibling(node: N['element'] | N['text'] | N['comment']): AnyNode<N> | null;

	/**
	 * Insert the node into the parent before the anchor, or at the end if the anchor is `null`.
	 * Inserting a fragment should insert its children (and leave the fragment empty).
	 */
	insert(
		parent: N['element'] | N['fragment'],
		node: AnyNode<N>,
		anchor: N['element'] | N['text'] | N['comment'] | null
	): void;

	/** Remove the node from the tree. */
	remove(node: N['element'] | N['text'] | N['comment']): void;

	/** Return the parent of the node, or null if it has no parent. */
	getParent(node: N['element'] | N['text'] | N['comment']): AnyNode<N> | null;

	/** Add an event listener of the given type and handler to the target node. */
	addEventListener(target: N['element'], type: string, handler: any, options?: any): void;

	/** Remove an event listener of the given type and handler from the target node. */
	removeEventListener(target: N['element'], type: string, handler: any, options?: any): void;

	/**
	 * Called when a component (or snippet) that uses this renderer is rendered inside
	 * content that belongs to a different renderer (`host` is `null` for the DOM).
	 *
	 * Return a `container` owned by this renderer that the content will be rendered into
	 * and, optionally, a `node` owned by the host that represents the content in the host
	 * tree. If no `node` is returned, an empty text node is used.
	 *
	 * `parent` is the host-owned parent of the position being rendered into, which makes it
	 * possible to render into an element the user wrote, for example a `<canvas>`.
	 */
	embed?(context: {
		host: Renderer<any> | null;
		parent: unknown;
		anchor: unknown;
	}): RendererConnection<unknown, N['element'] | N['fragment']>;

	/**
	 * Called when a component (or snippet) that uses a different renderer (`guest` is `null`
	 * for the DOM) is rendered inside content that belongs to this renderer, and the guest
	 * renderer doesn't define `embed`.
	 *
	 * Return a `container` owned by the guest renderer that the content will be rendered into
	 * and, optionally, a `node` owned by this renderer that represents the content in this tree.
	 */
	host?(context: {
		guest: Renderer<any> | null;
		parent: N['element'] | N['fragment'] | null;
		anchor: N['element'] | N['text'] | N['comment'];
	}): RendererConnection<N['element'] | N['text'] | N['comment'], unknown>;
};

/**
 * Describes how content belonging to one renderer is attached to content belonging to another
 */
export type RendererConnection<THostNode, TContainer> = {
	/** A node owned by the host renderer that represents the content in the host tree */
	node?: THostNode;
	/** A node owned by the guest renderer that the content is rendered into */
	container: TContainer;
	/** Called after the content has been removed */
	destroy?(): void;
};

/**
 * The types of a custom renderer's nodes. Used as the type argument of `Renderer` and `createRenderer`
 */
export type RendererNodes = {
	fragment: object;
	element: object;
	text: object;
	comment: object;
	/**
	 * Optional typings for the tags (elements) of the renderer, used to type check the components that use it.
	 * Each key is a tag name, and each value describes the tag (see `RendererTag`).
	 *
	 * This only affects the types, and can be read back with `RendererTagsOf`.
	 */
	// `unknown` rather than `object`, so that a record with `tags?: undefined` (as in the parameter of
	// `createRenderer` without tag typings) satisfies it with `exactOptionalPropertyTypes`
	tags?: unknown;
};

export type NodeType = 'fragment' | 'element' | 'text' | 'comment';

/**
 * Describes a tag of a custom renderer, as an entry of the `tags` record passed to `createRenderer`:
 *
 * ```ts
 * export interface ThreeTags {
 * 	mesh: { attributes: { position?: [number, number, number] }; node: Mesh };
 * 	// `node` defaults to the renderer's `element` type
 * 	group: { attributes: {} };
 * }
 * ```
 */
export type RendererTag = {
	/** The attributes the tag accepts. Attachments are always accepted, and don't need to be listed */
	attributes?: object;
	/** The node that `bind:this` and attachments receive. Defaults to the renderer's `element` type */
	node?: object;
};

/**
 * The tag typings of a renderer, as passed in the `tags` key of its node types,
 * or `undefined` if it doesn't have any:
 *
 * ```ts
 * import renderer from 'three-renderer';
 *
 * type Tags = RendererTagsOf<typeof renderer>; // ThreeTags
 * ```
 */
export type RendererTagsOf<R> = R extends { readonly '~nodes'?: infer N }
	? // `Renderer<any>`
		0 extends 1 & N
		? undefined
		: N extends { tags?: infer T }
			? // `unknown` when the record has no `tags` key, `undefined` (or `never`) when it's `tags?: undefined`
				unknown extends T
				? undefined
				: [Exclude<T, undefined>] extends [never]
					? undefined
					: Exclude<T, undefined>
			: undefined
	: undefined;

// The record of node types of a renderer returned by `createRenderer`: `tags` is required when there are
// tag typings (so the result can be assigned to `Renderer<{ ...; tags: X }>`), and absent otherwise
// (so the result is the same as a renderer created without tag typings). `TTags` is `unknown` or
// `undefined` when there are none, and may include `undefined` when inferred from an optional `tags`
export type CreatedRendererNodes<
	TFragment extends object,
	TElement extends object,
	TText extends object,
	TComment extends object,
	TTags
> = unknown extends TTags
	? { fragment: TFragment; element: TElement; text: TText; comment: TComment }
	: [Exclude<TTags, undefined>] extends [never]
		? { fragment: TFragment; element: TElement; text: TText; comment: TComment }
		: {
				fragment: TFragment;
				element: TElement;
				text: TText;
				comment: TComment;
				tags: Exclude<TTags, undefined>;
			};

// Any of the renderer's nodes. This is deliberately not `N[NodeType]`: indexing with a union makes
// TypeScript treat `Renderer` as invariant in `N`, so `Renderer<N & { tags: ... }>` wouldn't be
// assignable to `Renderer<N>`
type AnyNode<N extends RendererNodes> = N['fragment'] | N['element'] | N['text'] | N['comment'];
