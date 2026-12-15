/** @import { AST } from '#compiler' */
import * as e from '../../../errors.js';

/** @typedef {ReturnType<typeof create_component_selectors>} ComponentSelectors */

/**
 * Resolve component names and validate wrapper selectors before matching them.
 * `&` is resolved later, once we know which parent selectors matched.
 * @param {AST.CSS.StyleSheet['content']} content
 * @param {AST.Component[]} all
 */
export function create_component_selectors(content, all) {
	/** @type {Map<string, AST.Component[]>} */
	const by_name = new Map();
	for (const component of all) {
		if (component.metadata.path.some((node) => node.type === 'SvelteHead')) continue;
		const group = by_name.get(component.name);
		if (group) group.push(component);
		else by_name.set(component.name, [component]);
	}

	let index = 0;

	/**
	 * @param {AST.CSS.RelativeSelector} relative
	 * @param {string} name
	 */
	function prepare(relative, name) {
		const { metadata, selectors } = relative;
		if (metadata.component) return;
		metadata.component = { name, props: new Map(), has: [], instances: new Set() };
		const [first] = selectors;
		for (const selector of selectors) {
			if (collect(selector, metadata.component)) continue;
			if (selector.type === 'PseudoClassSelector' || selector.type === 'PseudoElementSelector') {
				const { start, styles } = content;
				const text = styles.slice(selector.start - start, selector.end - start);
				e.css_component_root_selector(
					selector,
					text,
					first.type === 'TypeSelector' ? first.name : '&'
				);
			}
		}
	}

	/**
	 * @param {AST.CSS.SimpleSelector} selector
	 * @param {NonNullable<AST.CSS.RelativeSelector['metadata']['component']>} component
	 * @returns {boolean} Whether this test belongs to the wrapper rather than a rendered root
	 */
	function collect(selector, component) {
		switch (selector.type) {
			case 'ClassSelector':
			case 'IdSelector':
			case 'AttributeSelector':
				// Publish a match marker, never the prop value.
				component.props.set(selector, `data-svelte-${index++}`);
				return true;
			case 'PseudoClassSelector':
				break;
			default:
				return false;
		}

		const name = selector.name.toLowerCase();
		const args = selector.args?.children;
		if (name === 'has' && args) {
			component.has.push(selector);
			return true;
		}
		if (args && (name === 'is' || name === 'where' || name === 'not')) {
			// A logical pseudo must test a single DOM node.
			let wrapper = false;
			let element = false;
			for (const arg of args) {
				element ||= arg.children.length !== 1;
				for (const s of arg.children[arg.children.length - 1].selectors) {
					if (collect(s, component)) wrapper = true;
					else element = true;
				}
			}
			if (wrapper && element) e.css_component_mixed_selector(selector, selector.name);
			return wrapper;
		}
		if (/^(?:first|last|only|nth|nth-last)-of-type$/.test(name)) {
			e.css_component_invalid_pseudo_class(selector, selector.name);
		}
		if (name === 'nth-child' || name === 'nth-last-child') {
			if (
				args &&
				(args.length !== 1 ||
					args[0].children.length !== 1 ||
					args[0].children[0].selectors.length !== 1)
			) {
				e.css_component_invalid_pseudo_class(selector, `${selector.name}(... of ...)`);
			}
			return true;
		}
		return name === 'first-child' || name === 'last-child' || name === 'only-child';
	}

	return { all, by_name, prepare };
}
