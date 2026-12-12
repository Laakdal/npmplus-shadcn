import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Loading } from "src/components/Loading";
import { AppLayout } from "src/components/layout/AppLayout";
import { Unhealthy } from "src/components/Unhealthy";
import { useAuthState } from "src/context";
import { useHealth } from "src/hooks";
import AccessLists from "src/pages/AccessLists";
import AuditLog from "src/pages/AuditLog";
import Certificates from "src/pages/Certificates";
import Dashboard from "src/pages/Dashboard";
import DeadHosts from "src/pages/DeadHosts";
import Login from "src/pages/Login";
import NotFound from "src/pages/NotFound";
import ProxyHosts from "src/pages/ProxyHosts";
import RedirectionHosts from "src/pages/RedirectionHosts";
import Settings from "src/pages/Settings";
import Setup from "src/pages/Setup";
import Streams from "src/pages/Streams";
import Users from "src/pages/Users";

const pages = {
	"/": <Dashboard />,
	"/nginx/proxy": <ProxyHosts />,
	"/nginx/redirection": <RedirectionHosts />,
	"/nginx/404": <DeadHosts />,
	"/certificates": <Certificates />,
	"/access": <AccessLists />,
	"/nginx/stream": <Streams />,
	"/users": <Users />,
	"/audit-log": <AuditLog />,
	"/settings": <Settings />,
};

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
		return <Setup />;
	}

	if (!authenticated) {
		return <Login />;
	}

	return (
		<BrowserRouter>
			<Routes>
				<Route element={<AppLayout />}>
					{Object.entries(pages).map(([path, page]) => (
						<Route key={path} path={path} element={page} />
					))}
					<Route path="*" element={<NotFound />} />
				</Route>
			</Routes>
		</BrowserRouter>
	);
}

export default Router;
