import { IconCheck, IconCopy } from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { intl } from "src/locale";

interface Line {
	id: number;
	depth: number;
	key?: string;
	value: ReactNode;
	comma: boolean;
}

function Literal({ value }: { value: unknown }) {
	const colour =
		typeof value === "string"
			? "text-json-string"
			: typeof value === "number"
				? "text-json-number"
				: "text-json-literal";
	return <span className={colour}>{JSON.stringify(value)}</span>;
}

function toLines(value: unknown, depth: number, key: string | undefined, comma: boolean, lines: Line[]) {
	const entries =
		value !== null && typeof value === "object"
			? Array.isArray(value)
				? value.map((item) => [undefined, item] as const)
				: Object.entries(value)
			: undefined;
	if (!entries?.length) {
		const empty = Array.isArray(value) ? "[]" : "{}";
		lines.push({ id: lines.length, depth, key, value: entries ? empty : <Literal value={value} />, comma });
		return;
	}
	const [open, close] = Array.isArray(value) ? ["[", "]"] : ["{", "}"];
	lines.push({ id: lines.length, depth, key, value: open, comma: false });
	entries.forEach(([entryKey, item], index) => {
		toLines(item, depth + 1, entryKey, index < entries.length - 1, lines);
	});
	lines.push({ id: lines.length, depth, value: close, comma });
}

const levels = (depth: number) => Array.from({ length: depth }, (_, level) => level);

/** Saved details as Cloudflare's log details show them: coloured values, dotted indent lines and a copy button */
export function JsonView({ value }: { value: unknown }) {
	const [copied, setCopied] = useState(false);
	const lines: Line[] = [];
	toLines(value, 0, undefined, false, lines);
	const copy = async () => {
		await navigator.clipboard.writeText(JSON.stringify(value, null, 2));
		setCopied(true);
		setTimeout(() => setCopied(false), 2000);
	};
	return (
		<div className="relative rounded-lg bg-fold p-3 shadow-xs ring-1 ring-field-edge">
			<button
				type="button"
				onClick={copy}
				aria-label={intl.formatMessage({ id: "action.copy" })}
				className="absolute top-2 right-3 flex h-6.5 items-center rounded-md px-1 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				{copied ? <IconCheck className="size-3.5" /> : <IconCopy className="size-3.5" />}
			</button>
			<pre className="pr-8 font-mono text-xs/5 break-all whitespace-pre-wrap">
				{lines.map((line) => (
					<div key={line.id} className="flex">
						{levels(line.depth).map((level) => (
							<span
								key={level}
								aria-hidden
								className="my-px shrink-0 self-stretch border-l border-dotted border-json-guide pl-4.5"
							/>
						))}
						<span className="min-w-0 py-0.5">
							{line.key !== undefined && `${JSON.stringify(line.key)}: `}
							{line.value}
							{line.comma && ","}
						</span>
					</div>
				))}
			</pre>
		</div>
	);
}
