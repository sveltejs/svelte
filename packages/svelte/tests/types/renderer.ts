import {
	createRenderer,
	type NodeType,
	type Renderer,
	type RendererAttributes,
	type RendererConnection,
	type RendererElement,
	type RendererElementsOf
} from 'svelte/renderer';
import { createAttachmentKey, type Attachment } from 'svelte/attachments';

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

// renderers without element typings have none
const no_elements: undefined = null as unknown as RendererElementsOf<typeof renderer>;
const no_inferred_elements: undefined = null as unknown as RendererElementsOf<typeof inferred>;
const no_default_elements: undefined = null as unknown as RendererElementsOf<Renderer>;
const no_any_elements: undefined = null as unknown as RendererElementsOf<Renderer<any>>;

// element typings can be passed along with the node types...
type MyBox = MyElement & { size: number };

interface MyElements {
	box: { attributes: RendererAttributes<MyBox> & { size?: number }; node: MyBox };
	label: { attributes: RendererAttributes<MyElement> & { content?: string } };
}

// (an interface without an index signature satisfies `RendererElement` for each entry)
const entry: RendererElement = null as unknown as MyElements['box'];

const with_elements = createRenderer<MyNodes & { elements: MyElements }>({
	...rest,
	createFragment: () => ({ kind: 'fragment' }),
	createElement: (name) => ({ kind: 'element', name }),
	createText: (value) => ({ kind: 'text', value }),
	createComment: () => ({ kind: 'comment' }),
	getAttribute: () => null,
	setText() {}
});

// ...and read back from the renderer, without `| undefined`
type Elements = RendererElementsOf<typeof with_elements>;
const elements_match: MyElements = null as unknown as Elements;
const elements_match_reverse: Elements = null as unknown as MyElements;
// @ts-expect-error not `undefined`
const elements_not_undefined: Elements = undefined;
const box_node: MyBox = null as unknown as Elements['box']['node'];

// ...also from a value annotated with `Renderer`
type AnnotatedElements = RendererElementsOf<Renderer<MyNodes & { elements: MyElements }>>;
const annotated_elements: MyElements = null as unknown as AnnotatedElements;

// ...including when `elements` is optional in the record
const optional_elements: MyElements = null as unknown as RendererElementsOf<
	ReturnType<typeof createRenderer<MyNodes & { elements?: MyElements }>>
>;

// ...and kept when a renderer with element typings is passed to `createRenderer` again, with or without the node types
const rewrapped_elements: MyElements = null as unknown as RendererElementsOf<
	ReturnType<typeof createRenderer<MyNodes & { elements: MyElements }>>
>;
const rewrapped_renderer = createRenderer(with_elements);
const rewrapped_inferred_elements: MyElements = null as unknown as RendererElementsOf<
	typeof rewrapped_renderer
>;

// a renderer with element typings can be annotated with the same record it was created with
const annotated_with_elements: Renderer<MyNodes & { elements: MyElements }> = with_elements;

// ...or from the default export of a module, which is how tooling reads them
declare const renderer_module: { default: typeof with_elements };
const module_elements: MyElements = null as unknown as RendererElementsOf<
	(typeof renderer_module)['default']
>;

// tooling can read the typings structurally, through the type-only `'~nodes'` property,
// without importing anything from `svelte/renderer`
type ShimElements<R> = R extends { readonly '~nodes'?: infer N }
	? N extends { elements?: infer E }
		? unknown extends E
			? undefined
			: [Exclude<E, undefined>] extends [never]
				? undefined
				: Exclude<E, undefined>
		: undefined
	: undefined;

const shim_elements: MyElements = null as unknown as ShimElements<typeof with_elements>;
const shim_elements_reverse: ShimElements<typeof with_elements> = null as unknown as MyElements;
const shim_no_elements: undefined = null as unknown as ShimElements<typeof renderer>;
// e.g. a renderer typed by hand, or built against a version of Svelte without element typings
const shim_plain_object: undefined = null as unknown as ShimElements<{
	createElement(name: string): MyElement;
}>;

// the property only exists in the types, so it's never required
const without_nodes_property: Renderer<MyNodes> = { ...renderer };

// a renderer with element typings is still a renderer, and has the same node types
const as_any: Renderer<any> = with_elements;
const as_nodes: Renderer<MyNodes> = with_elements;
wrap(with_elements);
const created: MyElement = with_elements.createElement('box');

// element typings can be extended with interface merging
interface MyElements {
	circle: { attributes: RendererAttributes<MyElement> & { radius?: number } };
}

const merged: RendererElementsOf<typeof with_elements>['circle']['attributes'] = { radius: 1 };

// `RendererAttributes` accepts `class`, `style` and attachments for the node
const attributes: MyElements['box']['attributes'] = {
	class: ['a', { b: true }],
	style: 'color: red',
	size: 1,
	[createAttachmentKey()]: (node) => {
		const size: number = node.size;
	}
};

const wrong_attributes: MyElements['box']['attributes'] = {
	// @ts-expect-error `style` must be a string
	style: { color: 'red' }
};

// @ts-expect-error the attachment receives the element's node
const wrong_attachment: MyElements['box']['attributes'] = {
	[createAttachmentKey()]: (node: MyText) => {}
};

// `Attachment` can be used with renderer nodes, which aren't `EventTarget`s...
const box_attachment: Attachment<MyBox> = (node) => {
	const size: number = node.size;
};

// ...and still defaults to `Element`
const dom_attachment: Attachment = (node) => {
	const tag: string = node.tagName;
};
