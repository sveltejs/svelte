<script>
	import Outer from './Outer.svelte';
	import Repeat from './Repeat.svelte';
</script>

<Repeat>
	{let picked = $state([])}
	<p>
		<input type="checkbox" value="a" bind:group={picked} />
		<input type="checkbox" value="b" bind:group={picked} />
		{picked.join(',')}
	</p>
</Repeat>

<Outer>
	<Repeat slot="named">
		{let picked = $state([])}
		<p>
			<input type="checkbox" value="a" bind:group={picked} />
			<input type="checkbox" value="b" bind:group={picked} />
			{picked.join(',')}
		</p>
	</Repeat>
</Outer>
