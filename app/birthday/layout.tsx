import type { ReactNode } from 'react';

/** Birthday lists live inside Our Christmas; their own look is scoped to .bday. */
export default function BirthdayLayout({ children }: { children: ReactNode }) {
  return <div className="bday">{children}</div>;
}
