import { test } from '../../assert';

export default test({
	async test({ assert, component, target }) {
		await component.run(assert, target);
	}
});
