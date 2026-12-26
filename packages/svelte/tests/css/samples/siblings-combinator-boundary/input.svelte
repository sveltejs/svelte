<div class="a"></div>

<svelte:boundary>
	<div class="b"></div>
	<div class="c"></div>

	{#snippet pending()}
		<div class="d"></div>
	{/snippet}

	{#snippet failed()}
		<div class="e"></div>
	{/snippet}
</svelte:boundary>

<div class="f"></div>

<style>
	.a + .b { color: green; }
	.a + .d { color: green; }
	.a + .e { color: green; }
	.a ~ .c { color: green; }
	.c + .f { color: green; }
	.d + .f { color: green; }
	.e + .f { color: green; }
	.b ~ .f { color: green; }
	.a + .f { color: green; } /* a boundary can be empty after an error */
	.a:has(+ .b) { color: green; }
	.a:has(~ .e) { color: green; }

	/* no match */
	.a + .c { color: red; }
	.b + .f { color: red; }
	.c ~ .d { color: red; }
	.c ~ .e { color: red; }
	.d ~ .e { color: red; }
</style>
