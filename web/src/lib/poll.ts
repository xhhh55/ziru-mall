/** ينقرا أول ما تفتح الصفحة، ومن ترجع إلها، ومن يرجع النت، وكل فترة */
export function poll(read: () => Promise<void>, every: number): () => void {
  let busy = false;
  let at = 0;
  const go = async (): Promise<void> => {
    if (busy || document.hidden) return;
    busy = true;
    at = Date.now();
    try {
      await read();
    } catch (e) {
      console.warn(e);
    }
    busy = false;
  };
  const back = (): void => {
    if (Date.now() - at > 3000) void go();
  };
  document.addEventListener('visibilitychange', back);
  addEventListener('online', back);
  const t = setInterval(go, every);
  void go();
  return () => {
    clearInterval(t);
    document.removeEventListener('visibilitychange', back);
    removeEventListener('online', back);
  };
}
