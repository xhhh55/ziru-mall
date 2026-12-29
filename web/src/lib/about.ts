'use client';
// أوصاف صور السوق: تنزل بصفحة المنتج ولوحة المحل بس، حتى ما تثقّل باقي المول
import { useEffect, useState } from 'react';

export type About = [text: string, needs: string[]];
let book: Record<string, About> | null = null;

/** null إذا ماكو صورة سوق، أو الملف بعده ما نزل */
export function useAbout(im: string | null): About | null {
  const [b, setB] = useState(book);
  useEffect(() => {
    if (!book)
      import('@/data/about.json').then((m) => {
        book = m.default as unknown as Record<string, About>;
        setB(book);
      }, console.warn);
  }, []);
  return (im && b?.[im]) || null;
}
