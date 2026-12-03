<script lang="ts">
	let selected = $state(0);
	// A deterministic version of the overlapping timers in the stress test.
	let time = 0;
	let seed = 1;
	const queued: { time: number; resolve: () => void }[] = [];

	function later(value: string): Promise<string> {
		if (selected === 0) return Promise.resolve(value);
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		const delay = 20 + Math.floor((seed / 2 ** 32) * 80);
		return new Promise((resolve) => queued.push({ time: time + delay, resolve: () => resolve(value) }));
	}

	function advance() {
		time++;
		for (const entry of queued.filter((entry) => entry.time <= time)) {
			queued.splice(queued.indexOf(entry), 1);
			entry.resolve();
		}
	}

	function itemsOf(group: number): number[] {
		return Array.from({ length: 3 + (group % 6) }, (_, index) => group + index);
	}
</script>

<button onclick={() => selected++}>next</button>
<button onclick={advance}>advance</button>
<output>
	<p>{selected}</p>
	{#each itemsOf(selected) as item (item)}
		{@const first = await later(`${item}/${selected}`)}
		{@const second = await later(`${item}/${selected}`)}
		<pre>{first} {second}</pre>
	{/each}
</output>
