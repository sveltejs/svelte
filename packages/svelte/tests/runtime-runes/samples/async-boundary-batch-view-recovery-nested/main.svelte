<script lang="ts">
	import { flushSync } from 'svelte';

	let ready = $state(false);
	let show = $state(false);
	const cached = $derived(ready);
	const pending = Promise.withResolvers<string>();

	function run() {
		flushSync(() => (ready = true));
		show = true;
	}

	function child_error() {
		const child = $derived.by(() => {
			throw 'child';
		});

		console.log('parent ' + ready);
		return child;
	}

	function parent_error() {
		const child = $derived.by(() => {
			console.log('child ' + ready);
			if (!ready) throw 'caught';
		});

		try {
			return child;
		} catch {
			throw 'parent';
		}
	}

	function recover_parent() {
		const child = $derived.by(() => {
			console.log('nested');
			return 'ok';
		});

		const value = ready;
		const result = child;
		if (!value) throw 'retry parent';
		return result;
	}

	function recover_child() {
		const child = $derived.by(() => {
			if (!ready) throw 'retry child';
			return 'ok';
		});

		return child;
	}

	function recover_cached() {
		// Its own version is unchanged, but its dependency is hidden in this view.
		if (!cached) throw 'retry cached';
		return 'ok';
	}
</script>

<button onclick={run}>Run</button>
<span>{cached}</span>
<p>{await (ready ? pending.promise : 'idle')}</p>

{#each [child_error, parent_error, recover_parent, recover_child, recover_cached] as render}
	<svelte:boundary onerror={(e) => console.log(e)}>
		{#if show}
			<output>{render()}</output>
		{/if}

		{#snippet failed(e)}
			<output>{e}</output>
		{/snippet}
	</svelte:boundary>
{/each}
