// The state of the design preview, and the functions its sections are written with.

import type { AppShellSizeClass } from "../app-shell.ts";
import type { DateRange } from "../date-range-picker.ts";
import type { UploadFile } from "../file-upload.ts";
import type { MessageFeedback } from "../message.ts";
import type { TableSort } from "../table.ts";
import type { QueuedToast } from "../toast-queue.ts";
import type { ToastTone } from "../toast.ts";
import { builder, type Child } from "./model.ts";

/** Every value the design preview's controls hold, by slot. */
export type DesignState = {
  // One slot to a line, sorted: the sections add theirs here without touching each other's.
  // keep-sorted start block=yes
  agreed: boolean;
  alertOpen: boolean;
  align: readonly string[];
  answerBranch: number;
  answerFeedback: MessageFeedback | undefined;
  answering: boolean;
  // How many reports the Toast section's queue has archived.
  archived: number;
  asking: boolean;
  attachments: readonly UploadFile[];
  bio: string;
  calendarDate: string;
  checkboxValues: readonly string[];
  chosen: string;
  cities: readonly string[];
  city: string | undefined;
  confirming: boolean;
  copyName: string;
  country: string | undefined;
  currentStep: string | null;
  deleted: boolean;
  delivery: string;
  density: string;
  dismissed: boolean;
  drawerOpen: boolean;
  dueDate: string;
  email: string;
  // How many messages the long feed got after those it opened with, and before them.
  feedAnswers: number;
  feedEarlier: number;
  fileSort: TableSort;
  filters: readonly string[];
  fontSize: number;
  formatting: readonly string[];
  leave: DateRange | undefined;
  lightboxIndex: number;
  lightboxOpen: boolean;
  liked: boolean;
  linked: string;
  meetingTime: string | undefined;
  menubarChosen: string;
  nativeRole: string;
  notes: string;
  // Also the switch in the List section: the same setting.
  notifications: boolean;
  numberValue: number | null;
  // Where the company has an office, to which the person may add.
  offices: readonly { value: string; label: string }[];
  opened: string;
  page: string;
  paletteLast: string;
  paletteOpen: boolean;
  picked: boolean;
  pinCode: string;
  pinned: boolean;
  place: string;
  plan: string;
  preferences: readonly string[];
  priceRange: readonly [number, number];
  promptDraft: string;
  promptModel: string;
  query: string;
  question: readonly string[];
  // The toasts the queue shows in turn.
  queued: readonly Omit<QueuedToast, "action">[];
  reminderDays: readonly string[];
  reminderTime: string | undefined;
  results: number;
  revealed: boolean;
  room: string | undefined;
  saved: boolean;
  scheduleAt: string;
  search: string;
  secret: string;
  selectedTableRows: readonly string[];
  sharing: boolean;
  shellDrawer: boolean;
  shellPlace: string;
  shellSize: AppShellSizeClass;
  shirt: string | undefined;
  sortableOrder: readonly string[];
  startDate: string | undefined;
  stay: DateRange;
  submitted: string;
  tablePage: number;
  tags: readonly string[];
  theme: string | undefined;
  thinking: boolean;
  timeZone: string | undefined;
  toast: boolean;
  toastTone: ToastTone;
  toolbarWrap: boolean;
  tourOpen: boolean;
  tourStep: number;
  view: string;
  volume: number;
  wizardName: string;
  wizardStep: number;
  // keep-sorted end
};

export const { ui, el, show, bind, screen } = builder<DesignState>();

/** The callback of a control that shows a value it does not take changes to. */
export const keep = () => undefined;

/** The callback of a toggle, which flips its slot. */
export const toggle =
  (key: "liked" | "saved" | "pinned" | "revealed" | "picked") => (state: DesignState) => ({
    [key]: !state[key],
  });

/** A labelled row of examples. */
export const row = (label: string, ...children: Child<DesignState>[]) =>
  el(
    "div",
    { class: "flex flex-wrap items-center gap-3" },
    ui.Text({ variant: "detail", tone: "secondary", as: "span", class: "w-24 shrink-0" }, label),
    ...children,
  );

/** `backgroundBase` becomes `background-base`, as in the names of the CSS variables. */
export const kebab = (name: string) =>
  name.replace(/[A-Z0-9]+/g, (match) => `-${match.toLowerCase()}`);
