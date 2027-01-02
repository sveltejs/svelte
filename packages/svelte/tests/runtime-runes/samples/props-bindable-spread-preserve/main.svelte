<script lang="ts">
	import Child from './Child.svelte';

	let hovered = $state(false);
	let explicit_count = $state<number | undefined>(undefined);
	let include_count = $state(false);
	let explicit_label = $state<string | undefined>(undefined);
	let include_label = $state(false);

	const spread_props = $derived({
		'data-hovered': hovered,
		...(include_count ? { count: explicit_count } : {}),
		...(include_label ? { label: explicit_label } : {})
	});
</script>

<output>
	<Child {...spread_props} />
</output>

<button onclick={() => (hovered = !hovered)}>hover</button>
<button
	onclick={() => {
		include_count = true;
		explicit_count = 10;
	}}>set-count</button
>
<button
	onclick={() => {
		explicit_count = undefined;
	}}>undef-count</button
>
<button
	onclick={() => {
		include_count = false;
	}}>omit-count</button
>
<button
	onclick={() => {
		include_label = true;
		explicit_label = 'from-parent';
	}}>set-label</button
>
<button
	onclick={() => {
		include_label = false;
	}}>omit-label</button
>
