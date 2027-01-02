<script lang="ts">
	import Child from './Child.svelte';

	let status = $state(200);
	let version = $state(0);
	let broken = $state(false);
	let recovered = $state(false);
	let deferred = Promise.withResolvers<number>();

	function boom() {
		throw new Error('boom');
	}
</script>

<button
	onclick={() => {
		deferred = Promise.withResolvers<number>();
		status = status === 200 ? 403 : 200;
		version++;
	}}>go</button
>
<button onclick={() => (broken = true)}>fail</button>
<button onclick={() => deferred.resolve(version)}>resolve</button>
<p>version: {await (version === 0 ? 0 : deferred.promise)}</p>

<svelte:boundary>
	{#if broken}
		{boom()}
	{:else if recovered}
		<Child {status} />
	{/if}

	{#snippet failed(_, reset)}
		<Child {status} />
		<button
			onclick={() => {
				broken = false;
				recovered = true;
				console.log(status);
				reset();
				console.log(status);
			}}>reset</button
		>
	{/snippet}
</svelte:boundary>
