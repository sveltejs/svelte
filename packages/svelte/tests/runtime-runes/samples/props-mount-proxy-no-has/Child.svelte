<script lang="ts">
	let { label = 'fallback' }: { label?: string } = $props();
</script>

<button class="label" onclick={() => (label = 'local')}>{label}</button>
