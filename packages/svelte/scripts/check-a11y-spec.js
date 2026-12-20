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

// the start of each role, property and state, then the table cells and allowed values we read from it
const spec_part =
	/<(?:section|div) class="(role|property|state)(?: [^"]*)?" id="([^"]+)"|<td class="(?:role|property|state)-(abstract|parent|required-properties|properties|inherited|value)"[^>]*>(.*?)<\/td>|class="value-name"[^>]*>(.*?)<\/th>/gs;

/**
 * What `aria.js` says and what the specs say, one statement each
 * @type {Set<string>}
 */
const ours = new Set();

/** @type {Set<string>} */
const theirs = new Set();

/** @type {Map<string, string[]>} */
const parents = new Map();

for (const [name, role] of roles) {
	ours.add(`role ${name} exists`);
	if (role.kind === 'abstract') ours.add(`role ${name} is abstract`);
	if (role.kind === 'interactive') ours.add(`role ${name} is a widget`);
	for (const prop of role.required_props ?? []) ours.add(`role ${name} requires ${prop}`);

	for (const prop of [...role.props, ...(role.global === false ? [] : global_aria_properties)]) {
		ours.add(`role ${name} supports ${prop}`);
	}
}

for (const [name, property] of aria_properties) {
	ours.add(`property ${name} is ${property.type}`);

	if ('values' in property) {
		for (const value of property.values) ours.add(`property ${name} allows ${value}`);
	}
}

const pages = await Promise.all(
	['wai-aria', 'dpub-aria', 'graphics-aria'].map(async (name) => {
		const response = await fetch(`https://www.w3.org/TR/${name}/`);
		if (!response.ok) throw new Error(`Failed to fetch the ${name} spec: ${response.status}`);
		return response.text();
	})
);

for (const html of pages) {
	let name = '';
	let has_tokens = false;

	for (const [, kind, id, cell, content = '', value] of html.matchAll(spec_part)) {
		if (id) {
			name = id;
			has_tokens = false;
			if (kind === 'role') theirs.add(`role ${name} exists`);
		} else if (value !== undefined) {
			// a value with a space in it is a default made of several tokens
			const token = value.replace(/<[^>]+>|\(default\)/g, '').trim();
			if (has_tokens && !token.includes(' ')) theirs.add(`property ${name} allows ${token}`);
		} else if (cell === 'abstract') {
			if (content.includes('True')) theirs.add(`role ${name} is abstract`);
		} else if (cell === 'value') {
			const type = value_types[content.match(/#valuetype_([a-z_-]+)/)?.[1] ?? ''];
			has_tokens = type === 'token' || type === 'tokenlist';
			theirs.add(`property ${name} is ${type}`);
		} else {
			// what the cell links to, without the properties deprecated for this role
			const references = content
				.split('<li>')
				.filter((item) => !item.includes('deprecated on this role'))
				.flatMap((item) => [...item.matchAll(/-reference"[^>]*><code>([^<]+)<\/code>/g)])
				.map((match) => match[1].replace(' (state)', ''));

			if (cell === 'parent') {
				parents.set(name, references);
			} else {
				for (const prop of references) {
					theirs.add(`role ${name} supports ${prop}`);
					if (cell === 'required-properties') theirs.add(`role ${name} requires ${prop}`);
				}
			}
		}
	}
}

/**
 * @param {string} name
 * @returns {boolean} whether the role descends from `widget` or `window`
 */
function is_widget(name) {
	return (parents.get(name) ?? []).some(
		(parent) => parent === 'widget' || parent === 'window' || is_widget(parent)
	);
}

for (const name of parents.keys()) {
	if (!theirs.has(`role ${name} is abstract`) && is_widget(name)) {
		theirs.add(`role ${name} is a widget`);
	}
}

/**
 * @param {Set<string>} a
 * @param {Set<string>} b
 */
function only(a, b) {
	return [...a].filter((line) => !b.has(line));
}

const differences = new Set(
	[
		...only(ours, theirs).map((line) => `${line} (only in aria.js)`),
		...only(theirs, ours).map((line) => `${line} (only in the specs)`)
	].sort()
);

if (process.argv.includes('--update')) {
	fs.writeFileSync(known_file, [...differences].join('\n') + '\n');
} else {
	const known = new Set(fs.readFileSync(known_file, 'utf-8').trim().split('\n'));
	const changes = [
		...only(differences, known).map((line) => `+ ${line}`),
		...only(known, differences).map((line) => `- ${line}`)
	];

	if (changes.length > 0) {
		// eslint-disable-next-line no-console
		console.error(
			`${changes.join('\n')}\n\nRun again with --update to accept these differences from the ARIA specs`
		);
		process.exitCode = 1;
	}
}
