<script lang="ts">
	const tags = ['circle', 'rect', null, 'g'];
	let index = $state(0);
	const xmlns = 'http://www.w3.org/2000/svg';
</script>

<button onclick={() => index++}>change</button>

<svelte:element this={'svg'} id="missing-namespace">
	<svelte:element this={tags[index]} />
</svelte:element>

<!-- Known HTML names (including names shared with SVG), unknown names and custom elements -->
{#each ['div', 'a', 'title', 'style', 'script', 'unknown', 'namespace-probe'] as tag}
	<svelte:element this={tag} />
{/each}

<!-- A valid HTML name that cannot be created in the SVG namespace -->
<svelte:element this={'xmlns'} />

<!-- Inherited, explicit and dynamic SVG namespaces -->
<svg><svelte:element this={'path'} /></svg>
<svelte:element this={'svg'} xmlns="http://www.w3.org/2000/svg">
	<svelte:element this={'circle'} />
</svelte:element>
<svg><svelte:element this={'circle'} xmlns={xmlns} /></svg>

<!-- An explicit non-HTML namespace is not a missing namespace -->
<svelte:element this={'circle'} xmlns={'urn:example'} />
<svelte:element this={null} />
