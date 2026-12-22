<script lang="ts">
	let arr = $state([3, 1, 2]);
	let other = $state<number[]>([]);
	let count = $state(0);

	$inspect(arr);
	$inspect(count);

	function sort_nested() {
		arr.sort((a, b) => {
			other.push(a - b);
			return a - b;
		});
	}

	function sort_throw() {
		try {
			arr.sort(() => {
				throw new Error('boom');
			});
		} catch {
			// ignore
		}
	}
</script>

<button onclick={sort_nested}>sort nested</button>
<button onclick={sort_throw}>sort throw</button>
<button onclick={() => count++}>inc</button>
