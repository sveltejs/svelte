// Regenerates `src/compiler/phases/2-analyze/visitors/shared/a11y/data.js` from
// `aria-query` and `axobject-query`, keeping only what the a11y checks read
/** @import { ARIARoleDefinition, ARIARoleRelationConcept } from 'aria-query' */
import fs from 'node:fs';
import { roles, aria, elementRoles } from 'aria-query';
// @ts-expect-error package doesn't provide typings
import { AXObjects, AXObjectRoles, elementAXObjects } from 'axobject-query';

/** @typedef {'interactive' | 'non-interactive'} Interactivity */
/** @typedef {Array<{ name: string, value?: string | number }>} SchemaAttributes */

const file = './src/compiler/phases/2-analyze/visitors/shared/a11y/data.js';

/** @type {Map<string, ARIARoleDefinition>} */
const role_definitions = new Map(roles.entries());

const aria_roles = [...role_definitions.keys()];

const abstract_roles = new Set(aria_roles.filter((name) => role_definitions.get(name)?.abstract));

const non_abstract_roles = aria_roles.filter((name) => !abstract_roles.has(name));

const non_interactive_roles = new Set(
	non_abstract_roles.filter((name) => {
		const role = role_definitions.get(name);
		return (
			// 'toolbar' does not descend from widget, but it does support
			// aria-activedescendant, thus in practice we treat it as a widget.
			// focusable tabpanel elements are recommended if any panels in a set contain content where the first element in the panel is not focusable.
			// 'generic' is meant to have no semantic meaning.
			// 'cell' is treated as CellRole by the AXObject which is interactive, so we treat 'cell' it as interactive as well.
			!['toolbar', 'tabpanel', 'generic', 'cell'].includes(name) &&
			!role?.superClass.some((classes) => classes.includes('widget') || classes.includes('window'))
		);
	})
);

// The `progressbar` is descended from `widget`, but in practice, its
// value is always `readonly`, so we treat it as a non-interactive role.
non_interactive_roles.add('progressbar');

const interactive_roles = new Set(
	non_abstract_roles.filter(
		(name) =>
			!non_interactive_roles.has(name) &&
			// 'generic' is meant to have no semantic meaning.
			name !== 'generic'
	)
);

/** @type {Set<string>} */
const interactive_ax_objects = new Set(
	[...AXObjects.keys()].filter((name) => AXObjects.get(name).type === 'widget')
);

/** @type {Set<string>} */
const non_interactive_ax_objects = new Set(
	[...AXObjects.keys()].filter((name) =>
		['windows', 'structure'].includes(AXObjects.get(name).type)
	)
);

/** @param {ARIARoleRelationConcept} schema */
function get_attributes(schema) {
	return schema.attributes?.map(({ name, value }) =>
		value === undefined ? { name } : { name, value }
	);
}

/** @type {Map<string, Array<{ attributes?: SchemaAttributes, interactivity: Interactivity }>>} */
const element_interactivity_candidates = new Map();

/** @type {Array<[Array<[ARIARoleRelationConcept, Set<string>]>, Set<string>, Interactivity]>} */
const interactivity_sources = [
	[elementRoles.entries(), interactive_roles, 'interactive'],
	[elementRoles.entries(), non_interactive_roles, 'non-interactive'],
	[elementAXObjects.entries(), interactive_ax_objects, 'interactive'],
	[elementAXObjects.entries(), non_interactive_ax_objects, 'non-interactive']
];

for (const [schemas, names, interactivity] of interactivity_sources) {
	for (const [schema, values] of schemas) {
		// `<header>` only has the `banner` role when it isn't inside sectioning content
		if (schema.name === 'header' && names === non_interactive_roles) continue;
		if (![...values].every((value) => names.has(value))) continue;

		const candidates = element_interactivity_candidates.get(schema.name) ?? [];
		const attributes = get_attributes(schema);
		element_interactivity_candidates.set(schema.name, candidates);

		// an earlier candidate with the same attributes always wins
		if (!candidates.some((candidate) => print(candidate.attributes) === print(attributes))) {
			candidates.push({ attributes, interactivity });
		}
	}
}

for (const candidates of element_interactivity_candidates.values()) {
	const unconditional = candidates.findIndex((candidate) => !candidate.attributes);
	if (unconditional === -1) continue;

	// drop the candidates that can't change the answer
	const { interactivity } = candidates[unconditional];
	let start = unconditional;
	while (start > 0 && candidates[start - 1].interactivity === interactivity) start -= 1;
	candidates.splice(start, candidates.length - start, { interactivity });
}

