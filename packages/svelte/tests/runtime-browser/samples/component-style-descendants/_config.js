import { test } from '../../assert';

export default test({
	compileOptions: { experimental: { scopedComponentStyles: true } },
	test({ assert, target, window }) {
		const [nested, deep, internal, row, direct, outside] = target.querySelectorAll('article');
		const all = [nested, deep, internal, row, direct, outside].map((el) =>
			window.getComputedStyle(el)
		);
		assert.deepEqual(
			all.map((s) => s.flexGrow),
			['0', '0', '0', '2', '2', '0']
		);
		assert.deepEqual(
			all.map((s) => s.flexShrink),
			['3', '1', '1', '3', '1', '1']
		);
		assert.deepEqual(
			all.map((s) => s.order),
			['0', '4', '0', '0', '4', '0']
		);
		assert.deepEqual(
			all.map((s) => s.outlineOffset),
			['5px', '0px', '0px', '5px', '5px', '0px']
		);
		assert.deepEqual(
			all.map((s) => s.paddingRight),
			['7px', '0px', '0px', '21px', '21px', '0px']
		);
		assert.deepEqual(
			all.map((s) => s.marginTop),
			['0px', '0px', '9px', '22px', '22px', '0px']
		);
		assert.deepEqual(
			Array.from(target.querySelectorAll('strong'), (el) => window.getComputedStyle(el).marginLeft),
			['0px', '0px', '0px', '23px', '23px', '0px']
		);
		assert.deepEqual(
			all.map((s) => s.minWidth),
			['24px', '0px', '0px', '24px', '24px', '0px']
		);
		assert.deepEqual(
			all.map((s) => s.minHeight),
			['25px', '0px', '0px', '25px', '25px', '0px']
		);
		assert.deepEqual(
			all.map((s) => s.borderTopLeftRadius),
			['0px', '0px', '0px', '26px', '26px', '0px']
		);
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
