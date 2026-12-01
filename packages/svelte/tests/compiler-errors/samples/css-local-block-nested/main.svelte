<style>
	/* ok */
	:local {
		.a {
			color: red;
		}
	}

	/* not ok */
	.a {
		:local {
			.b {
				color: red;
			}
		}
	}
</style>
