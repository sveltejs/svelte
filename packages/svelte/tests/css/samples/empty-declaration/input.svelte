<div class="a"><span class="nested"></span></div>
<div class="b"></div>
<div class="c"></div>
<div class="d"></div>
<div class="e"><span class="nested"></span></div>
<div class="f"><span class="nested"></span></div>

<style>
	.a {
		color: red;;
		animation: spin 1s;;
		.nested {
			color: green;
		};
		background: blue;
	}

	.b {
		;
		animation-name: spin;
	}

	.c {
		color: red; /* comment */ ;
	}

	.d {;;}

	.e {
		@media screen {
			color: red;;
			.nested {
				color: green;
			};
			background: blue;
		}
	}

	.f :global {
		.nested {
			color: green;
		};
		background: blue;
	}

	@font-face {
		font-family: x;;
		src: url(x);
	}

	@font-face {
		/* font-style: normal */;
		font-family: y;
		src: url(y);
	}

	@page {
		;
		margin: 1cm;

		@top-left {
			;
			content: 'x';
		};
	}

	@scope (.a) {
		color: red;;
		animation: spin 1s;

		.nested {
			color: green;
		};

		@media screen {
			.nested {
				color: green;;
			}
		};

		background: blue;
	}

	@font-feature-values x {
		@styleset {
			nice: 1;;
			pretty: 2;
		}
	}

	@keyframes spin {
		from {
			opacity: 0;;
		}
		to {
			opacity: 1;
		}
	}
</style>
