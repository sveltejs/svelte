<script lang="ts">
	let width = $state<number>();

	function fail() {
		throw new Error('draw failed');
	}
</script>

<div bind:clientWidth={null, fail}></div>
<div style="width: 100px" bind:clientWidth={width}></div>
<output>{width}</output>
