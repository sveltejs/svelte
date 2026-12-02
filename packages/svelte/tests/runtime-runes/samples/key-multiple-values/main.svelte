<script lang="ts">
	const fn = () => {};
	let wrapper = $state({ reference: {}, nan: NaN, zero: 0, fn });
</script>

<button onclick={() => wrapper = { ...wrapper }}>same values</button>
<button onclick={() => wrapper.zero = -wrapper.zero}>signed zero</button>
<button onclick={() => wrapper.reference = {}}>reference</button>
<button onclick={() => wrapper.fn = () => {}}>function</button>

{#key wrapper.reference, wrapper.nan, wrapper.zero, wrapper.fn}
	<output>keyed</output>
{/key}

{#key wrapper.reference}
	<output>single</output>
{/key}