/** @type {Map<string, Array<{ attributes?: SchemaAttributes, semantic_roles: Set<string> }>>} */
const element_semantic_roles = new Map();

for (const [schema, ax_objects] of /** @type {Array<[ARIARoleRelationConcept, Set<string>]>} */ (
	elementAXObjects.entries()
)) {
	/** @type {Set<string>} */
	const semantic_roles = new Set();

	for (const name of ax_objects) {
		for (const role of AXObjectRoles.get(name) ?? []) {
			semantic_roles.add(role.name);
		}
	}

	if (semantic_roles.size === 0) continue;

	const candidate = { attributes: get_attributes(schema), semantic_roles };
	const candidates = element_semantic_roles.get(schema.name);
	if (candidates) candidates.push(candidate);
	else element_semantic_roles.set(schema.name, [candidate]);
}

const role_props = [...role_definitions.values()].map((role) => Object.keys(role.props));

// every role that supports any property supports these, so each role only lists the rest
const global_aria_properties = new Set(
	/** @type {string[]} */ (aria.keys()).filter((name) =>
		role_props.every((props) => props.length === 0 || props.includes(name))
	)
);

const role_data = new Map(
	[...role_definitions].map(([name, role]) => {
		const props = Object.keys(role.props);
		const required_props = Object.keys(role.requiredProps);
		return [
			name,
			{
				props: props.filter((name) => !global_aria_properties.has(name)),
				required_props: required_props.length > 0 ? required_props : undefined,
				global: props.length > 0 ? undefined : false
			}
		];
	})
);

const aria_properties = new Map(
	aria.entries().map(([name, { type, values }]) => [name, { type, values }])
);

/**
 * @param {unknown} value
 * @returns {string}
 */
function print(value) {
	if (value instanceof Set) return `new Set(${print([...value])})`;
	if (Array.isArray(value)) return `[${value.map(print).join(', ')}]`;
	if (typeof value === 'string') return `'${value}'`;
	if (value && typeof value === 'object') {
		const entries = Object.entries(value).filter(([, v]) => v !== undefined);
		return `{ ${entries.map(([k, v]) => `${k}: ${print(v)}`).join(', ')} }`;
	}
	return String(value);
}

/** @param {Map<string, unknown>} map */
function print_map(map) {
	const entries = [...map].map(([key, value]) => {
		const line = `\t${print([key, value])}`;
		if (line.length <= 100 || !Array.isArray(value)) return line;
		return `\t['${key}', [\n${value.map((item) => `\t\t${print(item)}`).join(',\n')}\n\t]]`;
	});

	return `new Map([\n${entries.join(',\n')}\n])`;
}

/** @param {Set<string>} set */
function print_set(set) {
	const lines = [''];
	for (const name of set) {
		if (lines[lines.length - 1].length + name.length > 90) lines.push('');
		lines[lines.length - 1] += `'${name}', `;
	}
	const body = lines.map((line) => `\t${line.trim()}`).join('\n');
	return `new Set([\n${body.slice(0, -1)}\n])`;
}

const content = `/* This file is generated by scripts/generate-a11y-data.js. Do not edit! */

/** @typedef {{ name: string, value?: string | number }} SchemaAttribute */

/** @type {Map<string, { type: string, values?: Array<string | boolean> }>} */
export const aria_properties = ${print_map(aria_properties)};

/** The ARIA properties that a role supports unless it has \`global: false\` */
export const global_aria_properties = ${print_set(global_aria_properties)};

/**
 * \`props\` are the ARIA properties that a role supports besides the global ones
 * @type {Map<string, { props: string[], required_props?: string[], global?: false }>}
 */
export const roles = ${print_map(role_data)};

/** @type {Set<string>} */
export const abstract_roles = ${print_set(abstract_roles)};

/** @type {Set<string>} */
export const interactive_roles = ${print_set(interactive_roles)};

/** @type {Set<string>} */
export const non_interactive_roles = ${print_set(non_interactive_roles)};

/**
 * The first candidate whose attributes an element has decides its interactivity.
 * An element that matches none of them is static
 * @type {Map<string, Array<{ attributes?: SchemaAttribute[], interactivity: 'interactive' | 'non-interactive' }>>}
 */
export const element_interactivity_candidates = ${print_map(element_interactivity_candidates)};

/**
 * The roles that an element has natively, depending on its attributes
 * @type {Map<string, Array<{ attributes?: SchemaAttribute[], semantic_roles: Set<string> }>>}
 */
export const element_semantic_roles = ${print_map(element_semantic_roles)};
`;

if (!fs.existsSync(file) || fs.readFileSync(file, 'utf-8') !== content) {
	fs.writeFileSync(file, content);
}
