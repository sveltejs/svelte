<style>
	@media (min-width: 1px) {
		:local(.title) {
			color: red;
		}
	}

	@media (min-width: 1px) {
		@supports (display: grid) {
			@container (min-width: 1px) {
				@layer base {
					:local(.title) {
						color: blue;
					}
				}
			}
		}
	}
</style>
