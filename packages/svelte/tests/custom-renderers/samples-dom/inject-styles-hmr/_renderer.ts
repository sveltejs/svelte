import { create_test_renderer } from '../../renderer';

export const events: string[] = [];

const renderer = create_test_renderer({ cross: true });

renderer.injectStyles = (styles) => {
	events.push(`inject:${styles.hash}`);
	return () => {
		events.push(`remove:${styles.hash}`);
	};
};

export default renderer;
