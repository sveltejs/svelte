<script lang="ts">
	import Row from './Row.svelte';

	let n = $state(0);
</script>

<button onclick={() => (n = 200)}>200</button>
<button onclick={() => (n = 400)}>400</button>
<button onclick={() => (n = 0)}>clear</button>

{#each Array(n)}<Row />{/each}
