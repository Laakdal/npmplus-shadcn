import { toast } from "src/components/ui/toast";
import { intl } from "src/locale";

const showSuccess = (message: string) => {
	toast.add({ type: "success", title: message });
};

export const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

export const showError = (message: string) => {
	toast.add({ type: "error", title: intl.formatMessage({ id: "notification.error" }), description: message });
};

/** Both arguments are locale key parts, for example `("proxy-host", "deleted")`. */
export const showObjectSuccess = (object: string, action: string) => {
	showSuccess(
		intl.formatMessage({ id: `notification.object-${action}` }, { object: intl.formatMessage({ id: object }) }),
	);
};

/** For several at once, for example `("proxy-hosts.count", 2, "deleted")`, where the first key takes a count. */
export const showObjectsSuccess = (objects: string, count: number, action: string) => {
	showSuccess(
		intl.formatMessage(
			{ id: `notification.objects-${action}` },
			{ count, objects: intl.formatMessage({ id: objects }, { count }) },
		),
	);
};
