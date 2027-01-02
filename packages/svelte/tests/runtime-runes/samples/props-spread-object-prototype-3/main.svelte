<script>
	import Child from './Child.svelte';
	import Forward from './Forward.svelte';

	class Thing {
		toString() {
			return `thing ${this.name}`;
		}
	}

	const thing = new Thing();
</script>

<Child toString={() => 'wrong'} constructor={Object} {...thing} />
<Forward {...thing} />
