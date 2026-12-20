import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		const [audio] = target.querySelectorAll('audio');
		assert.equal(audio.getAttribute('muted'), '');
		assert.equal(audio.muted, true);
	}
});
