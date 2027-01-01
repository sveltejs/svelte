<script lang="ts">
	let { open, name }: { open: boolean; name: string } = $props();
</script>

{#if open}
	<button class="name" onclick={() => (name = 'Bob')}>{name}</button>
{/if}
