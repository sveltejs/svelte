<script>
	let { message, condition } = $props();
</script>

{#snippet failed()}
	<p></p>
	<svelte:boundary {failed}></svelte:boundary>
{/snippet}

{#snippet pending()}
	<i></i>
{/snippet}

{#snippet one()}
	<s></s>
{/snippet}

{#snippet two()}
	<q></q>
{/snippet}

<h2></h2>

<div>
	<h1></h1>
	<svelte:boundary {failed} {pending}>
		<b></b>
	</svelte:boundary>
	<em></em>
</div>

<section>
	<svelte:boundary failed={condition ? one : two}></svelte:boundary>
</section>

<article>
	<svelte:boundary failed={message}></svelte:boundary>
	<u></u>
</article>

<style>
	div p { color: green; }
	div > p { color: green; }
	div > i { color: green; }
	div:has(p) { color: green; }
	h1 + p { color: green; }
	h1 + i { color: green; }
	p + p { color: green; }
	p + em { color: green; }
	section s { color: green; }
	section q { color: green; }
	:global(.x) + u { color: green; }

	/* no match */
	h2 + p { color: red; }
	h2 ~ i { color: red; }
	i + p { color: red; }
	b + p { color: red; }
	article p { color: red; }
</style>
