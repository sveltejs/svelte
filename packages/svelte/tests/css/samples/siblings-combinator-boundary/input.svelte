<script>
	let { Child } = $props();
</script>

{#snippet message()}
	<strong>Failed</strong>
{/snippet}

<div class="card">
	<h2>Comments</h2>
	<svelte:boundary failed={message}>
		<p>Text</p>
		{#snippet pending()}
			<i>Loading</i>
		{/snippet}
	</svelte:boundary>
	<footer>End</footer>
</div>

<h3>Details</h3>
<svelte:boundary onerror={() => {}}>
	<span>Text</span>
</svelte:boundary>
<aside>More</aside>

<section>
	<h4>Profile</h4>
	<svelte:boundary>
		{#snippet content()}<em>Content</em>{/snippet}
		<Child {content} />
		<span>Text</span>
		{#snippet failed()}<b>Error</b>{/snippet}
	</svelte:boundary>
	<nav>Links</nav>
</section>

<style>
	h2 + p { color: green; }
	p ~ footer { color: green; }
	h2:has(+ p) { color: green; }
	h2 ~ i { color: green; }
	i + footer { color: green; }
	.card strong { color: green; }
	.card > strong { color: green; }
	.card:has(> strong) { color: green; }
	h2 + strong { color: green; }
	strong + footer { color: green; }

	h3 + aside { color: green; }
	h3 + strong { color: red; }

	section:has(> em) { color: green; }
	h4 + nav { color: green; }
</style>
