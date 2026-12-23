// Regenerates `src/compiler/phases/2-analyze/visitors/shared/a11y/data.js`
// from the ARIA specs, keeping only what the a11y checks read
import fs from 'node:fs';

const file = './src/compiler/phases/2-analyze/visitors/shared/a11y/data.js';

/** @type {Record<string, string>} */
const value_types = {
	idref: 'id',
	idref_list: 'idlist',
	integer: 'integer',
	number: 'number',
	string: 'string',
	token: 'token',
	token_list: 'tokenlist',
	// the specs also allow `undefined` for some of these, which we warn about
	tristate: 'tristate',
	'true-false': 'boolean',
	'true-false-undefined': 'boolean'
};

// the start of each role, property and state, then the table cells and allowed values we read from it
const spec_part =
	/<(?:section|div) class="(role|property|state)(?: [^"]*)?" id="([^"]+)"|<td class="(?:role|property|state)-(abstract|parent|required-properties|properties|inherited|disallowed|value)"[^>]*>(.*?)<\/td>|class="value-name"[^>]*>(?:<[^>]+>)?([^<]+)/gs;

/**
 * @param {string[]} [props]
 */
function create_role(props) {
	return {
		abstract: false,
		/** @type {string[]} */
		parents: [],
		props: new Set(props),
		/** @type {Set<string>} */
		required_props: new Set(),
		/** @type {Set<string>} */
		prohibited_props: new Set()
	};
}

/** @type {Map<string, ReturnType<typeof create_role>>} */
const roles = new Map();

/** @type {Map<string, { type: string, values?: string[] }>} */
const aria_properties = new Map();

for (const spec of ['wai-aria-1.2', 'dpub-aria-1.0', 'graphics-aria-1.0']) {
	const response = await fetch(`https://www.w3.org/TR/${spec}/`);
	if (!response.ok) throw new Error(`Failed to fetch ${spec}: ${response.status}`);

	const size = roles.size;
	let role = create_role();
	let property = { type: '', values: /** @type {string[] | undefined} */ (undefined) };

	for (const [, kind, id, cell, content, value] of (await response.text()).matchAll(spec_part)) {
		if (kind === 'role') {
			roles.set(id, (role = create_role()));
		} else if (kind) {
			aria_properties.set(id, (property = { type: '', values: undefined }));
		} else if (value) {
			// a value with a space in it is a default made of several tokens
			const token = value.replace('(default)', '').trim();
			if (!token.includes(' ')) property.values?.push(token);
		} else if (cell === 'abstract') {
			role.abstract = content.includes('True');
		} else if (cell === 'value') {
			property.type = value_types[content.match(/#valuetype_([a-z_-]+)/)?.[1] ?? ''];
			if (property.type.startsWith('token')) property.values = [];
		} else {
			for (const item of content.split('<li>')) {
				const name = item.match(/-reference"[^>]*><code>([^ <]+)/)?.[1];
				if (!name || item.includes('deprecated on this role')) continue;

				// something that only applies under a condition, such as `(if focusable)`,
				// counts as supported but not as a parent or as required
				const conditional = /\((if|when) /.test(item);

				if (cell === 'parent') {
					if (!conditional) role.parents.push(name);
				} else if (cell === 'disallowed') {
					role.prohibited_props.add(name);
				} else {
					role.props.add(name);

					if (!conditional && (cell === 'required-properties' || item.includes('(required)'))) {
						role.required_props.add(name);
					}
				}
			}
		}
	}

	if (roles.size === size || role.parents.length === 0) throw new Error(`Failed to read ${spec}`);
}

// every role that supports any property supports or prohibits these, so each role only lists the rest
const global_aria_properties = [...aria_properties.keys()].filter((name) =>
	[...roles.values()].every(
		({ props, prohibited_props }) =>
			props.size === 0 || props.has(name) || prohibited_props.has(name)
	)
);

// from newer versions of the specs
const new_props = ['aria-braillelabel', 'aria-brailleroledescription', 'aria-description'];
for (const name of new_props) aria_properties.set(name, { type: 'string' });

const page_props = ['aria-disabled', 'aria-errormessage', 'aria-haspopup', 'aria-invalid'];
roles.set('mark', create_role(new_props));
roles.set('doc-pagefooter', create_role([...new_props, ...page_props]));
roles.set('doc-pageheader', create_role([...new_props, ...page_props]));

// where our warnings differ from the specs
const menuitem_props = ['aria-errormessage', 'aria-invalid', 'aria-readonly', 'aria-required'];
const value_props = ['aria-valuemax', 'aria-valuemin', 'aria-valuenow', 'aria-valuetext'];
for (const prop of menuitem_props) roles.get('menuitemcheckbox')?.props.add(prop);
for (const prop of menuitem_props) roles.get('menuitemradio')?.props.add(prop);
for (const prop of value_props) roles.get('doc-pagebreak')?.props.add(prop);
for (const prop of page_props) roles.get('roletype')?.props.delete(prop);
roles.get('range')?.props.delete('aria-valuetext');
roles.get('tablist')?.props.add('aria-level');
roles.get('generic')?.prohibited_props.delete('aria-roledescription');

/**
 * @param {string} name
 * @returns {boolean}
 */
function is_widget(name) {
	return name === 'widget' || name === 'window' || !!roles.get(name)?.parents.some(is_widget);
}

/** @param {string} name */
function get_kind(name) {
	if (roles.get(name)?.abstract) return 'abstract';

	// 'generic' is meant to have no semantic meaning.
	if (name === 'generic') return undefined;

	// The `progressbar` is descended from `widget`, but in practice, its
	// value is always `readonly`, so we treat it as a non-interactive role.
	if (name === 'progressbar') return 'non-interactive';

	// 'toolbar' does not descend from widget, but it does support
	// aria-activedescendant, thus in practice we treat it as a widget.
	// focusable tabpanel elements are recommended if any panels in a set contain content where the first element in the panel is not focusable.
	// 'cell' is treated as CellRole by the AXObject which is interactive, so we treat 'cell' it as interactive as well.
	if (['toolbar', 'tabpanel', 'cell'].includes(name)) return 'interactive';

	return is_widget(name) ? 'interactive' : 'non-interactive';
}

const role_data = [...roles].map(([name, { props, required_props, prohibited_props }]) => [
	name,
	{
		kind: get_kind(name),
		props: [...props].filter((prop) => !global_aria_properties.includes(prop)).sort(),
		required_props: required_props.size > 0 ? [...required_props].sort() : undefined,
		prohibited_props: prohibited_props.size > 0 ? [...prohibited_props].sort() : undefined,
		// `none` has no table in the specs, which only call it a synonym of `presentation`
		global: props.size > 0 ? undefined : false
	}
]);

/**
 * This is `JSON.stringify` so that nothing in the specs can end up as code
 * @param {unknown[]} items
 */
function print_lines(items) {
	return `[\n${items.map((item) => `\t${JSON.stringify(item)}`).join(',\n')}\n]`;
}

const content = `/* This file is generated by scripts/generate-a11y-data.js. Do not edit! */

/**
 * @typedef {{ type: 'boolean' | 'id' | 'idlist' | 'integer' | 'number' | 'string' | 'tristate' } | { type: 'token' | 'tokenlist', values: string[] }} AriaProperty
 */

/** @type {Map<string, AriaProperty>} */
export const aria_properties = new Map(${print_lines([...aria_properties].sort())});

/** The ARIA properties that a role supports unless it has \`global: false\` */
export const global_aria_properties = new Set(${print_lines(global_aria_properties)});

/**
 * \`props\` are the ARIA properties that a role supports besides the global ones
 * @type {Map<string, { kind?: 'abstract' | 'interactive' | 'non-interactive', props: string[], required_props?: string[], prohibited_props?: string[], global?: false }>}
 */
export const roles = new Map(${print_lines(role_data.sort())});
`;

if (!fs.existsSync(file) || fs.readFileSync(file, 'utf-8') !== content) {
	fs.writeFileSync(file, content);
}
