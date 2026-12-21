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
	'true-false-undefined': 'boolean or undefined'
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

/**
 * The parents of each role, with the condition under which each one applies
 * @type {Map<string, Array<[string, string]>>}
 */
const parents = new Map();

for (const [name, role] of roles) {
	ours.add(`role ${name} exists`);
	if (role.kind === 'abstract') ours.add(`role ${name} is abstract`);
	if (role.kind === 'interactive') ours.add(`role ${name} descends from widget or window`);
	for (const prop of role.required_props ?? []) ours.add(`role ${name} requires ${prop}`);

	for (const prop of [...role.props, ...(role.global === false ? [] : global_aria_properties)]) {
		if (!role.prohibited_props?.includes(prop)) ours.add(`role ${name} supports ${prop}`);
	}
}

for (const [name, property] of aria_properties) {
	ours.add(`property ${name} is ${property.type}`);

	if ('values' in property) {
		for (const value of property.values) ours.add(`property ${name} allows ${value}`);
	}
}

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
			if (cell === 'parent') parents.set(name, []);

			for (const item of content.split('<li>')) {
				const reference = item.match(/-reference"[^>]*><code>([^<]+)<\/code>/)?.[1];
				if (!reference || item.includes('deprecated on this role')) continue;

				// such as `(if focusable)`
				const condition = item.match(/\(((?:if|when) [^)]+)\)/)?.[1] ?? '';

				if (cell === 'parent') {
					parents.get(name)?.push([reference, condition]);
					continue;
				}

				const prop = `${reference.replace(' (state)', '')}${condition && ` ${condition}`}`;
				theirs.add(`role ${name} supports ${prop}`);

				if (cell === 'required-properties' || item.includes('(required)')) {
					theirs.add(`role ${name} requires ${prop}`);
				}
			}
		}
	}

	if (name === '') throw new Error(`Found nothing to compare in the ${spec} spec`);
}

// `none` is a synonym of `presentation` and has no table of its own
for (const line of theirs) {
	if (line.startsWith('role presentation ')) theirs.add(line.replace('presentation', 'none'));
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

	if (condition !== undefined && !theirs.has(`role ${name} is abstract`)) {
		theirs.add(`role ${name} descends from widget or window${condition && ` ${condition}`}`);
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
	const known = new Set(fs.readFileSync(known_file, 'utf-8').split(/\r?\n/).filter(Boolean));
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
