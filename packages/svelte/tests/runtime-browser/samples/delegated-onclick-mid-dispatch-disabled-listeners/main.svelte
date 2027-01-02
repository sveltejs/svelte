<script lang="ts">
	import { flushSync } from 'svelte';
	import { on } from 'svelte/events';

	let capture_disabled = $state(false);
	let capture_count = $state(0);
	let capture_clicks = $state(0);
	let raw_count = $state(0);
	let raw_clicks = $state(0);
	let descendant_disabled = $state(false);
	let descendant_count = $state(0);
	let descendant_clicks = $state(0);
	let flush_disabled = $state(false);
	let flush_count = $state(0);
	let flush_clicks = $state(0);
	let checked = $state(false);
	let fieldset_changes = $state(0);
	let disabled_clicks = $state(0);
	let order_disabled = $state(false);
	let order = $state<string[]>([]);
	let stopped_capture = $state(0);
	let stopped_clicks = $state(0);
	let stopped_bubble = $state(0);
	let stopped_bubble_clicks = $state(0);
	let stopped_bubble_disabled = $state(false);
	let reused_clicks = $state(0);

	function raw_throttle(node: HTMLButtonElement) {
		let throttled = $state(false);
		function handler() {
			raw_count += 1;
			throttled = true;
		}
		node.addEventListener('click', handler);
		$effect(() => {
			if (throttled) node.disabled = true;
		});
		return () => node.removeEventListener('click', handler);
	}

	function descendant_throttle(node: HTMLSpanElement) {
		return on(node, 'click', () => {
			descendant_count += 1;
			descendant_disabled = true;
		});
	}
</script>

<button id="capture" disabled={capture_disabled} onclickcapture={() => {
	capture_count += 1;
	capture_disabled = true;
}} onclick={() => capture_clicks += 1}><span>capture</span></button>
<output id="capture-count">{capture_count}:{capture_clicks}</output>

<button id="raw" {@attach raw_throttle} onclick={() => raw_clicks += 1}><span>raw</span></button>
<output id="raw-count">{raw_count}:{raw_clicks}</output>

<button id="descendant" disabled={descendant_disabled} onclick={() => descendant_clicks += 1}>
	<span {@attach descendant_throttle}>descendant</span>
</button>
<output id="descendant-count">{descendant_count}:{descendant_clicks}</output>

<button id="flush" disabled={flush_disabled} onclick={() => flush_clicks += 1}>
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<span onclick={() => flushSync(() => {
		flush_count += 1;
		flush_disabled = true;
	})}>flush</span>
</button>
<output id="flush-count">{flush_count}:{flush_clicks}</output>

<fieldset disabled={checked} onchange={() => fieldset_changes += 1}>
	<input type="checkbox" bind:checked />
</fieldset>
<output id="fieldset-count">{fieldset_changes}</output>

<button id="disabled" disabled onclick={() => disabled_clicks += 1}><span>disabled</span></button>
<output id="disabled-count">{disabled_clicks}</output>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div onclickcapture={() => order.push('outer capture')} onclick={() => order.push('outer bubble')}>
	<button id="order" disabled={order_disabled} onclickcapture={() => {
		order.push('button capture');
		order_disabled = true;
	}} onclick={() => order.push('button bubble')}>
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<span onclick={() => order.push('span bubble')}>order</span>
	</button>
</div>
<output id="order-count">{order.join(',')}</output>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div onclickcapture={(event) => {
	stopped_capture += 1;
	event.stopPropagation();
}}>
	<button id="stop-capture" onclick={() => stopped_clicks += 1}><span>stop capture</span></button>
</div>
<output id="stop-capture-count">{stopped_capture}:{stopped_clicks}</output>

<button id="stop-bubble" disabled={stopped_bubble_disabled} onclick={() => stopped_bubble_clicks += 1}>
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<span onclick={(event) => {
		flushSync(() => {
			stopped_bubble += 1;
			stopped_bubble_disabled = true;
		});
		event.stopPropagation();
	}}>stop bubble</span>
</button>
<output id="stop-bubble-count">{stopped_bubble}:{stopped_bubble_clicks}</output>

<button id="reused" onclick={() => reused_clicks += 1}><span>reuse event</span></button>
<output id="reused-count">{reused_clicks}</output>
