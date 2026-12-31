<script lang="ts">
	let count = $state(0);
	let result = $derived.deep.by(() => {
		const doubled = count * 2;
		return { nested: { count }, items: [{ value: doubled }] };
	});

	const obj = {
		get(this: unknown) {
			return { unbound: this === undefined };
		}
	};
	let unbound = $derived.deep.by(obj.get);

	let getter_creations = 0;
	function createGetter() {
		getter_creations += 1;
		return () => ({ nested: { count, getter_creations } });
	}
	let created = $derived.deep.by(createGetter());

	let self = $derived.deep.by(function make() {
		return { n: count, make };
	});
	const initial_make = self.make;

	let rows = $state.raw([{ draft: { text: 'initial' } }]);
	let { draft: b } = $derived.deep.by(() => rows[0]);
</script>

<button onclick={() => {
	result.nested.count += 1;
	result.items[0].value += 1;
	created.nested.count += 1;
}}>mutate</button>
<button onclick={() => result = { nested: { count: 10 }, items: [{ value: 20 }] }}>override</button>
<button onclick={() => count += 5}>recompute</button>
<button onclick={() => b.text = 'edited'}>edit draft</button>
<button onclick={() => rows = [...rows, { draft: { text: 'appended' } }]}>append row</button>

<output>{result.nested.count}:{result.items[0].value}:{unbound.unbound}:{created.nested.getter_creations}:{created.nested.count}:{b.text}</output>
<output>{self.n}:{self.make === initial_make}</output>
