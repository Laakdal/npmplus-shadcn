interface TlsValues {
	certificateId: number;
	sslForced: boolean;
	hstsEnabled: boolean;
	hstsSubdomains: boolean;
	npmplusHttp3Support?: boolean;
	meta: Record<string, unknown>;
}

export const tlsChanges = (values: TlsValues): number =>
	[
		values.certificateId,
		values.sslForced,
		values.npmplusHttp3Support,
		values.hstsEnabled,
		values.hstsSubdomains,
		values.meta.npmplusMtlsCertificateId,
		values.meta.npmplusMtlsVerifyClientOptional,
	].filter(Boolean).length;

export const advancedChanges = (values: { advancedConfig: string }): number => (values.advancedConfig.trim() ? 1 : 0);
