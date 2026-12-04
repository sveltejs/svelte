<style>
	/* ok */
	@media { /* or supports, container, layer */
		:local(.title) {
			color: red;
		}
	}

	/* not ok */
	@scope(.card) {
		:local(.title) {
			color: red;
		}
	}
</style>
