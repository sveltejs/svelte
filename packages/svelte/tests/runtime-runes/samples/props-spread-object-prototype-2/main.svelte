<script>
	import Bound from './Bound.svelte';
	import Child from './Child.svelte';
	import Forward from './Forward.svelte';

	let ctor = $state(Object);
	let calls = 0;
	let forwarded_calls = 0;

	const rest = { foo: 1 };
	const override = { constructor: Object };
	const with_getter = {
		get toString() {
			calls += 1;
			return `call-${calls}`;
		}
	};
	const with_forwarded_getter = {
		get toString() {
			forwarded_calls += 1;
			return `call-${forwarded_calls}`;
		}
	};
</script>

<!-- own props count, even if their value is the same as the one on `Object.prototype` -->
<Bound {...rest} bind:constructor={ctor} />
<p>{ctor.name}</p>
<Child constructor="a" {...override} />

<!-- getters are only invoked once -->
<Child {...with_getter} constructor="b" />
<Forward {...with_forwarded_getter} />

<!-- forwarded rest props don't report inherited keys as their own -->
<Forward {...rest} />
