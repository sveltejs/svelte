import { DEV } from 'esm-env';
import { state, check_mutation, unchecked_set } from '../internal/client/reactivity/sources.js';
import { tag } from '../internal/client/dev/tracing.js';
import { get } from '../internal/client/runtime.js';
import { REPLACE, SvelteURLSearchParams } from './url-search-params.js';

/** @type {SvelteURL | null} */
let current_url = null;

export function get_current_url() {
	// ideally we'd just export `current_url` directly, but it seems Vitest doesn't respect live bindings
	return current_url;
}

/**
 * A reactive version of the built-in [`URL`](https://developer.mozilla.org/en-US/docs/Web/API/URL) object.
 * Reading properties of the URL (such as `url.href` or `url.pathname`) in an [effect](https://svelte.dev/docs/svelte/$effect) or [derived](https://svelte.dev/docs/svelte/$derived)
 * will cause it to be re-evaluated as necessary when the URL changes.
 *
 * The `searchParams` property is an instance of [SvelteURLSearchParams](https://svelte.dev/docs/svelte/svelte-reactivity#SvelteURLSearchParams).
 *
 * [Example](https://svelte.dev/playground/5a694758901b448c83dc40dc31c71f2a):
 *
 * ```svelte
 * <script>
 * 	import { SvelteURL } from 'svelte/reactivity';
 *
 * 	const url = new SvelteURL('https://example.com/path');
 * </script>
 *
 * <!-- changes to these... -->
 * <input bind:value={url.protocol} />
 * <input bind:value={url.hostname} />
 * <input bind:value={url.pathname} />
 *
 * <hr />
 *
 * <!-- will update `href` and vice versa -->
 * <input bind:value={url.href} size="65" />
 * ```
 */
export class SvelteURL extends URL {
	// `search` and `hash` read as '' both when the query or fragment is absent and when it is
	// present but empty, while `href` differs ('?' or '#' is kept), so `href` is tracked on its
	// own and every setter keeps it in sync
	#href = state(super.href);
	#protocol = state(super.protocol);
	#username = state(super.username);
	#password = state(super.password);
	#hostname = state(super.hostname);
	#port = state(super.port);
	#pathname = state(super.pathname);
	#hash = state(super.hash);
	#search = state(super.search);
	#searchParams;

	/**
	 * @param {string | URL} url
	 * @param {string | URL} [base]
	 */
	constructor(url, base) {
		url = new URL(url, base);
		super(url);

		if (DEV) {
			tag(this.#href, 'SvelteURL.href');
			tag(this.#protocol, 'SvelteURL.protocol');
			tag(this.#username, 'SvelteURL.username');
			tag(this.#password, 'SvelteURL.password');
			tag(this.#hostname, 'SvelteURL.hostname');
			tag(this.#port, 'SvelteURL.port');
			tag(this.#pathname, 'SvelteURL.pathname');
			tag(this.#hash, 'SvelteURL.hash');
			tag(this.#search, 'SvelteURL.search');
		}

		current_url = this;
		this.#searchParams = new SvelteURLSearchParams(url.searchParams);
		current_url = null;
	}

	get hash() {
		return get(this.#hash);
	}

	set hash(value) {
		check_mutation(this.#hash);
		super.hash = value;
		unchecked_set(this.#hash, super.hash);
		// Clearing the hash can strip trailing spaces from an opaque path.
		unchecked_set(this.#pathname, super.pathname);
		unchecked_set(this.#href, super.href);
	}

	get host() {
		get(this.#hostname);
		get(this.#port);
		return super.host;
	}

	set host(value) {
		check_mutation(this.#hostname);
		super.host = value;
		unchecked_set(this.#hostname, super.hostname);
		unchecked_set(this.#port, super.port);
		unchecked_set(this.#href, super.href);
	}

	get hostname() {
		return get(this.#hostname);
	}

	set hostname(value) {
		check_mutation(this.#hostname);
		super.hostname = value;
		unchecked_set(this.#hostname, super.hostname);
		unchecked_set(this.#href, super.href);
	}

	get href() {
		return get(this.#href);
	}

	set href(value) {
		check_mutation(this.#protocol);
		super.href = value;
		unchecked_set(this.#protocol, super.protocol);
		unchecked_set(this.#username, super.username);
		unchecked_set(this.#password, super.password);
		unchecked_set(this.#hostname, super.hostname);
		unchecked_set(this.#port, super.port);
		unchecked_set(this.#pathname, super.pathname);
		unchecked_set(this.#hash, super.hash);
		unchecked_set(this.#search, super.search);
		unchecked_set(this.#href, super.href);
		this.#searchParams[REPLACE](super.searchParams);
	}

	get password() {
		return get(this.#password);
	}

	set password(value) {
		check_mutation(this.#password);
		super.password = value;
		unchecked_set(this.#password, super.password);
		unchecked_set(this.#href, super.href);
	}

	get pathname() {
		return get(this.#pathname);
	}

	set pathname(value) {
		check_mutation(this.#pathname);
		super.pathname = value;
		unchecked_set(this.#pathname, super.pathname);
		unchecked_set(this.#href, super.href);
	}

	get port() {
		return get(this.#port);
	}

	set port(value) {
		check_mutation(this.#port);
		super.port = value;
		unchecked_set(this.#port, super.port);
		unchecked_set(this.#href, super.href);
	}

	get protocol() {
		return get(this.#protocol);
	}

	set protocol(value) {
		check_mutation(this.#protocol);
		super.protocol = value;
		unchecked_set(this.#protocol, super.protocol);
		// changing the protocol can clear the port when it matches the new scheme's default
		unchecked_set(this.#port, super.port);
		unchecked_set(this.#href, super.href);
	}

	get search() {
		return get(this.#search);
	}

	set search(value) {
		check_mutation(this.#search);
		super.search = value;
		unchecked_set(this.#search, super.search);
		// Clearing the query can strip trailing spaces from an opaque path.
		unchecked_set(this.#pathname, super.pathname);
		unchecked_set(this.#href, super.href);
		this.#searchParams[REPLACE](super.searchParams);
	}

	get username() {
		return get(this.#username);
	}

	set username(value) {
		check_mutation(this.#username);
		super.username = value;
		unchecked_set(this.#username, super.username);
		unchecked_set(this.#href, super.href);
	}

	get origin() {
		if (get(this.#protocol) === 'blob:') {
			// A blob URL embeds its origin in the pathname.
			get(this.#pathname);
		} else {
			get(this.#hostname);
			get(this.#port);
		}
		return super.origin;
	}

	get searchParams() {
		return this.#searchParams;
	}

	toString() {
		return this.href;
	}

	toJSON() {
		return this.href;
	}
}
