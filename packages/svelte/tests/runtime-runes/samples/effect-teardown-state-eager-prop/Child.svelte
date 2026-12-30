<script lang="ts">
	let { value = $bindable(), trigger }: { value: number; trigger: number } = $props();
	let snapshots = $state<string[]>([]);

	$effect(() => {
		trigger;

		return () => {
			const before = value;
			const latest = $state.eager(value);
			const after = value;
			snapshots.push(`${before}/${latest}/${after}`);
		};
	});
</script>

<button onclick={() => (value = 10)}>override child</button>
<output>
	{#each snapshots as snapshot}
		<p>{snapshot}</p>
	{/each}
</output>
