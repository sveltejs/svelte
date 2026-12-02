<script lang="ts">
	import { fade } from 'svelte/transition';

	let a = $state(0);
	let b = $state({ c: 0 });
</script>

<button onclick={() => a = 1 - a}>first</button>
<button onclick={() => b = { c: b.c }}>same second</button>

{#key a, b.c}
	<output transition:fade={{ duration: 100 }}>keyed</output>
{/key}
