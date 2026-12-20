// Reports where `src/compiler/phases/2-analyze/visitors/shared/a11y/aria.js` differs from the ARIA specs.
// Differences we already know about are listed in `a11y-spec-differences.txt`, pass `--update` to rewrite it
import fs from 'node:fs';
import process from 'node:process';
import {
	aria_properties,
	global_aria_properties,
	roles
} from '../src/compiler/phases/2-analyze/visitors/shared/a11y/aria.js';

const known_file = new URL('./a11y-spec-differences.txt', import.meta.url);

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
	'true-false-undefined': 'boolean'
};

/**
 * @param {string} html
 * @param {string} kind
 * @returns {Array<[string, string]>} the id of each `kind` section and the markup up to the next one
 */
function sections(html, kind) {
	const parts = html.split(
		new RegExp(`<(?:section|div) class="(?:${kind})(?: [^"]*)?" id="([^"]+)"`)
	);
	/** @type {Array<[string, string]>} */
	const result = [];

	for (let i = 1; i < parts.length; i += 2) {
		result.push([parts[i], parts[i + 1]]);
	}

	return result;
}

/**
 * @param {string} body
 * @param {string} name
 */
function cell(body, name) {
	return body.match(new RegExp(`<td class="${name}"[^>]*>(.*?)</td>`, 's'))?.[1] ?? '';
}

/**
 * The roles, properties and states that a cell links to, without the ones deprecated for this role
 * @param {string} cell
 */
function references(cell) {
	return cell
		.split('<li>')
		.filter((item) => !item.includes('deprecated on this role'))
		.flatMap((item) => [...item.matchAll(/-reference"[^>]*><code>([^<]+)<\/code>/g)])
		.map((match) => match[1].replace(' (state)', ''));
}

/** @type {Map<string, { abstract: boolean, parents: string[], props: Set<string>, required: string[] }>} */
const spec_roles = new Map();

/** @type {Map<string, { type: string, values: string[] }>} */
const spec_properties = new Map();

for (const name of ['wai-aria', 'dpub-aria', 'graphics-aria']) {
	const response = await fetch(`https://www.w3.org/TR/${name}/`);
	if (!response.ok) throw new Error(`Failed to fetch the ${name} spec: ${response.status}`);
	const html = await response.text();

	for (const [id, body] of sections(html, 'role')) {
		const required = references(cell(body, 'role-required-properties'));

		spec_roles.set(id, {
			abstract: cell(body, 'role-abstract').includes('True'),
			parents: references(cell(body, 'role-parent')),
			props: new Set([
				...required,
				...references(cell(body, 'role-properties')),
				...references(cell(body, 'role-inherited'))
			]),
			required
		});
	}

	for (const [id, body] of sections(html, 'property|state')) {
		const type = cell(body, '(?:property|state)-value').match(/#valuetype_([a-z_-]+)/)?.[1];

		spec_properties.set(id, {
			type: value_types[type ?? ''] ?? `unknown (${type})`,
			// a value with a space in it is a default made of several tokens
			values: [...body.matchAll(/class="value-name"[^>]*>(.*?)<\/th>/gs)]
				.map((match) => match[1].replace(/<[^>]+>|\(default\)/g, '').trim())
				.filter((value) => !value.includes(' '))
		});
	}
}

/**
 * @param {string} name
 * @returns {boolean} whether the role descends from `widget` or `window`
 */
function is_widget(name) {
	const parents = spec_roles.get(name)?.parents ?? [];
	return parents.some((parent) => parent === 'widget' || parent === 'window' || is_widget(parent));
}

/**
 * @param {Iterable<string>} a
 * @param {Iterable<string>} b
 */
function without(a, b) {
	const exclude = new Set(b);
	return [...a].filter((item) => !exclude.has(item)).sort();
}

/** @type {string[]} */
const differences = [];

for (const name of new Set([...roles.keys(), ...spec_roles.keys()])) {
	const role = roles.get(name);
	const spec = spec_roles.get(name);

	if (!role || !spec) {
		differences.push(`role ${name}: not in ${role ? 'the specs' : 'aria.js'}`);
		continue;
	}

	if (spec.abstract !== (role.kind === 'abstract')) {
		differences.push(`role ${name}: ${spec.abstract ? '' : 'not '}abstract in the specs`);
	} else if (!spec.abstract && is_widget(name) !== (role.kind === 'interactive')) {
		differences.push(`role ${name}: ${is_widget(name) ? '' : 'not '}a widget in the specs`);
	}

	const props = [...role.props, ...(role.global === false ? [] : global_aria_properties)];
	const extra = without(props, spec.props);
	const missing = without(spec.props, props);
	const required = role.required_props ?? [];

	if (extra.length > 0) {
		differences.push(`role ${name}: supports ${extra.join(', ')}, the specs do not`);
	}

	if (missing.length > 0) {
		differences.push(`role ${name}: does not support ${missing.join(', ')}, the specs do`);
	}

	if (without(required, spec.required).length + without(spec.required, required).length > 0) {
		differences.push(
			`role ${name}: requires ${required.join(', ') || 'nothing'}, the specs require ${spec.required.join(', ') || 'nothing'}`
		);
	}
}

for (const name of new Set([...aria_properties.keys(), ...spec_properties.keys()])) {
	const property = aria_properties.get(name);
	const spec = spec_properties.get(name);

	if (!property || !spec) {
		differences.push(`property ${name}: not in ${property ? 'the specs' : 'aria.js'}`);
		continue;
	}

	if (property.type !== spec.type) {
		differences.push(`property ${name}: is ${property.type}, the specs say ${spec.type}`);
	}

	if ('values' in property && property.values.toSorted().join() !== spec.values.toSorted().join()) {
		differences.push(
			`property ${name}: allows ${property.values.join(', ')}, the specs allow ${spec.values.join(', ')}`
		);
	}
}

differences.sort();

if (process.argv.includes('--update')) {
	fs.writeFileSync(known_file, differences.join('\n') + '\n');
} else {
	const known = fs.readFileSync(known_file, 'utf-8').trim().split('\n');
	const changes = [
		...without(differences, known).map((difference) => `+ ${difference}`),
		...without(known, differences).map((difference) => `- ${difference}`)
	];

	if (changes.length > 0) {
		// eslint-disable-next-line no-console
		console.error(
			`${changes.join('\n')}\n\nRun again with --update to accept these differences from the ARIA specs`
		);
		process.exitCode = 1;
	}
}
