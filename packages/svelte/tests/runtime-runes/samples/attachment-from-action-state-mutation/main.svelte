<script lang="ts">
	import { fromAction } from 'svelte/attachments';

	let opts = $state({ count: 0 });

	function track(node: HTMLElement, value: { count: number }) {
		const kind = node.dataset.kind;
		node.textContent = `${kind}:${value.count}`;

		return {
			update(next: { count: number }) {
				node.textContent = `${kind}:${next.count}`;
			}
		};
	}
</script>

<button onclick={() => opts.count++}>increment</button>
<output use:track={opts} data-kind="action"></output>
<output {@attach fromAction(track, () => opts)} data-kind="attachment"></output>
