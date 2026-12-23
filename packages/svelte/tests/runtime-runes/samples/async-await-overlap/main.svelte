<script lang="ts">
	let query = $state(Promise.resolve(0));
	let left = $state(Promise.resolve(0));
	let right = $state(Promise.resolve(0));

	const first = Promise.withResolvers<number>();
	const a = Promise.withResolvers<number>();
	const b = Promise.withResolvers<number>();
</script>

<button onclick={() => { query = first.promise; left = a.promise; }}>first</button>
<button onclick={() => { query = Promise.resolve(2); right = b.promise; }}>second</button>
<button onclick={() => a.resolve(1)}>finish first</button>
<button onclick={() => first.resolve(1)}>resolve first query</button>
<button onclick={() => b.resolve(2)}>finish second</button>
<output>{#await query}pending{:then value}{value}{/await} / {await left} / {await right}</output>
