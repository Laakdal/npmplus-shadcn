import { setIn, useFormikContext } from "formik";
import { SwitchField } from "src/components/form/SwitchField";
import { TextField } from "src/components/form/TextField";
import { useDirectorySuggestions, useStreams } from "src/hooks";
import { intl, T } from "src/locale";
import { validateString } from "src/modules/Validations";
import { type StreamValues, tcpSwitched, udpSwitched } from "./values";

export function DetailsFields() {
	const { data: streams } = useStreams();
	const { values, setValues } = useFormikContext<StreamValues>();
	const change = (changes: Record<string, unknown>) =>
		setValues((latest) =>
			Object.entries(changes).reduce((next, [field, value]) => setIn(next, field, value), latest),
		);

	return (
		<div className="space-y-5">
			<TextField
				name="incomingPort"
				label={<T id="stream.incoming-port" />}
				placeholder="8080"
				inputMode="numeric"
				validate={validateString(1, 11)}
			/>
			<div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
				<TextField
					name="forwardingHost"
					label={<T id="stream.forward-host" />}
					placeholder={intl.formatMessage({ id: "stream.forward-host.placeholder" })}
					validate={validateString(1, 255)}
				/>
				<TextField
					name="forwardingPort"
					label={<T id="host.forward-port" />}
					placeholder="8081"
					inputMode="numeric"
					validate={validateString(0, 12)}
				/>
			</div>
			<div>
				<h3 className="text-sm font-medium">
					<T id="host.flags.protocols" />
				</h3>
				<div className="divide-y divide-divider">
					<SwitchField
						name="tcpForwarding"
						label={<T id="streams.tcp" />}
						onValueChange={(checked) => change(tcpSwitched(checked))}
					/>
					<SwitchField
						name="udpForwarding"
						label={<T id="streams.udp" />}
						onValueChange={(checked) => change(udpSwitched(checked))}
					/>
					<SwitchField
						name="npmplusProxyProtocolForwarding"
						label={<T id="streams.pp" />}
						disabled={values.udpForwarding}
					/>
					<SwitchField
						name="npmplusProxyTls"
						label={<T id="streams.tls" />}
						disabled={values.udpForwarding}
					/>
				</div>
			</div>
			<TextField
				name="npmplusDescription"
				label={<T id="stream.description" />}
				placeholder={intl.formatMessage({ id: "stream.description.placeholder" })}
				validate={validateString(0, 255)}
			/>
			<TextField
				name="meta.directory"
				label={<T id="stream.directory" />}
				placeholder={intl.formatMessage({ id: "proxy-host.directory.placeholder" })}
				suggestions={useDirectorySuggestions(streams)}
			/>
		</div>
	);
}
