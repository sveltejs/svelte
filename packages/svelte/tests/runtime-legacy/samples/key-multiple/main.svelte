<script lang="ts">
	let a = 0;
	let b = { c: 0 };
	let object = { n: 0 };
</script>

<button onclick={() => a++}>first</button>
<button onclick={() => b.c++}>second</button>
<button onclick={() => b = { c: b.c }}>same member</button>
<button onclick={() => object.n++}>mutation</button>

{#key a, b.c}
	<output>{a}, {b.c}</output>
{/key}

{#key object, NaN}
	<output>{object.n}</output>
{/key}
