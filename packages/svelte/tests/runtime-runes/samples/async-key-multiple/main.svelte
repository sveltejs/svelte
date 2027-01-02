<script lang="ts">
	let first = $state(0);
	let last = $state({ value: 0 });
	let deferred = $state(Promise.withResolvers<number>());
</script>

<button onclick={() => first++}>first</button>
<button onclick={() => last.value++}>last</button>
<button onclick={() => last = { ...last }}>same last</button>
<button onclick={() => deferred = Promise.withResolvers<number>()}>reset</button>
<button onclick={() => deferred.resolve(1)}>one</button>
<button onclick={() => deferred.resolve(2)}>two</button>

<svelte:boundary>
	{#key first, await deferred.promise, last.value}
		<output>keyed</output>
	{/key}

	{#snippet pending()}
		<p>pending</p>
	{/snippet}
</svelte:boundary>
