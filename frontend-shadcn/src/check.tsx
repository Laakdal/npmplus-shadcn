// Temporary page for test/e2e/guard.spec.ts, until real screens use every component type.
import { Autocomplete } from "@base-ui/react/autocomplete";
import { CSPProvider } from "@base-ui/react/csp-provider";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CodeEditor from "@uiw/react-textarea-code-editor";
import EasyModal from "ez-modal-react";
import { createRoot } from "react-dom/client";
import { RawIntlProvider } from "react-intl";
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList } from "src/components/ui/combobox";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "src/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "src/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "src/components/ui/select";
import { Toaster, toast } from "src/components/ui/toast";
import { TooltipProvider } from "src/components/ui/tooltip";
import { AuthProvider, LocaleProvider, ThemeProvider } from "src/context";
import { intl } from "src/locale";
import "@uiw/react-textarea-code-editor/dist.css";
import "./index.css";

const schemes = ["http", ...Array.from({ length: 39 }, (_, index) => `option ${index + 2}`)];

function Parts() {
	return (
		<>
			<button type="button" onClick={() => toast.add({ title: "Saved" })}>
				toast
			</button>
			<DropdownMenu>
				<DropdownMenuTrigger>menu</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuItem>Clone</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<Dialog>
				<DialogTrigger>popup</DialogTrigger>
				<DialogContent>
					<DialogTitle>Edit</DialogTitle>
					<Select>
						<SelectTrigger aria-label="select">
							<SelectValue placeholder="pick" />
						</SelectTrigger>
						<SelectContent>
							{schemes.map((scheme) => (
								<SelectItem key={scheme} value={scheme}>
									{scheme}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Combobox items={["one.example.com", "two.example.com"]}>
						<ComboboxInput aria-label="combobox" />
						<ComboboxContent>
							<ComboboxList>
								{(item: string) => (
									<ComboboxItem key={item} value={item}>
										{item}
									</ComboboxItem>
								)}
							</ComboboxList>
						</ComboboxContent>
					</Combobox>
					<Autocomplete.Root items={["Proxy Hosts", "Streams"]} inline>
						<Autocomplete.Input aria-label="quick search" />
						<Autocomplete.List>
							{(item: string) => (
								<Autocomplete.Item key={item} value={item}>
									{item}
								</Autocomplete.Item>
							)}
						</Autocomplete.List>
					</Autocomplete.Root>
					<CodeEditor aria-label="code" language="nginx" value="return 200;" readOnly />
				</DialogContent>
			</Dialog>
		</>
	);
}

createRoot(document.getElementById("root") as HTMLElement).render(
	<RawIntlProvider value={intl}>
		<LocaleProvider>
			<ThemeProvider>
				<CSPProvider disableStyleElements>
					<QueryClientProvider client={new QueryClient()}>
						<AuthProvider>
							<TooltipProvider>
								<EasyModal.Provider>
									<Parts />
								</EasyModal.Provider>
								<Toaster />
							</TooltipProvider>
						</AuthProvider>
					</QueryClientProvider>
				</CSPProvider>
			</ThemeProvider>
		</LocaleProvider>
	</RawIntlProvider>,
);
