<script lang="ts">
	let n = $state(1);
	let selected = $state();

	let async_calls = 0;
	let sync_calls = 0;
	let getter_calls = 0;

	async function load(value: number) {
		async_calls += 1;
		return value;
	}

	function double(value: number) {
		sync_calls += 1;
		return value * 2;
	}

	const item = {
		get triple() {
			getter_calls += 1;
			return n * 3;
		}
	};

	function log() {
		console.log(async_calls, sync_calls, getter_calls);
	}
</script>

<button onclick={() => (n += 2)}>increment</button>
<button onclick={log}>log calls</button>
<button onclick={() => console.log(selected)}>log selected</button>

<select bind:value={selected}>
	<option>{await load(n)}</option>
	<option>{double(n)}</option>
	<option>{item.triple}</option>
	<option>{Math.random()}</option>
	<option>{3 + 4}</option>
</select>
