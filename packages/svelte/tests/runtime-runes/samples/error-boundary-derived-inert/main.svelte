<script lang="ts">
	import Child from './Child.svelte';

	let counts = $state([0, 0, 0, 0]);
</script>

{#each counts as n, i}
	<button onclick={() => counts[i]++}>update</button>
	<output>
		<svelte:boundary onerror={(e) => console.log(e.message)}>
			<Child {n} assigned={i > 1} />
		</svelte:boundary>
	</output>
{/each}