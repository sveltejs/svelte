<script>
	import Child from './Child.svelte';

	let { active } = $props();
	let promise = $state(Promise.resolve(1));

	const links = [];
</script>

<!-- reads of outer state inside a declaration tag only capture the initial value, so these _should_ warn -->
{#each links as link (link.href)}
	{const current = active ? active === link.label : false}
	{current}
{/each}

<!-- items of unkeyed each blocks can change in place, so this _should_ warn -->
{#each links as link}
	{const current = link}
	{current}
{/each}

<!-- items of keyed each blocks NOT keyed by identity can also change in place, so this _should_ warn -->
{#each links as link (link.id)}
	{const current = link}
	{current}
{/each}

<!-- items keyed by identity are recreated instead, so this should _not_ warn -->
{#each links as link (link)}
	{const current = link}
	{current}
{/each}

<!-- indexes of keyed each blocks are updated in place, so this _should_ warn -->
{#each links as link, i (link.href)}
	{const index = i}
	{index}
{/each}

<!-- indexes of unkeyed each blocks (or blocks keyed by index) never change, so these should _not_ warn -->
{#each links as link, i}
	{const index = i}
	{index}
{/each}

{#each links as link, i (i)}
	{const index = i}
	{index}
{/each}

<!-- snippet parameters can change without the snippet re-rendering, so this _should_ warn -->
{#snippet item(link)}
	{const current = link}
	{current}
{/snippet}

{@render item(active)}

<!-- reads inside closures and `$derived` should _not_ warn -->
{#each links as link}
	{const a = $derived(active ? link : null)}
	{const b = () => {
		return active ? link : null;
	}}
	{a}{b()}
{/each}

{#snippet derived_item(link)}
	{const a = $derived(link)}
	{const b = () => link}
	{a}{b()}
{/snippet}

<!-- if/key blocks don't re-run their contents when the state changes, so these _should_ warn -->
{#if links.length > 0}
	{const current = active}
	{const copy = $state(active)}
	{current}{copy}
{:else}
	{const current = active}
	{current}
{/if}

{#key links}
	{const current = active}
	{current}
{/key}

<!-- reads of outer state inside await blocks _should_ warn... -->
{#await promise}
	{const current = active}
	{current}
{:then value}
	{const current = active}
	<!-- ...but `then` values and `catch` errors are static, so these should _not_ warn -->
	{const resolved = value}
	{const copy = $state(value)}
	{current}{resolved}{copy}
{:catch error}
	{const rejected = error}
	{rejected}
{/await}

<!-- snippet bodies and component slot content don't re-run when the state changes, so these _should_ warn -->
{#snippet outer()}
	{const current = active}
	{current}
{/snippet}

{@render outer()}

<Child>
	{const current = active}
	{current}
</Child>
