<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';

	const array: number[] = $state([1]);
	const object: Record<string, number> = $state({ a: 1 });
	const set = new SvelteSet([1, 2]);

	$inspect(array.length, array[1]).with((type, ...values) => console.log('array', ...values));
	$inspect(Object.keys(object).length, object.b).with((type, ...values) => console.log('object', ...values));
	$inspect(set.size, set.has(2)).with((type, ...values) => console.log('set', ...values));
</script>

<button onclick={() => (array[1] = 2)}>append</button>
<button onclick={() => (array.length = 0)}>empty</button>
<button onclick={() => (object.b = 2)}>add key</button>
<button onclick={() => delete object.b}>delete key</button>
<button onclick={() => set.delete(2)}>delete from set</button>
<button onclick={() => set.clear()}>clear set</button>
