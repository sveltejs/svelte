<script lang="ts">
	import { fade } from 'svelte/transition';

	let visible = $state(true);
	let width = $state(0);
	let writes = $state(0);
	let failed = $state(false);

	function update(value: number) {
		width = value;
		writes++;
	}
</script>

{#if visible}
	<img
		alt=""
		src="data:image/png,broken"
		onerror={() => (failed = true)}
		out:fade={{ duration: 60000 }}
		bind:naturalWidth={null, update}
	/>
{/if}
<button onclick={() => (visible = !visible)}>toggle</button>
<output>{failed} {width} {writes}</output>
