import { createHmac } from "node:crypto";

const base32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** The current six-digit code for a two-factor secret, as an authenticator app shows it. */
export function totp(secret: string, now = Date.now()): string {
	const bits = [...secret.replace(/=+$/, "").toUpperCase()]
		.map((letter) => base32.indexOf(letter).toString(2).padStart(5, "0"))
		.join("");
	const key = Buffer.from(bits.match(/.{8}/g)?.map((byte) => Number.parseInt(byte, 2)) ?? []);
	const counter = Buffer.alloc(8);
	counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
	const hash = createHmac("sha1", key).update(counter).digest();
	const offset = hash[hash.length - 1] & 0xf;
	return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
