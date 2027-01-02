import {
	createRenderer,
	type NodeType,
	type Renderer,
	type RendererConnection,
	type RendererTag,
	type RendererTagsOf
} from 'svelte/renderer';
import type { Attachment } from 'svelte/attachments';

type MyFragment = { kind: 'fragment' };
type MyElement = { kind: 'element'; name: string };
type MyText = { kind: 'text'; value: string };
type MyComment = { kind: 'comment' };

// the same record describes the nodes for both `createRenderer` and `Renderer`
type MyNodes = { fragment: MyFragment; element: MyElement; text: MyText; comment: MyComment };

const rest = {
	getNodeType: () => 'element' as const,
	getText: () => null,
	setAttribute() {},
	removeAttribute() {},
	hasAttribute: () => false,
	getFirstChild: () => null,
	getLastChild: () => null,
	getNextSibling: () => null,
	insert() {},
	remove() {},
	getParent: () => null,
	addEventListener() {},
	removeEventListener() {}
};

// with the node types, the methods' parameters are typed...
const renderer = createRenderer<MyNodes>({
	...rest,
	createFragment: () => ({ kind: 'fragment' }),
	createElement: (name) => ({ kind: 'element', name }),
	createText: (value) => ({ kind: 'text', value }),
	createComment: () => ({ kind: 'comment' }),
	getAttribute: () => null,
	setText(node, text) {
		const typed: MyText = node;
		// @ts-expect-error only text nodes are passed to `setText`
		const element: MyElement = node;
	}
});

// ...and mistakes are caught
createRenderer<MyNodes>({
	...rest,
	createFragment: () => ({ kind: 'fragment' }),
	createElement: (name) => ({ kind: 'element', name }),
	// @ts-expect-error `value` must be a string
	createText: (value) => ({ kind: 'text', value: 1 }),
	createComment: () => ({ kind: 'comment' }),
	getAttribute: () => null,
	setText() {}
});

// the result can be annotated with the public `Renderer` type, using the same record
const annotated: Renderer<MyNodes> = renderer;

// ...and generic code can accept any renderer
function wrap<R extends Renderer<any>>(renderer: R): R {
	return renderer;
}

wrap(renderer);

// without the node types, they are inferred from the `create*` methods (which must come first)...
const inferred = createRenderer({
	createFragment: (): MyFragment => ({ kind: 'fragment' }),
	createElement: (name): MyElement => ({ kind: 'element', name }),
	createText: (value): MyText => ({ kind: 'text', value }),
	createComment: (): MyComment => ({ kind: 'comment' }),
	...rest,
	setText(node, text) {
		const typed: MyText = node;
		// @ts-expect-error only text nodes are passed to `setText`
		const element: MyElement = node;
	},
	getAttribute(element, name) {
		const typed: MyElement = element;
		// @ts-expect-error `element` is inferred from `createElement`
		const text: MyText = element;
		return null;
	}
});

// ...including when the `create*` methods' return types aren't annotated...
createRenderer({
	createFragment: () => ({ kind: 'fragment' as const }),
	createElement: (name) => ({ kind: 'element' as const, name }),
	createText: (value) => ({ kind: 'text' as const, value }),
	createComment: () => ({ kind: 'comment' as const }),
	...rest,
	setText() {},
	getAttribute(element) {
		const name: string = element.name;
		return null;
	}
});

// ...and the result has the same type as one created with explicit node types
const inferred_as_public: Renderer<MyNodes> = inferred;
const element: MyElement = inferred.createElement('div');

const type: NodeType = 'element';
// @ts-expect-error not a node type
const not_a_type: NodeType = 'document';

// a hook implementation can be typed in isolation
const connection: RendererConnection<MyElement, MyFragment> = {
	node: { kind: 'element', name: 'host' },
	container: { kind: 'fragment' },
	destroy() {}
};

const missing_container: RendererConnection<MyElement, MyFragment> = {
	// @ts-expect-error the container must belong to the guest renderer
	container: { kind: 'element', name: 'wrong' }
};

annotated.embed = () => ({ container: { kind: 'fragment' } });

// an existing renderer can be passed to `createRenderer`, with or without the node types
createRenderer(annotated);
createRenderer<MyNodes>(annotated);
createRenderer(null as unknown as Renderer);
const recreated: Renderer<MyNodes> = createRenderer(inferred);

