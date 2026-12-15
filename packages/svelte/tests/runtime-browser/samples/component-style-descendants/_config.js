import { test } from '../../assert';

export default test({
	compileOptions: { experimental: { scopedComponentStyles: true } },
	test({ assert, target, window }) {
		const [nested, internal, row, outside] = target.querySelectorAll('article');
		const items = [nested, row, internal, outside];
		const styles = items.map((el) => window.getComputedStyle(el));
		assert.deepEqual(
			styles.map((s) => s.paddingTop),
			['7px', '7px', '0px', '0px']
		);
		assert.deepEqual(
			styles.map((s) => s.marginLeft),
			['0px', '13px', '0px', '0px']
		);
		assert.deepEqual(
			styles.map((s) => s.marginRight),
			['11px', '11px', '0px', '0px']
		);
		assert.deepEqual(
			styles.map((s) => s.marginBottom),
			['0px', '17px', '0px', '0px']
		);
		assert.deepEqual(
			styles.map((s) => s.paddingBottom),
			['7px', '19px', '0px', '0px']
		);
		assert.equal(styles[2].marginTop, '9px');
		assert.equal(items[3].parentElement, target);
		const labels = items.map((el) => window.getComputedStyle(el.children[0]));
		assert.deepEqual(
			labels.map((s) => s.paddingLeft),
			['15px', '15px', '0px', '0px']
		);
		assert.deepEqual(
			labels.map((s) => s.letterSpacing),
			['3px', '3px', '3px', 'normal']
		);
	}
});
