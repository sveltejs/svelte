<script lang="ts">
	import { untrack } from 'svelte';

	let array = $state([1]);
	let iterable = $state<Iterable<number> & { length?: number }>({
		*[Symbol.iterator]() {
			yield 3;
		}
	});
	let switched = $state(false);

	function update() {
		switched = true;
		array.push(2);
		iterable.length = 1;
	}
</script>

<button onclick={update}>update</button>
<output>{#each untrack(() => switched ? [0] : array) as item}{item}{/each}</output>
<output>{#each untrack(() => switched ? [0] : iterable) as item}{item}{/each}</output>
