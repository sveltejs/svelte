<script lang="ts">
	let {
		ref = $bindable(),
		count = $bindable(),
		label = $bindable('default'),
		options = $bindable<string[]>([]),
		...rest
	}: {
		ref?: HTMLDivElement;
		count?: number;
		label?: string;
		options?: string[];
		[key: string]: unknown;
	} = $props();
</script>

<div bind:this={ref} {...rest}>
	<span class="ref">{ref ? ref.tagName : 'none'}</span>
	<span class="count">{count ?? 'none'}</span>
	<span class="label">{label}</span>
	<span class="options">{options.join(',') || 'empty'}</span>
</div>

<button onclick={() => (count = (count ?? 0) + 1)}>inc</button>
<button onclick={() => (label = 'custom')}>relabel</button>
<button onclick={() => (options = [...options, `opt${options.length + 1}`])}>add</button>
