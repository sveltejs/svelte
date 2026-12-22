<script lang="ts">
	let href: string | null | undefined = $state('#icon');
</script>

<button onclick={() => (href = null)}>null</button>
<button onclick={() => (href = undefined)}>undefined</button>
<button onclick={() => (href = '#other')}>set</button>

<svg>
	<use href="#sibling" xlink:href={href} xlink:title={href} />
</svg>
