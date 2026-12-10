import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Loading } from "src/components/Loading";
import { AppLayout } from "src/components/layout/AppLayout";
import { navigation } from "src/components/layout/navigation";
import { Unhealthy } from "src/components/Unhealthy";
import { useAuthState } from "src/context";
import { useHealth } from "src/hooks";
import Login from "src/pages/Login";
import NotBuilt from "src/pages/NotBuilt";
import NotFound from "src/pages/NotFound";

const pages = navigation.flatMap((item) => item.items ?? [item]);

function Router() {
	const health = useHealth();
	const { authenticated } = useAuthState();

	if (health.isLoading) {
		return <Loading fullPage />;
	}

	if (health.isError || health.data?.status !== "OK") {
		return <Unhealthy />;
	}

	if (!health.data.setup) {
		return (
			<main className="p-6">
				<NotBuilt title="setup.title" />
			</main>
		);
	}

	if (!authenticated) {
		return <Login />;
	}

	return (
		<BrowserRouter>
			<Routes>
				<Route element={<AppLayout />}>
					{pages.map(({ to, label }) => (
						<Route key={label} path={to} element={<NotBuilt title={label} />} />
					))}
					<Route path="*" element={<NotFound />} />
				</Route>
			</Routes>
		</BrowserRouter>
	);
}

export default Router;
