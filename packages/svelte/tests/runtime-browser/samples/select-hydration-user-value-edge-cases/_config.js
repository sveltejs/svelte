import { tick } from "svelte";
import { assert_ok, test } from "../../assert";

let hydrated = false;

/** @param {string} id */
function get_select(id) {
	const select = document.querySelector(`#${id}`);
	assert_ok(select instanceof HTMLSelectElement);
	return select;
}

export default test({
	before_test() {
		if (!document.querySelector("#focused")) return;
		hydrated = true;

		// a real interaction leaves the select focused
		get_select("focused").focus();
		get_select("focused").value = "b";

		// `defaultValue` must not hide that the user changed the selection
		get_select("default-bound").value = "a";
		get_select("default-oneway").value = "a";
		get_select("default-multiple").options[2].selected = true;

		get_select("initially-undefined").value = "b";
	},

	async test({ assert, target }) {
		await tick();

		const state = () =>
			JSON.parse(
				/** @type {string} */ (target.querySelector("output")?.textContent),
			);

		// nobody touched these, so they are not a user's selection
		assert.deepEqual(state().disabled, ["", "", "", 0]);
		for (const id of [
			"disabled-bound",
			"disabled-fieldset",
			"disabled-oneway",
		]) {
			assert.equal(get_select(id).selectedIndex, -1);
		}

		assert.deepEqual(
			state().defaults,
			hydrated ? ["a", "a", ["b", "c"]] : ["b", "b", ["b"]],
		);
		assert.equal(state().initially_undefined, hydrated ? "b" : "undefined");
		assert.equal(
			get_select("initially-undefined").selectedIndex,
			hydrated ? 1 : 0,
		);

		assert.equal(state().focused, hydrated ? "b" : "a");
		get_select("focused").blur();
		/** @type {HTMLButtonElement} */ (target.querySelector("#clear")).click();
		await tick();
		assert.equal(state().focused, "undefined");
		assert.equal(get_select("focused").selectedIndex, -1);

		// adding an option re-applies the value: `null` is not the empty string
		assert.equal(get_select("empty").selectedIndex, 0);
		/** @type {HTMLButtonElement} */ (target.querySelector("#add")).click();
		await tick();
		await Promise.resolve();
		assert.equal(get_select("empty").selectedIndex, 0);
	},
});
