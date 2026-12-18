const key = Symbol();
class Foo {
	[key] = $state(1);
	[key]() {}
}
