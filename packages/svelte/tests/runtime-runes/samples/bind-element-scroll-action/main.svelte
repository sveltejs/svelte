<script lang="ts">
	let y = $state(0);
	let min = $state<number>();

	function observe(node: HTMLElement) {
		node.addEventListener('scroll', () => console.log(y));
	}
</script>

<div use:observe bind:scrollTop={() => y, (v) => (y = Math.min(v, 100))}></div>
<output>{y}</output>

<section bind:scrollTop={() => min, (v) => (min = Math.max(v, 50))}></section>
