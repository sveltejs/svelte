const key = 'x';
class Foo {
	[key] = $state(1);
	constructor() {
		this.x = $state(2);
	}
}
