<script>
	import Child from './Child.svelte';
	let n = $state(0);
	let caught = $state('');
	let caughtNoFailed = $state('');
</script>

<button onclick={() => n++}>update</button>

<svelte:boundary onerror={(e) => (caught = e.message)}>
	<Child {n} />
	{#snippet failed(e)}
		<p>failed: {e.message}</p>
	{/snippet}
</svelte:boundary>

<svelte:boundary onerror={(e) => (caughtNoFailed = e.message)}>
	<Child {n} />
</svelte:boundary>

{#if caught}
	<p>caught: {caught}</p>
{/if}
{#if caughtNoFailed}
	<p>caught-no-failed: {caughtNoFailed}</p>
{/if}
