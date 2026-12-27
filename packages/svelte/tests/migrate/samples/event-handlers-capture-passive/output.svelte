<script>
	import { passive, nonpassive, createBubbler, trusted } from 'svelte/legacy';

	const bubble = createBubbler();
</script>

<button use:passive={['click', () => () => '', true]}>click me</button>
<button use:nonpassive={['click', () => () => '', true]}>click me</button>
<button use:passive={['click', () => bubble('click'), true]}>click me</button>
<button use:nonpassive={['click', () => foo, true]}>click me</button>
<button use:passive={['click', () => trusted(foo), true]}>click me</button>
<button
	use:passive={['click', () => () => '', true]}
	onclickcapture={() => ''}
>click me</button>
