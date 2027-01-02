<script lang="ts">
	import { getAbortSignal } from 'svelte';

	let a = $state(0);
	let b = $state(0);
	let c = $state(0);

	const pa0 = Promise.withResolvers<void>();
	const pb0 = Promise.withResolvers<void>();
	const pa1 = Promise.withResolvers<void>();
	const pa2 = Promise.withResolvers<void>();
	const pb1 = Promise.withResolvers<void>();
	const pb2 = Promise.withResolvers<void>();
	const pc1 = Promise.withResolvers<void>();
	const pc2 = Promise.withResolvers<void>();

	async function load_a(value: number) {
		if (value === 0) {
			await pa0.promise;
			return 'a0';
		}
		const signal = getAbortSignal();
		if (value === 1) {
			await pa1.promise;
			if (signal.aborted) return 'a1-aborted';
		}
		if (value === 2) {
			await pa2.promise;
		}
		return `a${value}`;
	}

	async function load_b(value: number) {
		if (value === 0) {
			await pb0.promise;
			return 'b0';
		}
		const signal = getAbortSignal();
		if (value === 1) {
			await pb1.promise;
			if (signal.aborted) return 'b1-aborted';
		}
		if (value === 2) {
			await pb2.promise;
		}
		return `b${value}`;
	}

	function create_effect() {
		$effect(() => {
			console.log('created effect ran');
		});
	}
</script>

<button
	onclick={() => {
		b = 1;
		c = 1;
	}}>batch_b</button
>
<button onclick={() => (a = 1)}>batch_a</button>
<button onclick={() => pc1.resolve()}>pc1</button>
<button
	onclick={() => {
		a = 2;
		b = 2;
	}}>batch3</button
>
<button onclick={() => pc2.resolve()}>pc2</button>
<button
	onclick={() => {
		pa0.resolve();
		pb0.resolve();
		pa1.resolve();
		pa2.resolve();
		pb1.resolve();
		pb2.resolve();
	}}>resolve</button
>

<output>
	<svelte:boundary>
		{#snippet pending()}
			<span>loading a</span>
		{/snippet}
		<span>{await load_a(a)}</span>
	</svelte:boundary>

	<svelte:boundary>
		{#snippet pending()}
			<span>loading b</span>
		{/snippet}
		<span>{await load_b(b)}</span>
		{#if true}
			<span>
				{c === 0 ? 'same' : (await pc1.promise, create_effect(), await pc2.promise, 'same')}
			</span>
		{/if}
	</svelte:boundary>
</output>
