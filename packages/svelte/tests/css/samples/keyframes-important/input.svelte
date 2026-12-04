<div class="animated">animated</div>

<style>
	@keyframes fade {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	@keyframes important {
		from { opacity: 1; }
		to { opacity: 0; }
	}

	@keyframes a\!important {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	.animated {
		animation-name: fade!important;
		animation: 1s fade!important;
		animation: 1s important !important;
		animation: /* hi! */ fade 1s;
		animation-name: a\!important;
	}
</style>
