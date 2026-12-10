import { CSPProvider } from "@base-ui/react/csp-provider";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EasyModal from "ez-modal-react";
import { RawIntlProvider } from "react-intl";
import { Toaster } from "src/components/ui/toast";
import { TooltipProvider } from "src/components/ui/tooltip";
import { AuthProvider, LocaleProvider, ThemeProvider } from "src/context";
import { intl } from "src/locale";
import Router from "src/Router.tsx";

const queryClient = new QueryClient();

function App() {
	return (
		<RawIntlProvider value={intl}>
			<LocaleProvider>
				<ThemeProvider>
					<CSPProvider disableStyleElements>
						<QueryClientProvider client={queryClient}>
							<AuthProvider>
								<TooltipProvider>
									<EasyModal.Provider>
										<Router />
									</EasyModal.Provider>
									<Toaster />
								</TooltipProvider>
							</AuthProvider>
						</QueryClientProvider>
					</CSPProvider>
				</ThemeProvider>
			</LocaleProvider>
		</RawIntlProvider>
	);
}

export default App;
