<script lang="ts">
	import { mount, unmount, tick, flushSync } from 'svelte';
	import Inner from './Inner.svelte';

	let host: HTMLDivElement;
	let shadow_host: HTMLDivElement;
	let closed_host: HTMLDivElement;
	let first: ReturnType<typeof mount>;
	let second: ReturnType<typeof mount>;
	let named: ReturnType<typeof mount>;
	let named_form: HTMLFormElement;
	let capture_adds = $state(0);
	let capture_removes = $state(0);
	let move_capture_adds = $state(0);
	let dynamic_capture_adds = $state(0);
	let dynamic_count = $state(0);
	let show_dynamic = $state(false);
	let outer_clicks = $state(0);
	let shadow_outer_clicks = $state(0);
	let closed_count = $state('');
	let closed_root: ShadowRoot;

	function is_capture(options?: boolean | EventListenerOptions) {
		return options === true || (typeof options === 'object' && options.capture);
	}

	function with_listener_counts(callback: () => void) {
		const add = Node.prototype.addEventListener;
		const remove = Node.prototype.removeEventListener;
		Node.prototype.addEventListener = function (type, listener, options) {
			if (this === host && type === 'click' && is_capture(options)) capture_adds += 1;
			if (this === host && type === 'mousemove' && is_capture(options)) move_capture_adds += 1;
			add.call(this, type, listener, options);
		};
		Node.prototype.removeEventListener = function (type, listener, options) {
			if (this === host && type === 'click' && is_capture(options)) capture_removes += 1;
			remove.call(this, type, listener, options);
		};
		try {
			callback();
		} finally {
			Node.prototype.addEventListener = add;
			Node.prototype.removeEventListener = remove;
		}
	}

	function mount_nested() {
		with_listener_counts(() => {
			first = mount(Inner, { target: host, props: { id: 'one' } });
			second = mount(Inner, { target: host, props: { id: 'two' } });
		});
	}

	function mount_named() {
		named = mount(Inner, { target: named_form, props: { id: 'named', disable_in_capture: true } });
	}

	function disable_nested(event: MouseEvent) {
		const button = (event.target as Element).closest('button');
		if (button) button.disabled = true;
	}

	function mount_shadows() {
		const root = shadow_host.attachShadow({ mode: 'open' });
		mount(Inner, { target: root, props: { id: 'shadow-inner', disable_in_capture: true } });
		closed_root = closed_host.attachShadow({ mode: 'closed' });
		mount(Inner, { target: closed_root, props: { id: 'closed-inner', disable_in_capture: true } });
	}

	function activate_dynamic() {
		const add = Node.prototype.addEventListener;
		Node.prototype.addEventListener = function (type, listener, options) {
			if (this === document && type === 'keydown' && is_capture(options)) dynamic_capture_adds += 1;
			add.call(this, type, listener, options);
		};
		try {
			flushSync(() => show_dynamic = true);
		} finally {
			Node.prototype.addEventListener = add;
		}
	}

	async function fire_closed() {
		closed_root.querySelector('span')?.dispatchEvent(
			new MouseEvent('click', { bubbles: true, composed: true })
		);
		await tick();
		closed_count = closed_root.querySelector('output')?.textContent ?? '';
	}
</script>

<button id="mount" onclick={mount_nested}>mount</button>
<button id="unmount-first" onclick={() => with_listener_counts(() => { unmount(first); })}>unmount first</button>
<button id="unmount-second" onclick={() => with_listener_counts(() => { unmount(second); })}>unmount second</button>
<output id="listener-count">{capture_adds}:{capture_removes}:{move_capture_adds}</output>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div onclickcapture={disable_nested} onclick={() => outer_clicks += 1}>
	<div bind:this={host}></div>
</div>
<output id="outer-count">{outer_clicks}</output>

<button id="mount-shadows" onclick={mount_shadows}>mount shadows</button>
<button id="fire-closed" onclick={fire_closed}>fire closed</button>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div onclick={() => shadow_outer_clicks += 1}>
	<div id="shadow" bind:this={shadow_host}></div>
	<div id="closed" bind:this={closed_host}></div>
</div>
<output id="shadow-outer-count">{shadow_outer_clicks}</output>
<output id="closed-count">{closed_count}</output>

<button id="mount-named" onclick={mount_named}>mount named form</button>
<button id="unmount-named" onclick={() => unmount(named)}>unmount named form</button>
<form id="named-form" bind:this={named_form}>
	<input name="addEventListener" />
	<input name="removeEventListener" />
</form>

<button id="activate-dynamic" onclick={activate_dynamic}>activate dynamic</button>
{#if show_dynamic}
	<button id="dynamic" onkeydowncapture={(event) => {
		event.currentTarget.disabled = true;
	}} onkeydown={() => dynamic_count += 1}><span>dynamic</span></button>
{/if}
<output id="dynamic-count">{dynamic_capture_adds}:{dynamic_count}</output>
