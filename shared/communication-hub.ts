/** Public receipt contract; credentials and sender selection stay in PilotCore. */
export const supportEmail='support@uslargestsalvagenetwork.com';
export type EmailStatus='sent'|'queued'|'failed'|'skipped'|'unknown';
export function emailStatus(value:unknown):EmailStatus {
  return typeof value==='string'&&['sent','queued','failed','skipped'].includes(value)?value as EmailStatus:'unknown';
}
export function quoteReceiptMessage(status:EmailStatus):string {
  const saved='Your quote request was received. Our parts team will contact you after confirming compatibility and availability.';
  return status==='failed'||status==='skipped'?saved+' Your request is saved even though email confirmation is not yet available. Please do not submit it again.':saved;
}
