<script lang="ts">
	let count = $state(0);
	let lost = $state('lost');

	async function read(value: number) {
		await Promise.resolve();
		return `${value} ${$state.eager(lost)}`;
	}
</script>

<button onclick={() => count++}>increment</button>
<button onclick={() => lost += "!"}>lost</button>

<output>{await read(count)}</output>
