import { test } from '../../test';

export default test({
	snapshot(target) {
		const [a, b, c, f] = target.querySelectorAll('p');
		const [d, e] = target.querySelectorAll('i');

		return { a, b, c, d, e, f };
	}
});
