import { Loading } from "src/components/Loading";
import { Unhealthy } from "src/components/Unhealthy";
import { useAuthState } from "src/context";
import { useHealth } from "src/hooks";
import { T } from "src/locale";
import Login from "src/pages/Login";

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
		return <T id="page-not-built" />;
	}

	if (!authenticated) {
		return <Login />;
	}

	return (
		<>
			<img src="/images/logo-no-text.svg" alt="NPMplus" width={48} height={48} />
			<p>NPMplus</p>
		</>
	);
}

export default Router;
