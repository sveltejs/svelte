<script lang="ts">
	let a = $state(0);
	let b = $state({ c: 0 });
</script>

<button onclick={() => a++}>change first key</button>
<button onclick={() => b = { c: b.c }}>replace object, same key</button>
<button onclick={() => b.c++}>change second key</button>

{#key a, b.c}
	<input value="initial" />
{/key}

{#key (a, b.c)}
	<input value="sequence" />
{/key}

{#key [a, b.c]}
	<input value="array" />
{/key}

{#key { a, c: b.c }}
	<input value="object" />
{/key}
