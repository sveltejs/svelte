<script lang="ts">
	let {
		ref = $bindable(null),
		value = $bindable('')
	}: {
		ref?: HTMLDivElement | null;
		value?: string;
	} = $props();
</script>

<div bind:this={ref} class="box">
	<span class="ref">{ref ? (ref.hasAttribute('data-external') ? 'EXTERNAL' : ref.tagName) : 'lost'}</span>
	<span class="value">{value || 'empty'}</span>
</div>

<button class="edit-value" onclick={() => (value = 'edited')}>edit value</button>
