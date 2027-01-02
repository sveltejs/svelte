import 'svelte/internal/init-operations';
import 'svelte/internal/disclose-version';
import 'svelte/internal/flags/legacy';
import * as $ from 'svelte/internal/client';

var root = $.from_html(`<div></div>`);

export default function Bind_this_member_getter($$anchor) {
	const refs = { api: { get: () => null, set: () => {} } };
	var div = root();

	$.bind_this(div, refs.api.set, refs?.api?.get);
	$.append($$anchor, div);
}