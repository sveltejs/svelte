<script lang="ts">
	let { a, b, c, d, e } = $props();
</script>

{#key a, b.c}
	<p>multiple</p>
{/key}

{#key (a, b.c)}
	<p>sequence</p>
{/key}

{#key (a, b), (c, d), e}
	<p>mixed</p>
{/key}

{#key /* before */ /* paren */ (a, b), /* between */ c}
	<p>comments</p>
{/key}

{#key [a, b], { c, d }}
	<p>references</p>
{/key}

{#key a as number, b satisfies number}
	<p>typescript</p>
{/key}
