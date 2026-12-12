import { useQuery } from "@tanstack/react-query";
import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { useState } from "react";
import { testHttpCertificate } from "src/api/backend";
import { Loading } from "src/components/Loading";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "src/components/ui/dialog";
import { T } from "src/locale";
import { ReachabilityResults } from "./ReachabilityResults";

const ReachabilityDialog = EasyModal.create(({ domains, remove }: { domains: string[] } & InnerModalProps) => {
	const [open, setOpen] = useState(true);
	const { data, error } = useQuery({
		queryKey: ["reachability", domains],
		queryFn: () => testHttpCertificate(domains),
		gcTime: 0,
		staleTime: Number.POSITIVE_INFINITY,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: false,
	});

	return (
		<Dialog open={open} onOpenChange={setOpen} onOpenChangeComplete={(isOpen) => !isOpen && remove()}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>
						<T id="test" />
					</DialogTitle>
				</DialogHeader>
				{error && (
					<Alert variant="destructive">
						<AlertDescription>
							<T id={error.message} />
						</AlertDescription>
					</Alert>
				)}
				{!data && !error && <Loading />}
				{data && <ReachabilityResults results={data} />}
			</DialogContent>
		</Dialog>
	);
});

export const showReachabilityDialog = (domains: string[]): void => {
	EasyModal.show(ReachabilityDialog, { domains });
};
