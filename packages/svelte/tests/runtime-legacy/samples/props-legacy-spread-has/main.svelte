<script>
	import LegacyChild from './LegacyChild.svelte';
	import RunesChild from './RunesChild.svelte';
import ShadowedChild from './ShadowedChild.svelte';

	let spread = { a: 1 };
	let obj = { x: 1 };
</script>

<LegacyChild {...$$props} />
<RunesChild {...$$props} />
<ShadowedChild {...spread} {obj} />

<button on:click={() => ($$props.foo = 'updated')}>update props</button>
<button on:click={() => (spread = { a: 2 })}>update spread</button>
