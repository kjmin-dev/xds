import type { ReactNode } from "react";

export const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-3">{children}</div>
);

export const Column = ({ children }: { children: ReactNode }) => (
  <div className="flex w-full max-w-md flex-col gap-4">{children}</div>
);
