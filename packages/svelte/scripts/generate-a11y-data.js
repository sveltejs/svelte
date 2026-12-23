// Regenerates `src/compiler/phases/2-analyze/visitors/shared/a11y/aria.js` from the ARIA specs.
// `a11y-spec-overrides.txt` lists where we differ from them
import fs from 'node:fs';

const file = new URL(
	'../src/compiler/phases/2-analyze/visitors/shared/a11y/aria.js',
	import.meta.url
);

const overrides_file = new URL('./a11y-spec-overrides.txt', import.meta.url);

/** @type {Record<string, string>} */
const value_types = {
	idref: 'id',
	idref_list: 'idlist',
	integer: 'integer',
	number: 'number',
	string: 'string',
	token: 'token',
	token_list: 'tokenlist',
	tristate: 'tristate',
	'true-false': 'boolean',
	'true-false-undefined': 'boolean or undefined'
};

// the start of each role, property and state, then the table cells and allowed values we read from it
const spec_part =
	/<(?:section|div) class="(role|property|state)(?: [^"]*)?" id="([^"]+)"|<td class="(?:role|property|state)-(abstract|parent|required-properties|properties|inherited|disallowed|value)"[^>]*>(.*?)<\/td>|class="value-name"[^>]*>(.*?)<\/th>/gs;

/**
 * What the specs say, one statement each
 * @type {Set<string>}
 */
const statements = new Set();

/**
 * The parents of each role, with the condition under which each one applies
 * @type {Map<string, Array<[string, string]>>}
 */
const parents = new Map();

const pages = await Promise.all(
	['wai-aria', 'dpub-aria', 'graphics-aria'].map(async (spec) => {
		const response = await fetch(`https://www.w3.org/TR/${spec}/`);
		if (!response.ok) throw new Error(`Failed to fetch the ${spec} spec: ${response.status}`);
		return [spec, await response.text()];
	})
);

for (const [spec, html] of pages) {
	let name = '';
	let has_tokens = false;
	let references = 0;

	for (const [, kind, id, cell, content = '', value] of html.matchAll(spec_part)) {
		if (id) {
			name = id;
			has_tokens = false;
			if (kind === 'role') statements.add(`role ${name} exists`);
		} else if (value !== undefined) {
			const token =
				value
					.match(/(?:^|>)([^<>]+)/)?.[1]
					.replace('(default)', '')
					.trim() ?? '';

			if (has_tokens) {
				// a value with a space in it is a default made of several tokens
				if (!token.includes(' ')) statements.add(`property ${name} allows ${token}`);
			} else if (token === 'undefined' && statements.delete(`property ${name} is tristate`)) {
				statements.add(`property ${name} is tristate or undefined`);
			}
		} else if (cell === 'abstract') {
			if (content.includes('True')) statements.add(`role ${name} is abstract`);
		} else if (cell === 'value') {
			const type = value_types[content.match(/#valuetype_([a-z_-]+)/)?.[1] ?? ''];
			has_tokens = type === 'token' || type === 'tokenlist';
			statements.add(`property ${name} is ${type}`);
		} else {
			if (cell === 'parent') parents.set(name, []);

			for (const item of content.split('<li>')) {
				const reference = item.match(/-reference"[^>]*><code>([^<]+)<\/code>/)?.[1];
				if (!reference) continue;
				references++;

				// we warn about a property that is deprecated on a role as if the role did not support it
				if (item.includes('deprecated on this role')) continue;

				// such as `(if focusable)`
				const condition = item.match(/\(((?:if|when) [^)]+)\)/)?.[1] ?? '';

				if (cell === 'parent') {
					parents.get(name)?.push([reference, condition]);
					continue;
				}

				const prop = `${reference.replace(' (state)', '')}${condition && ` ${condition}`}`;

				if (cell === 'disallowed') {
					statements.add(`role ${name} prohibits ${prop}`);
					continue;
				}

				statements.add(`role ${name} supports ${prop}`);

				if (cell === 'required-properties' || item.includes('(required)')) {
					statements.add(`role ${name} requires ${prop}`);
				}
			}
		}
	}

	// otherwise a page we cannot read would look like a spec that has dropped everything
	if (references === 0) throw new Error(`Found nothing to read in the ${spec} spec`);
}

// `none` is a synonym of `presentation` and has no table of its own
if (statements.has('role none exists')) {
	for (const line of statements) {
		if (line.startsWith('role presentation ')) {
			statements.add(line.replace('presentation', 'none'));
		}
	}
}

/**
 * @param {string} name
 * @returns {string | undefined} `''` if the role descends from `widget` or `window`, or the condition under which it does
 */
function widget_condition(name) {
	let result;

	for (const [parent, condition] of parents.get(name) ?? []) {
		const inherited = parent === 'widget' || parent === 'window' ? '' : widget_condition(parent);
		if (inherited === undefined) continue;

		result = condition || inherited;
		if (result === '') break;
	}

	return result;
}

for (const name of parents.keys()) {
	const condition = widget_condition(name);

	if (condition !== undefined && !statements.has(`role ${name} is abstract`)) {
		statements.add(`role ${name} descends from widget or window${condition && ` ${condition}`}`);
	}
}

const unused = [];

for (const line of fs.readFileSync(overrides_file, 'utf-8').split(/\r?\n/)) {
	if (line === '' || line.startsWith('#')) continue;

	const statement = line.slice(2);
	const add = line.startsWith('+ ');
	if (!add && !line.startsWith('- ')) throw new Error(`Expected "+ " or "- " in "${line}"`);

	if (statements.has(statement) === add) unused.push(line);
	else if (add) statements.add(statement);
	else statements.delete(statement);
}

if (unused.length > 0) {
	throw new Error(
		`The specs already agree with these overrides, remove them:\n${unused.join('\n')}`
	);
}

/**
 * @param {string} prefix
 * @returns {string[]} what follows `prefix` in each statement that starts with it, in the order of the specs
 */
function after(prefix) {
	return [...statements]
		.filter((line) => line.startsWith(prefix))
		.map((line) => line.slice(prefix.length));
}

const aria_properties = after('property ')
	.filter((rest) => rest.includes(' is '))
	.map((rest) => {
		const name = rest.split(' ')[0];
		const [type, ...others] = after(`property ${name} is `);
		const values = after(`property ${name} allows `);

		if (others.length > 0 || !Object.values(value_types).includes(type) || type.includes(' ')) {
			throw new Error(`The a11y checks cannot validate ${name}, which is ${[type, ...others]}`);
		}

		return [name, { type, values: values.length > 0 ? values : undefined }];
	})
	.sort(([a], [b]) => (a < b ? -1 : 1));

const role_names = after('role ')
	.filter((rest) => rest.endsWith(' exists'))
	.map((rest) => rest.split(' ')[0])
	.sort();

// a property that is only supported under some condition still counts as supported
const supported = new Map(
	role_names.map((name) => [
		name,
		[...new Set(after(`role ${name} supports `).map((prop) => prop.split(' ')[0]))].sort()
	])
);

// every role that supports any property supports or prohibits these, so each role only lists the rest
const global_aria_properties = aria_properties
	.map(([name]) => /** @type {string} */ (name))
	.filter((name) =>
		[...supported].every(
			([role, props]) =>
				props.length === 0 ||
				props.includes(name) ||
				statements.has(`role ${role} prohibits ${name}`)
		)
	);

const roles = role_names.map((name) => {
	const props = supported.get(name) ?? [];

	// a property that is only required under some condition does not count as required
	const required_props = after(`role ${name} requires `)
		.filter((prop) => !prop.includes(' '))
		.sort();
	const prohibited_props = after(`role ${name} prohibits `).sort();

	return [
		name,
		{
			// `generic` is meant to have no semantic meaning
			kind: statements.has(`role ${name} is abstract`)
				? 'abstract'
				: name === 'generic'
					? undefined
					: statements.has(`role ${name} descends from widget or window`)
						? 'interactive'
						: 'non-interactive',
			props: props.filter((prop) => !global_aria_properties.includes(prop)),
			required_props: required_props.length > 0 ? required_props : undefined,
			prohibited_props: prohibited_props.length > 0 ? prohibited_props : undefined,
			global: props.length > 0 ? undefined : false
		}
	];
});

/**
 * @param {unknown} value
 * @returns {string}
 */
function print(value) {
	if (Array.isArray(value)) return `[${value.map(print).join(', ')}]`;
	if (typeof value === 'string') return `'${value}'`;
	if (value && typeof value === 'object') {
		const entries = Object.entries(value).filter(([, v]) => v !== undefined);
		return `{ ${entries.map(([k, v]) => `${k}: ${print(v)}`).join(', ')} }`;
	}
	return String(value);
}

/** @param {unknown[]} items */
function print_lines(items) {
	return `[\n${items.map((item) => `\t${print(item)}`).join(',\n')}\n]`;
}

const content = `/* This file is generated by scripts/generate-a11y-data.js. Do not edit! */

/**
 * @typedef {{ type: 'boolean' | 'id' | 'idlist' | 'integer' | 'number' | 'string' | 'tristate' } | { type: 'token' | 'tokenlist', values: string[] }} AriaProperty
 */

/** @type {Map<string, AriaProperty>} */
export const aria_properties = new Map(${print_lines(aria_properties)});

/** The ARIA properties that a role supports unless it has \`global: false\` */
export const global_aria_properties = new Set(${print_lines(global_aria_properties)});

/**
 * \`props\` are the ARIA properties that a role supports besides the global ones
 * @type {Map<string, { kind?: 'abstract' | 'interactive' | 'non-interactive', props: string[], required_props?: string[], prohibited_props?: string[], global?: false }>}
 */
export const roles = new Map(${print_lines(roles)});
`;

if (fs.readFileSync(file, 'utf-8') !== content) {
	fs.writeFileSync(file, content);
}
