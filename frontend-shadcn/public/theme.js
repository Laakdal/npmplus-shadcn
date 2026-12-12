// A classic script in <head> runs before the first paint; the module bundle runs after it.
if (localStorage.getItem("npmplus-theme") === "light") {
	document.documentElement.classList.remove("dark");
}
