<script lang="ts">
	const count = Symbol();
	let calls = 0;
	let coercions = 0;

	function key() {
		calls++;
		return {
			[Symbol.toPrimitive]() {
				coercions++;
				return 'double';
			}
		} as unknown as 'double';
	}

	class Counter {
		[count] = $state(1);
		[key()] = $derived(this[count] * 2);
		['count'];

		constructor() {
			this.count = $state(10);
		}
	}

	const a = new Counter();
	const b = new Counter();
</script>

<button onclick={() => a[count]++}>increment</button>
<output>{calls} {coercions} {a[count]} {a.double} {b.double} {a.count}</output>
