<script lang="ts">
	let resolve_gate: () => void;
	const gate = new Promise<void>((resolve) => (resolve_gate = resolve));

	let resolve_second: (value: string) => void;
	const second = new Promise<string>((resolve) => (resolve_second = resolve));

	let closed = $state<boolean>();
	let count = $state(0);
</script>

<button onclick={() => resolve_gate()}>gate</button>
<button onclick={() => (closed = false)}>close</button>
<button onclick={() => resolve_second('second')}>second</button>
<button onclick={() => count++}>bump</button>

{#await gate then}
	<details bind:open={() => !closed, (open) => (closed = !open)}>
		<summary>group</summary>
	</details>
	<output>{await second} / {closed} / {count}</output>
{/await}
