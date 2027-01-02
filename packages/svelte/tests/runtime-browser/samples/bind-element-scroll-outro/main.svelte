<script lang="ts">
	import { fade } from 'svelte/transition';

	let page = $state(0);
	let y = $state(80);

	function next() {
		page++;
		y = 0;
	}
</script>

{#key page}
	<div out:fade={{ duration: 200 }} style="height: 100px; overflow: auto" bind:scrollTop={y}>
		<section style="height: 500px"></section>
	</div>
{/key}

<button onclick={next}>next</button>
<output>{y}</output>
