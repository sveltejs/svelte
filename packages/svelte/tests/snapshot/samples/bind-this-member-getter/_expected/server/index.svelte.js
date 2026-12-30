import * as $ from 'svelte/internal/server';

export default function Bind_this_member_getter($$renderer) {
	const refs = { api: { get: () => null, set: () => {} } };

	$$renderer.push(`<div></div>`);
}