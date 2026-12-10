import { toast } from "src/components/ui/toast";
import { intl } from "src/locale";

export const showSuccess = (message: string) => {
	toast.add({ type: "success", title: message });
};

export const showError = (message: string) => {
	toast.add({ type: "error", title: intl.formatMessage({ id: "notification.error" }), description: message });
};

/** Both arguments are locale key parts, for example `("proxy-host", "deleted")`. */
export const showObjectSuccess = (object: string, action: string) => {
	showSuccess(
		intl.formatMessage({ id: `notification.object-${action}` }, { object: intl.formatMessage({ id: object }) }),
	);
};
