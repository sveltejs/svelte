import { assert, describe, it } from 'vitest';
import { compile } from 'svelte/compiler';

describe('css.hasGlobal', () => {
	it.each([
		':global { body { color: green } }',
		':global(p) { @media all { color: red } }',
		':root { @media all { color: red } }',
		':global(p) { &:hover { color: red } }',
		':global(p) { &.local { color: red } }',
		':global(p) { & :global(span) { color: red } }',
		':global(p) { @apply underline; }',
		'@font-face { font-family: a; src: url(a.woff2) }',
		'@property --a { syntax: "*"; inherits: false }',
		':global { @keyframes fade {} }',
		'@import "theme.css";',
		'@layer base, theme;'
	])('is true for %s', (style) => {
		const { css } = compile(`<style>${style}</style>`, {});
		assert.equal(css?.hasGlobal, true);
	});

	it.each([
		'p :global { a { color: red } }',
		'p { @media all { color: red } }',
		':global(p) { & p { color: red } }',
		'@reference "theme.css";',
		':root { @media all { p { color: red } } }',
		'@keyframes fade { to { opacity: 0 } }'
	])('is false for %s', (style) => {
		const { css } = compile(`<p>hello</p><style>${style}</style>`, {});
		assert.equal(css?.hasGlobal, false);
	});
});
