export function safePath(value: unknown): string;
export function safeSearch(value: unknown): string;
export function safeTarget(value: unknown): string;
export function sanitizeBatch(input: unknown, siteOrigin: string): Record<string, unknown>;
export function onRequestPost(context: {request: Request; env: {USLN_LISTING_INTAKE_KEY?: string}}): Promise<Response>;

