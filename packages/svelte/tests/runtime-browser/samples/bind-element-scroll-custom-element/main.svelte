<script lang="ts" module>
	// forwards the offset of the scroll container in its shadow root
	class ScrollPanel extends HTMLElement {
		panel: HTMLElement;

		constructor() {
			super();
			this.attachShadow({ mode: 'open' }).innerHTML =
				'<div style="height: 100px; overflow: auto"><slot></slot></div>';
			this.panel = this.shadowRoot!.firstChild as HTMLElement;
			this.panel.onscroll = () => this.dispatchEvent(new Event('scroll'));
		}

		get scrollTop() {
			return this.panel.scrollTop;
		}

		set scrollTop(y) {
			this.panel.scrollTop = y;
		}
	}

	customElements.define('scroll-panel', ScrollPanel);
</script>

<script lang="ts">
	let y = $state(100);
</script>

<button onclick={() => (y = 20)}>reset</button>

<scroll-panel bind:scrollTop={y}>
	<section style="height: 500px"></section>
</scroll-panel>

<output>{y}</output>
