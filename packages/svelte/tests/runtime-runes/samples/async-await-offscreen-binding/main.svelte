<script lang="ts">
	let resolve_gate: () => void;
	let resolve_second: (value: string) => void;

	const gate = new Promise<void>((r) => (resolve_gate = r));
	const second = new Promise<string>((r) => (resolve_second = r));

	let closed = $state<boolean | undefined>();
	let count = $state(0);

	export { resolve_gate, resolve_second };
</script>

<button id="toggle" onclick={() => (closed = false)}>write closed</button>
<button id="inc" onclick={() => count++}>inc</button>

<output>
	{#await gate then}
		<details bind:open={() => !closed, (open) => (closed = !open)}>
			<summary>group</summary>
		</details>
		<p>{await second} / {String(closed)} / {count}</p>
	{/await}
</output>
