<script lang="ts">
	let foreign = $state(0);
	let margin = $state(4);

	const a = Promise.resolve({ px: 1 });
	const b = new Promise<number>((resolve) => setTimeout(() => resolve(2), 10));
	const a_px = Promise.resolve('3px');

	setTimeout(() => {
		foreign += 1;
	});
</script>

<button onclick={() => (margin += 1)}>inc</button>
<output>
	<div style:padding="{(await a).px}px {await b}px" style:margin="{await a_px} {margin}px">
		{foreign}
	</div>
</output>
