import type { ReactNode } from "react";

// Unlike a layout, a template remounts on navigation, which replays the
// fade each time a page opens.
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-in flex flex-1 flex-col">{children}</div>;
}
