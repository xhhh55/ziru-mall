/** صورة الموبايل تنزل لحجم خفيف قبل ما تنرسل، وبهالطريقة موقع البيت المخزون جوّا الصورة ينشال */
export async function shrink(f: File): Promise<string> {
  const b = await createImageBitmap(f, { imageOrientation: 'from-image' });
  let url = '';
  for (const [max, q] of [
    [1280, 0.74],
    [1080, 0.66],
    [880, 0.58],
    [640, 0.5],
  ] as const) {
    const k = Math.min(1, max / Math.max(b.width, b.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(b.width * k));
    c.height = Math.max(1, Math.round(b.height * k));
    c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
    url = c.toDataURL('image/jpeg', q);
    if (url.length < 330_000) break;
  }
  b.close();
  return url;
}
