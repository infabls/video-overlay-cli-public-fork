import { timingSafeEqual } from 'node:crypto';

export const themes = ['nfsu2', 'gta-sa', 'gta-vc'];
export const isJobId = (id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id ?? '');
export const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// The service spends the owner's render quota, so every call needs the access code.
export function allowed(code) {
  const expected = Buffer.from(process.env.ACCESS_CODE ?? '');
  const given = Buffer.from(String(code ?? ''));
  return expected.length > 0 && expected.length === given.length && timingSafeEqual(expected, given);
}
