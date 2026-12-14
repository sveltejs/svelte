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

	/* every spelling of the flag */
	.animated {
		animation-name: fade!important;
		animation-name: fade !important;
		animation-name: fade! important;
		animation-name: fade ! important;
		animation-name: fade!IMPORTANT;
		animation-name: fade!/* hi */important;
		animation-name: fade/* hi */!important;
		animation: 1s fade!important;
		animation: fade 1s!important;
		animation-name: fade, important!important;
	}

	/* the flag is never mistaken for `@keyframes important` */
	.animated {
		animation: 1s important !important;
		animation: 1s important! important;
		animation: 1s important ! important;
		animation-name: important!important;
		animation-name: none ! important;
	}

	/* an escaped `!` is part of the name */
	.animated {
		animation-name: a\!important;
		animation-name: a\!important!important;
		animation-name: fade\!important;
	}

	/* names that are not local keyframes */
	.animated {
		animation-name: other!important;
		animation-name: other, fade!important;
	}

	/* comments are boundaries, and their contents are left alone */
	.animated {
		animation: /* hi! */ fade 1s;
		animation: /* a; b */ fade 1s;
		animation: /*x*/fade/*y*/ 1s;
		animation: /* fade */ none;
		animation: /* fade!important */ fade 1s !important;
	}

	/* strings are left alone, whatever they contain */
	.animated {
		animation: "a!b" 1s, fade 2s;
		animation: 'a; /* b' 1s, fade 2s;
		animation: "a\" fade" 1s, fade 2s;
	}

	/* no trailing semicolon */
	.animated {
		animation-name: fade!important
	}
</style>
