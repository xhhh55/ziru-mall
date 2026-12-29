/** كود QR: مسار مربعات. المكتبة تنزل بس من يحتاجها */
export async function scan(url: string): Promise<{ n: number; d: string }> {
  const { default: qr } = await import('qrcode-generator');
  const c = qr(0, 'M');
  c.addData(url);
  c.make();
  const n = c.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (c.isDark(r, k)) d += `M${k} ${r}h1v1h-1z`;
  return { n, d };
}
