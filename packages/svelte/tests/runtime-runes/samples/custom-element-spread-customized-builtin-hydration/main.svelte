<script module>
	import { mount } from 'svelte';
	import Title from './Title.svelte';

	if (typeof window !== 'undefined' && !customElements.get('hydrated-card')) {
		customElements.define(
			'hydrated-card',
			class extends HTMLDivElement {
				set cardTitle(title) {
					const target = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
					mount(Title, { target, props: { title } });
				}
			},
			{ extends: 'div' }
		);
	}
</script>

<div is="hydrated-card" {...{ cardTitle: 'Hello' }}></div>
<p>After</p>
