<script lang="ts">
	import { flushSync } from 'svelte';
	import { fade } from 'svelte/transition';

	let show = $state(true);
	let show_nested = $state(true);
	const nested_errors: string[] = [];
	(globalThis as any).nested_errors = nested_errors;
	let show_unguarded = $state(true);
	let show_restored = $state(true);
	let show_failing_first = $state(true);
	let show_cleanup = $state(true);
	let show_again = $state(true);
	let show_again_extra = $state(false);
	let show_parent = $state(true);
	let show_child = $state(true);
	let parent_armed = false;

	/** brings the branch back, then hides its parent before the failed outro has let it go */
	function hide_parent() {
		if (!parent_armed) return;
		parent_armed = false;
		show_child = true;
		flushSync();
		show_parent = false;
		flushSync();
	}

	/** brings the branch back and hides it again before the failed outro has let it go */
	function hide_again() {
		show_again = true;
		show_again_extra = true;
		flushSync();
		show_again = false;
		flushSync();
	}
	let rows = $state([1, 2, 3]);
	let items = $state([1, 2, 3]);

	function out_fails(node: Element): never {
		throw new Error('out failed');
	}

	function out_restores_and_fails(node: Element): never {
		show_restored = true;
		throw new Error('out failed');
	}

	/** `out:` functions that ran after their element was removed */
	const removed_outros: string[] = [];
	(globalThis as any).removed_outros = removed_outros;

	function out_records(node: Element) {
		if (!node.isConnected) removed_outros.push(node.textContent ?? '');
		return fade(node, { duration: 100 });
	}

	function instant(node: Element) {
		return { duration: 0 };
	}

	let cleanup_armed = false;

	function cleanup_fails() {
		return () => {
			// only when hidden, not when the test ends
			if (cleanup_armed) throw new Error('cleanup failed');
		};
	}

	function out_fails_for_3(node: Element, item: number) {
		if (item === 3) throw new Error('out failed for 3');
		return fade(node, { duration: 100 });
	}

	function animate_fails(node: Element, rects: { from: DOMRect; to: DOMRect }): never {
		throw new Error('animate failed');
	}
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => (show_nested = false)}>hide nested</button>
<button onclick={() => (show_unguarded = false)}>hide unguarded</button>
<button onclick={() => (show_restored = false)}>hide restored</button>
<button onclick={() => (show_failing_first = false)}>hide failing first</button>
<button
	onclick={() => {
		cleanup_armed = true;
		show_cleanup = false;
	}}>hide cleanup</button
>
<button onclick={() => rows.reverse()}>reverse</button>
<button onclick={() => (items = [2, 3])}>remove 1</button>
<button onclick={() => (items = [1, 2])}>bring back 1, remove 3</button>

<button onclick={() => (show_again = false)}>hide again</button>
<button
	onclick={() => {
		parent_armed = true;
		show_child = false;
	}}>hide child</button
>

<output>
	<svelte:boundary>
		{#if show}<p out:out_fails>shown</p>{/if}

		{#snippet failed(error)}
			<p>{(error as Error).message}</p>
		{/snippet}
	</svelte:boundary>
</output>

<output>
	{#if show_nested}
		<div>
			<svelte:boundary onerror={(error) => nested_errors.push((error as Error).message)}>
				<p out:fade|global={{ duration: 100 }}>sibling</p>
				<p out:out_fails|global>shown</p>

				{#snippet failed(error)}
					<p>{(error as Error).message}</p>
				{/snippet}
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>
	{#if show_restored}
		<div>
			<svelte:boundary>
				<p out:fade|global={{ duration: 100 }}>sibling</p>
				<p out:out_restores_and_fails|global>shown</p>

				{#snippet failed(error)}
					<p>{(error as Error).message}</p>
				{/snippet}
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>
	{#if show_failing_first}
		<div>
			<svelte:boundary>
				<p out:out_fails|global>shown</p>
				<p out:out_records|global>sibling</p>

				{#snippet failed(error)}
					<p>{(error as Error).message}</p>
				{/snippet}
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>
	{#if show_cleanup}
		{#if show_cleanup}<p out:instant|global>shown</p>{/if}
		<p {@attach cleanup_fails}>sibling</p>
	{/if}
</output>

<output>
	{#if show_unguarded}<p out:out_fails>shown</p>{/if}
</output>

<output>
	<svelte:boundary>
		{#each rows as row (row)}<div animate:animate_fails>{row}</div>{/each}

		{#snippet failed(error)}
			<p>{(error as Error).message}</p>
		{/snippet}
	</svelte:boundary>
</output>

<output>
	<svelte:boundary>
		{#each items as item (item)}<p in:fade={{ duration: 100 }} out:out_fails_for_3={item}>{item}</p>{/each}

		{#snippet failed(error)}
			<p>{(error as Error).message}</p>
		{/snippet}
	</svelte:boundary>
</output>

<output>
	{#if show_again}
		<div>
			<svelte:boundary onerror={hide_again}>
				<p out:out_fails|global>shown</p>
			</svelte:boundary>
			{#if show_again_extra}<p out:fade|global={{ duration: 100 }}>extra</p>{/if}
		</div>
	{/if}
</output>

<output>
	{#if show_parent}
		<div>
			{#if show_child}
				<section>
					<svelte:boundary onerror={hide_parent}>
						<p out:out_fails|global>shown</p>
					</svelte:boundary>
					<p>child</p>
				</section>
			{/if}
			<p out:fade|global={{ duration: 100 }}>parent</p>
		</div>
	{/if}
</output>
