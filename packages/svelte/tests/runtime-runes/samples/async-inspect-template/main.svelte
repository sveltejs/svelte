<script lang="ts">
	const value = await Promise.resolve(42);
</script>

{$inspect(value).with((type, v) => console.log(type, v))}

<output>{value}</output>
