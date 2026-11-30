<script>
	let resolve_gate;
	const gate = new Promise((resolve) => (resolve_gate = resolve));

	let resolve_second;
	const second = new Promise((resolve) => (resolve_second = resolve));

	let closed = $state();
</script>

<button onclick={() => resolve_gate()}>gate</button>
<button onclick={() => resolve_second('second')}>second</button>

{#await gate then}
	<details bind:open={() => !closed, (open) => (closed = !open)}><summary>group</summary></details>
	<output>{await second} / {closed}</output>
{/await}