// renderers without tag typings have none
const no_tags: undefined = null as unknown as RendererTagsOf<typeof renderer>;
const no_inferred_tags: undefined = null as unknown as RendererTagsOf<typeof inferred>;
const no_default_tags: undefined = null as unknown as RendererTagsOf<Renderer>;
const no_any_tags: undefined = null as unknown as RendererTagsOf<Renderer<any>>;

// tag typings can be passed along with the node types...
type MyBox = MyElement & { size: number };

interface MyTags {
	box: { attributes: { size?: number }; node: MyBox };
	label: { attributes: { content?: string } };
}

// (an interface without an index signature satisfies `RendererTag` for each entry)
const entry: RendererTag = null as unknown as MyTags['box'];

const with_tags = createRenderer<MyNodes & { tags: MyTags }>({
	...rest,
	createFragment: () => ({ kind: 'fragment' }),
	createElement: (name) => ({ kind: 'element', name }),
	createText: (value) => ({ kind: 'text', value }),
	createComment: () => ({ kind: 'comment' }),
	getAttribute: () => null,
	setText() {}
});

// ...and read back from the renderer, without `| undefined`
type Tags = RendererTagsOf<typeof with_tags>;
const tags_match: MyTags = null as unknown as Tags;
const tags_match_reverse: Tags = null as unknown as MyTags;
// @ts-expect-error not `undefined`
const tags_not_undefined: Tags = undefined;
const box_node: MyBox = null as unknown as Tags['box']['node'];

// ...also from a value annotated with `Renderer`
type AnnotatedTags = RendererTagsOf<Renderer<MyNodes & { tags: MyTags }>>;
const annotated_tags: MyTags = null as unknown as AnnotatedTags;

// ...including when `tags` is optional in the record
const optional_tags: MyTags = null as unknown as RendererTagsOf<
	ReturnType<typeof createRenderer<MyNodes & { tags?: MyTags }>>
>;

// ...and kept when a renderer with tag typings is passed to `createRenderer` again, with or without the node types
const rewrapped_tags: MyTags = null as unknown as RendererTagsOf<
	ReturnType<typeof createRenderer<MyNodes & { tags: MyTags }>>
>;
const rewrapped_renderer = createRenderer(with_tags);
const rewrapped_inferred_tags: MyTags = null as unknown as RendererTagsOf<
	typeof rewrapped_renderer
>;

// a renderer with tag typings can be annotated with the same record it was created with
const annotated_with_tags: Renderer<MyNodes & { tags: MyTags }> = with_tags;

// ...or from the default export of a module, which is how tooling reads them
declare const renderer_module: { default: typeof with_tags };
const module_tags: MyTags = null as unknown as RendererTagsOf<(typeof renderer_module)['default']>;

// tooling can read the typings structurally, through the type-only `'~nodes'` property,
// without importing anything from `svelte/renderer`
type ShimTags<R> = R extends { readonly '~nodes'?: infer N }
	? N extends { tags?: infer T }
		? unknown extends T
			? undefined
			: [Exclude<T, undefined>] extends [never]
				? undefined
				: Exclude<T, undefined>
		: undefined
	: undefined;

const shim_tags: MyTags = null as unknown as ShimTags<typeof with_tags>;
const shim_tags_reverse: ShimTags<typeof with_tags> = null as unknown as MyTags;
const shim_no_tags: undefined = null as unknown as ShimTags<typeof renderer>;
// e.g. a renderer typed by hand, or built against a version of Svelte without tag typings
const shim_plain_object: undefined = null as unknown as ShimTags<{
	createElement(name: string): MyElement;
}>;

// the property only exists in the types, so it's never required
const without_nodes_property: Renderer<MyNodes> = { ...renderer };

// a renderer with tag typings is still a renderer, and has the same node types
const as_any: Renderer<any> = with_tags;
const as_nodes: Renderer<MyNodes> = with_tags;
wrap(with_tags);
const created: MyElement = with_tags.createElement('box');

// tag typings can be extended with interface merging
interface MyTags {
	circle: { attributes: { radius?: number } };
}

const merged: RendererTagsOf<typeof with_tags>['circle']['attributes'] = { radius: 1 };

// `Attachment` can be used with renderer nodes, which aren't `EventTarget`s...
const box_attachment: Attachment<MyBox> = (node) => {
	const size: number = node.size;
};

// ...and still defaults to `Element`
const dom_attachment: Attachment = (node) => {
	const tag: string = node.tagName;
};
