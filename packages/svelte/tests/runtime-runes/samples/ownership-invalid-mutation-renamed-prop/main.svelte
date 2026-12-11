<script>
	import Child from './Child.svelte';

	let user = $state({ name: 'a' });
	let settings = $state({ theme: 'light' });
</script>

<Child {user} {settings} />
<p>{user.name}</p>
