<script>
	import { nonpassive, passive } from 'svelte/legacy';

	let phase = $state('none');
	let count = $state(0);

	function record(event) {
		phase = event.eventPhase === event.CAPTURING_PHASE ? 'capture' : 'bubble';
		count += 1;
	}
</script>

<div use:passive={['click', () => record, true]}>
	<button>click me</button>
</div>
<div use:nonpassive={['click', () => record, true]}>
	<button>click me</button>
</div>
<div use:passive={['click', () => record]}>
	<button>click me</button>
</div>
<p>{phase} {count}</p>
