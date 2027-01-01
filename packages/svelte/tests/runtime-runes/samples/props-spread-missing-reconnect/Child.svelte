<script lang="ts">
	let { value = 'default' }: { value?: string } = $props();
	let visible = $state(true);
</script>

<button class="toggle" onclick={() => (visible = !visible)}>toggle</button>
{#if visible}
	<button class="value" onclick={() => (value = 'local')}>{value}</button>
{/if}
