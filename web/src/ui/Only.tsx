'use client';
import { useEffect, useState, type ReactNode } from 'react';

/** بيانات الجهاز ما موجودة وقت بناء الصفحة، فالصفحات الشخصية تنرسم بعد ما تفتح */
export function Only({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  return on ? children : <p className="load">يفتح…</p>;
}
