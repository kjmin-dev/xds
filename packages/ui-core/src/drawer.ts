/** A modal side panel on the pointer clients. Logical sides follow the writing direction. */
export type DrawerBaseProps = {
  open: boolean;
  title: string;
  description?: string;
  dismissible?: boolean;
  side?: "start" | "end";
  closeLabel?: string;
};
