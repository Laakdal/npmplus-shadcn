import { useQuery } from "@tanstack/react-query";
import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Loading } from "src/components/Loading";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "src/components/ui/dialog";
import { getLocale, T } from "src/locale";
import { getHelpFile } from "src/locale/src/HelpDoc";

const fetchHelp = async (lang: string, section: string) => {
	const response = await fetch(getHelpFile(lang, section));
	if (!response.ok) throw new Error(response.statusText);
	return response.text();
};

const HelpDialog = EasyModal.create(({ section, remove }: { section: string } & InnerModalProps) => {
	const [open, setOpen] = useState(true);
	const lang = getLocale(true);
	const { data, error } = useQuery({
		queryKey: ["help", lang, section],
		queryFn: () => fetchHelp(lang, section),
		staleTime: Number.POSITIVE_INFINITY,
	});

	return (
		<Dialog open={open} onOpenChange={setOpen} onOpenChangeComplete={(isOpen) => !isOpen && remove()}>
			<DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>
						<T id="help" />
					</DialogTitle>
				</DialogHeader>
				{error && (
					<Alert variant="destructive">
						<AlertDescription>{error.message}</AlertDescription>
					</Alert>
				)}
				{!data && !error && <Loading />}
				<div className="space-y-3 leading-relaxed [&_a]:text-primary [&_a]:underline [&_code]:rounded-sm [&_code]:bg-muted [&_code]:px-1 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
					<ReactMarkdown>{data}</ReactMarkdown>
				</div>
			</DialogContent>
		</Dialog>
	);
});

export const showHelpDialog = (section: string): void => {
	EasyModal.show(HelpDialog, { section });
};
