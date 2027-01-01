import type {
	ClassValue,
	HTMLAttributes,
	HTMLButtonAttributes,
	HTMLDialogAttributes,
	HTMLInputAttributes,
	HTMLSlotAttributes,
	HTMLTemplateAttributes,
	SvelteHTMLElements
} from 'svelte/elements';

interface Conditions {
	selected: number;
}

declare const conditions: Conditions;
const classes: ClassValue = conditions;
const overrides: ClassValue = ['foo bar', { bar: false }, [classes, { foo: undefined }]];
const html: SvelteHTMLElements['div']['class'] = overrides;

// Test the array member directly, since arrays also satisfy Record<string, any>.
const nested: Extract<ClassValue, unknown[]> = [html, false, null, undefined, 0, 1n];
const svg: SvelteHTMLElements['svg']['class'] = nested;

// @ts-expect-error booleans are allowed in arrays, not as standalone class values
const invalid: ClassValue = false;

const button: HTMLButtonAttributes = {
	command: 'show-modal',
	commandfor: 'd',
	popovertarget: 'p'
};
const dialog: HTMLDialogAttributes = { oncommand: (event) => event.currentTarget.tagName };
const div: HTMLAttributes<HTMLDivElement> = {
	onanimationcancel: () => {},
	oncommand: (event) => event.command,
	onsecuritypolicyviolation: (event) => event.violatedDirective,
	exportparts: 'foo: bar'
};
const slot: HTMLSlotAttributes = { onslotchange: () => {} };
const template: HTMLTemplateAttributes = {
	shadowrootmode: 'open',
	shadowrootclonable: true,
	shadowrootdelegatesfocus: true,
	shadowrootserializable: true
};
const input: HTMLInputAttributes = {
	type: 'button',
	popovertarget: 'p',
	popovertargetaction: 'toggle'
};
