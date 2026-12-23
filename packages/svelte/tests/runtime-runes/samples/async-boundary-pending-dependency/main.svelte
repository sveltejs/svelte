<script lang="ts">
	let count = $state(0);
</script>

{#snippet pending()}loading{/snippet}

<button onclick={() => count++}>increment</button>

<output>
	<svelte:boundary pending={count >= 0 ? pending : undefined}>
		{await 'content'}
	</svelte:boundary>
</output>
