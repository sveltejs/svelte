<script lang="ts">
	import { getAbortSignal } from 'svelte';
	let query = $state('');
	let upper = $state('');
	let short = $state('');
	let held: Array<() => void> = [];

	function hold(value: string) {
		if (value === '') return value;
		const { promise, resolve } = Promise.withResolvers<string>();
		held.push(() => resolve(value));
		return promise;
	}

	let normal = $state('');
	let pending = new Map<string, () => void>();

	$effect(() => {
		if (normal !== normal.toUpperCase()) normal = normal.toUpperCase();
	});

	function wait(value: string) {
		if (value === '') return value;
		const { promise, resolve } = Promise.withResolvers<string>();
		pending.set(value, () => resolve(value));
		return promise;
	}

	export function settle(value: string) {
		pending.get(value)?.();
	}

	let caps = $state(false);
	let word = $state('');
	let later = new Map<string, () => void>();

	function defer<T>(value: T) {
		const { promise, resolve } = Promise.withResolvers<T>();
		later.set(String(value), () => resolve(value));
		return promise;
	}

	export function toggle() {
		caps = !caps;
	}

	export function finish(key: string) {
		later.get(key)?.();
	}

	let panel = $state('');
	let shown = $state(false);

	function fetch_results(value: string, signal: AbortSignal) {
		return new Promise<string>((_, reject) => {
			signal.addEventListener('abort', () => reject(signal.reason));
		});
	}

	export function release() {
		held.shift()?.();
	}
	let resolvers: Array<() => void> = [];

	function push<T>(value: T) {
		const { promise, resolve } = Promise.withResolvers<T>();
		resolvers.push(() => resolve(value));
		return promise;
	}

	export function shout() {
		query = query.toUpperCase();
	}

	export function resolve(i: number) {
		resolvers[i]();
	}
</script>

<input bind:value={query} onkeydown={(e) => e.key === 'Escape' && (query = '')} />
<input bind:value={upper} oninput={() => (upper = upper.toUpperCase())} />
<svelte:boundary>
	<p>{await push(query)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>

<input
	bind:value={() => short, (v) => (short = v.slice(0, 2))}
	onkeydown={(e) => e.key === 'Escape' && (short = '')}
/>
<svelte:boundary>
	<span>{await hold(short)}</span>

	{#snippet pending()}
		<span>loading...</span>
	{/snippet}
</svelte:boundary>

<input bind:value={normal} />
<svelte:boundary>
	<b>{await wait(normal)}</b>

	{#snippet pending()}
		<b>loading...</b>
	{/snippet}
</svelte:boundary>

<input bind:value={() => (caps ? word.toUpperCase() : word), (v) => (word = v)} />
<svelte:boundary>
	<i>{await defer(caps)}</i>
	<i>{await defer(word)}</i>

	{#snippet pending()}
		<i>loading...</i>
	{/snippet}
</svelte:boundary>

<input
	bind:value={panel}
	oninput={() => (shown = true)}
	onkeydown={(e) => e.key === 'Escape' && (panel = '')}
/>
{#if shown}
	<svelte:boundary>
		<u>{panel === '' ? '' : await fetch_results(panel, getAbortSignal())}</u>

		{#snippet pending()}
			<u>loading...</u>
		{/snippet}
	</svelte:boundary>
{/if}
