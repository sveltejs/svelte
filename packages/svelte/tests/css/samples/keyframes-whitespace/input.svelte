<div class="animated">animated</div>

<style>
	@keyframes
		fade {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	@keyframes	spin {
		from { opacity: 1; }
		to { opacity: 0; }
	}

	@keyframes
	-global-pulse {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	.animated {
		animation: fade 1s;
		animation-name: spin;
		animation-name: pulse;
	}
</style>
