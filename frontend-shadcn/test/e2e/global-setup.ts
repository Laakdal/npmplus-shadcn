import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ADMIN, authFile, certFile, compose, createSession, isSetUp, ORIGINAL, OURS } from "./fixtures";

const selfSign = [
	"openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 365",
	"-subj '/CN=*.example.com' -addext 'subjectAltName=DNS:*.example.com'",
	"-keyout /tmp/test-key.pem -out /tmp/test-cert.pem",
].join(" ");

export default async function globalSetup() {
	mkdirSync(path.dirname(authFile("ours")), { recursive: true });
	// A container without users shows first-run setup, which the setup spec fills in; it has no session yet.
	for (const [name, origin] of [
		["ours", OURS],
		["original", ORIGINAL],
	] as const) {
		const session = (await isSetUp(origin)) ? await createSession(origin, ADMIN) : { cookies: [], origins: [] };
		writeFileSync(authFile(name), JSON.stringify(session));
	}

	compose("exec", "-T", "shadcn", "sh", "-c", selfSign);
	writeFileSync(certFile("cert.pem"), compose("exec", "-T", "shadcn", "cat", "/tmp/test-cert.pem"));
	writeFileSync(certFile("key.pem"), compose("exec", "-T", "shadcn", "cat", "/tmp/test-key.pem"));
}
