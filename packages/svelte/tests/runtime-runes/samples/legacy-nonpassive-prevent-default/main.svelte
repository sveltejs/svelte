<script>
	import { nonpassive, preventDefault } from 'svelte/legacy';

	let prevented = $state(false);
	let phase = $state('none');

	function handler(event) {
		event.preventDefault();
		prevented = event.defaultPrevented;
		phase = event.eventPhase === event.CAPTURING_PHASE ? 'capture' : 'bubble';
	}
</script>

<div use:nonpassive={['touchstart', () => preventDefault(handler)]}>
	<button>dispatch</button>
</div>
<p>{prevented} {phase}</p>
