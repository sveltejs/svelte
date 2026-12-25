<script lang="ts">
	let show = $state(false);

	// a timed intro whose transition function records whether the child's
	// zero-duration `tick` has already run, at the moment it is called
	function parent(node: HTMLElement) {
		const child = node.firstElementChild as HTMLElement;
		node.dataset.measured = child.dataset.t ?? 'unset';
		return {
			duration: 100,
			css: (t: number) => `opacity: ${t}`
		};
	}

	function child(node: HTMLElement) {
		return {
			duration: 0,
			tick: (t: number) => {
				node.dataset.t = String(t);
			}
		};
	}
</script>

<button onclick={() => (show = !show)}>toggle</button>

{#if show}
	<div in:parent>
		<div in:child>leaf</div>
	</div>
{/if}
