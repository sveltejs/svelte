import type { ClassValue, SvelteHTMLElements } from 'svelte/elements';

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

const handle_error = (event: ErrorEvent) => event.message;
const window_errors: SvelteHTMLElements['svelte:window'] = {
	// @ts-expect-error legacy on:error|capture uses the same property as on:error
	'on:error': handle_error,
	onerror: (event) => {
		const target: Window = event.currentTarget;
		return event.message;
	},
	// @ts-expect-error capture also receives resource errors
	onerrorcapture: handle_error
};

const video_errors: SvelteHTMLElements['video'] = {
	// @ts-expect-error media errors are plain events
	onerror: handle_error
};
