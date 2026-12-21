import type {
	ClassValue,
	HTMLAttributes,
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

// Events and attributes that are in the DOM lib or the HTML spec
const dialog: HTMLDialogAttributes = {
	oncommand(e) {
		if (e.command === '--archive') e.currentTarget.close(e.source?.id);
	},
	oncommandcapture: (e: Event & { readonly command: string; readonly source: Element | null }) =>
		e.command
};
const commandevent: HTMLDialogAttributes = {
	oncommand: (e: CommandEvent) => e.command,
	oncommandcapture: (e: CommandEvent) => e.source
};
const animationcancel: HTMLAttributes<HTMLDivElement> = {
	onanimationcancel: (e) => e.animationName
};
const securitypolicyviolation: HTMLAttributes<HTMLDivElement> = {
	onsecuritypolicyviolation: (e) => e.blockedURI
};
const slot: HTMLSlotAttributes = { onslotchange: () => {} };
const slotchange: HTMLAttributes<HTMLDivElement> = { onslotchange: () => {} };
const exportparts: HTMLAttributes<HTMLDivElement> = { exportparts: 'a, b:c' };
const template: HTMLTemplateAttributes = {
	shadowrootmode: 'open',
	shadowrootclonable: true,
	shadowrootdelegatesfocus: true,
	shadowrootserializable: true
};
const popover: HTMLInputAttributes = {
	type: 'button',
	popovertarget: 'p',
	popovertargetaction: 'toggle'
};
