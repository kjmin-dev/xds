export type MenubarItem = {
  id: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  separator?: boolean;
};

export type MenubarMenu = {
  id: string;
  label: string;
  items: readonly MenubarItem[];
};

export type MenubarBaseProps = {
  label: string;
  menus: readonly MenubarMenu[];
};

export const MENUBAR_PARTS = {
  root: "acme-menubar",
  menuWrap: "acme-menubar__menu-wrap",
  trigger: "acme-menubar__trigger",
  popup: "acme-menubar__popup",
  item: "acme-menubar__item",
  itemLabel: "acme-menubar__item-label",
  shortcut: "acme-menubar__shortcut",
  separator: "acme-menubar__separator",
} as const;
