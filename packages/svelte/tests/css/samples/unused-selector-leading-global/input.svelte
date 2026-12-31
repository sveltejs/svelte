<p class="b">hi</p>

<style>
	:global(.x) .unused,
	.b {
		color: red;
	}

	:global(.x).unused,
	:global(.y) .unused,
	.b {
		color: green;
	}

	@media (min-width: 1px) {
		:global(.x) .unused,
		.b {
			color: blue;
		}
	}
</style>
