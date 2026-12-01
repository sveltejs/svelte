<div>
	<p>Some Text</p>
</div>

<style>
	:local {
		.a {
			color: red;
		}

		.b .c {
			color: white;
		}

		.d, .e {
			color: grey;
		}
	}

	:local .w, :local .x {
		color: purple;

		.y {
			color: yellow;
		}

		> .z {
			color: skyblue;
		}
	}

	@media (min-width: 1px) {
		:local {
			.a {
				color: red
			}
		}
	}
</style>
