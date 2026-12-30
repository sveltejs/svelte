<script lang="ts">
	let count = $state(0);

	function fail() {
		throw new Error('oops');
	}
</script>

{#snippet failed(error, reset)}
	<button onclick={reset}>reset</button>
	failed {count}
{/snippet}

<button onclick={() => count++}>increment</button>

<output>
	<svelte:boundary failed={count >= 0 ? failed : undefined}>
		{count === 0 ? fail() : 'content'}
	</svelte:boundary>
</output>
