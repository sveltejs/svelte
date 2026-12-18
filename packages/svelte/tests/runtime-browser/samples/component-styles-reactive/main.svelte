<script lang="ts">
	import Thing from './Thing.svelte';
	import Shape from './Shape.svelte';

	let disabled = $state<boolean | undefined>(true);
</script>

<button onclick={() => (disabled = undefined)}>enable</button>
<output>
	<Thing {...{ disabled, class: disabled ? 'big' : 'small' }} --color="red" />
	<Thing class="small" />
	<svg><Shape /></svg>
</output>

<style>
	Thing.big[disabled="true"] { color: var(--color); }
	Shape { fill: green; }
</style>
