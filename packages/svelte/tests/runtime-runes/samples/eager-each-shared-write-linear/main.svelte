<script lang="ts">
	let n = $state(0);
	let latest: number[] = $state.raw([]);
</script>

<button onclick={() => (n = 200)}>200</button>
<button onclick={() => (n = 400)}>400</button>
<button
	onclick={() => {
		n = 0;
		latest = [];
	}}>clear</button
>

{#each Array(n) as _, i}
	<div
		{@attach () => {
			latest = [i];
		}}
	></div>
{/each}

{#each latest as value}<p>{value}</p>{/each}
