<script lang="ts">
	let color = await Promise.resolve('red');
	let position = $derived(await Promise.resolve('relative'));
</script>

<div style:color></div>
<div style:color {...{}}></div>
<div style:position></div>
<div style:position {...{}}></div>
