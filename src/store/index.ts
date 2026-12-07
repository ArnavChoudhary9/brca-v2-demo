"use client";

// Demo store: seeded from fixtures, persisted to localStorage, shared by every role.
// Every mutating action goes through `emit()`, which advances the demo clock and writes an
// audit entry (and, where relevant, notifications), so other roles see the effects.

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { toast } from "sonner";
import { createSeed, PUBLIC_USER_ID, type DemoData } from "@/mock";
import { demoNow } from "@/lib/clock";
import type { AuditEntry, BillApproval, Channel, Condition, Config, Holder, ID, Notification, NotificationKind, ResultEntry, Role, User } from "@/types";
import * as wf from "./workflow";
import * as money from "./money";
import * as inv from "./inventory";
import * as adm from "./admin";
import * as col from "./collab";

/** Bump whenever fixtures change so stale localStorage is replaced. */
export const FIXTURE_VERSION = 5;
const STORAGE_KEY = "brca-demo";

export interface AuditInput {
  action: string;
  resourceType: string;
  resourceId: ID;
  summary: string;
  before?: string;
  after?: string;
}

export interface NotifyInput {
  userIds: ID[];
  kind: NotificationKind;
  title: string;
  body: string;
  href?: string;
}

interface Meta {
  currentUserId: ID;
  tick: number; // demo clock: each action advances 2 minutes
  seq: number; // id counter for new records
}

export interface DemoState extends DemoData, Meta {
  hydrated: boolean;

  // session
  setCurrentUser: (id: ID) => void;
  resetDemo: () => void;

  // notifications
  markNotificationRead: (id: ID) => void;
  markAllRead: () => void;

  // account
  linkLogin: (provider: "kerberos" | "google") => void;
  addPasskey: (label: string) => void;

  // approvals workflow (see ./workflow.ts for the lifecycle table)
  saveCompetition: (clubId: ID, input: wf.CompInput, submit: boolean, compId?: ID) => ID;
  submitResults: (compId: ID, entries: ResultEntry[]) => ID | null;
  cancelCompetition: (compId: ID, reason: string, weights: Record<ID, number>, submit: boolean) => ID | null;
  saveAllocation: (clubId: ID, weights: Record<ID, number>, submit: boolean, subId?: ID) => ID;
  withdrawSubmission: (id: ID) => void;
  resubmit: (id: ID) => void;
  decide: (id: ID, action: "approve" | "reject" | "return", reason?: string) => void;
  override: (id: ID, reason: string) => void;

  // money (see ./money.ts)
  saveBill: (input: money.BillInput, submit: boolean, billId?: ID) => ID;
  decideBill: (id: ID, action: BillApproval["action"], note?: string) => void;
  initiateRelease: (id: ID) => void;
  confirmRelease: (id: ID) => string | null;
  recordUtr: (id: ID, utr: string) => void;
  commentBill: (id: ID, text: string) => void;
  proposeBudget: (clubId: ID, allocated: number, reason: string) => ID;

  // inventory (see ./inventory.ts)
  requestBorrow: (itemId: ID, purpose: string, dueAt: string) => ID | null;
  decideBorrow: (id: ID, approve: boolean, reason?: string) => void;
  handOver: (id: ID, condition: Condition) => void;
  returnItem: (id: ID, condition: Condition, note: string) => void;
  moveItem: (itemId: ID, holder: Holder, place: string, note: string) => void;
  setCondition: (itemId: ID, condition: Condition, note: string) => void;
  startStockCheck: (label: string) => ID;
  markStock: (checkId: ID, itemId: ID, mark: "present" | "missing" | "mismatch" | null) => void;
  completeStockCheck: (checkId: ID) => void;
  requestWriteoff: (itemId: ID, reason: string) => ID | null;

  // classes, admin, tenures (see ./admin.ts)
  enrolInClass: (classId: ID, method: "upi" | "card") => ID | null;
  refundPayment: (paymentId: ID) => void;
  saveClass: (input: adm.ClassInput, id?: ID) => ID;
  assignRole: (a: adm.AssignInput) => ID;
  endAssignment: (id: ID) => void;
  updateConfig: (c: Config) => void;
  setupTenure: (tenureId: ID) => void;
  planHandover: (nextTenureId: ID, picks: adm.HolderPick[]) => void;
  closeTenure: (tenureId: ID) => void;
  correctResult: (compId: ID, entries: ResultEntry[], reason: string) => boolean;
  sealBlock: () => void;

  // notes, rooms, notification prefs (see ./collab.ts)
  setPref: (kind: NotificationKind, channel: Channel, on: boolean) => void;
  saveNote: (input: col.NoteInput, id?: ID) => ID;
  togglePin: (id: ID) => void;
  deleteNote: (id: ID) => void;
  openRoom: (title: string, memberIds: ID[], firstMessage: string) => ID;
  joinRoom: (id: ID) => void;
  addRoomMembers: (id: ID, userIds: ID[]) => void;
  postRoomMessage: (id: ID, text: string) => void;
  closeRoom: (id: ID, resolution: string) => void;
}

function seedState(): DemoData & Meta {
  return { ...createSeed(), currentUserId: PUBLIC_USER_ID, tick: 0, seq: 1 };
}

/** Advance the demo clock, write an audit entry and notifications. Call inside `set` with the draft. */
export function emit(
  s: DemoState,
  audit: AuditInput | null,
  notify: NotifyInput[] = [],
) : string {
  s.tick += 1;
  const at = new Date(demoNow(s.tick)).toISOString();
  const actor = s.users.find((u) => u.id === s.currentUserId);
  if (audit) {
    const open = s.logBlocks[s.logBlocks.length - 1];
    const entry: AuditEntry = {
      id: `aud-${open.no}-${open.entryCount + 1}-${s.seq++}`,
      at,
      actorId: s.currentUserId,
      role: (actor?.role ?? "public") as Role,
      blockNo: open.no,
      ...audit,
    };
    s.auditEntries.push(entry);
    open.entryCount += 1;
  }
  for (const n of notify) {
    for (const userId of n.userIds) {
      const note: Notification = {
        id: `n-new-${s.seq++}`,
        userId,
        kind: n.kind,
        title: n.title,
        body: n.body,
        href: n.href,
        at,
        read: false,
      };
      s.notifications.unshift(note);
    }
  }
  return at;
}

export const useDemo = create<DemoState>()(
  persist(
    immer((set, get) => {
      void get;

      return {
        ...seedState(),
        hydrated: false,

        setCurrentUser: (id) =>
          set((s) => {
            s.currentUserId = id;
          }),

        resetDemo: () => {
          set((s) => {
            Object.assign(s, seedState());
          });
          toast.success("Demo data reset", { description: "All fixtures restored. You are now a public visitor." });
        },

        markNotificationRead: (id) =>
          set((s) => {
            const n = s.notifications.find((x) => x.id === id);
            if (n) n.read = true;
          }),

        markAllRead: () =>
          set((s) => {
            for (const n of s.notifications) if (n.userId === s.currentUserId) n.read = true;
          }),

        linkLogin: (provider) => {
          set((s) => {
            const u = s.users.find((x) => x.id === s.currentUserId);
            if (!u) return;
            u.linkedLogins[provider] = true;
            emit(
              s,
              {
                action: "account.link",
                resourceType: "user",
                resourceId: u.id,
                summary: `Linked ${provider === "google" ? "Google" : "Kerberos"} login`,
              },
              [
                {
                  userIds: [u.id],
                  kind: "security",
                  title: `${provider === "google" ? "Google" : "Kerberos"} login linked`,
                  body: "You can now sign in with either account.",
                  href: "/me",
                },
              ],
            );
          });
          toast.success(`${provider === "google" ? "Google" : "Kerberos"} account linked`);
        },

        saveCompetition: (clubId, input, submit, compId) => {
          let id = "";
          set((s) => {
            id = wf.saveCompetition(s, clubId, input, submit, compId);
          });
          return id;
        },
        submitResults: (compId, entries) => {
          let id: ID | null = null;
          set((s) => {
            id = wf.submitResults(s, compId, entries);
          });
          return id;
        },
        cancelCompetition: (compId, reason, weights, submit) => {
          let id: ID | null = null;
          set((s) => {
            id = wf.cancelCompetition(s, compId, reason, weights, submit);
          });
          return id;
        },
        saveAllocation: (clubId, weights, submit, subId) => {
          let id = "";
          set((s) => {
            id = wf.saveAllocation(s, clubId, weights, submit, subId);
          });
          return id;
        },
        withdrawSubmission: (id) => set((s) => wf.withdrawSubmission(s, id)),
        resubmit: (id) => set((s) => wf.resubmit(s, id)),
        decide: (id, action, reason) => set((s) => wf.decide(s, id, action, reason)),
        override: (id, reason) => set((s) => wf.override(s, id, reason)),

        saveBill: (input, submit, billId) => {
          let id = "";
          set((s) => {
            id = money.saveBill(s, input, submit, billId);
          });
          return id;
        },
        decideBill: (id, action, note) => set((s) => money.decideBill(s, id, action, note)),
        initiateRelease: (id) => set((s) => money.initiateRelease(s, id)),
        confirmRelease: (id) => {
          let err: string | null = null;
          set((s) => {
            err = money.confirmRelease(s, id);
          });
          return err;
        },
        recordUtr: (id, utr) => set((s) => money.recordUtr(s, id, utr)),
        commentBill: (id, text) => set((s) => money.commentBill(s, id, text)),
        proposeBudget: (clubId, allocated, reason) => {
          let id = "";
          set((s) => {
            id = money.proposeBudget(s, clubId, allocated, reason);
          });
          return id;
        },

        requestBorrow: (itemId, purpose, dueAt) => {
          let id: ID | null = null;
          set((s) => {
            id = inv.requestBorrow(s, itemId, purpose, dueAt);
          });
          return id;
        },
        decideBorrow: (id, approve, reason) => set((s) => inv.decideBorrow(s, id, approve, reason)),
        handOver: (id, condition) => set((s) => inv.handOver(s, id, condition)),
        returnItem: (id, condition, note) => set((s) => inv.returnItem(s, id, condition, note)),
        moveItem: (itemId, holder, place, note) => set((s) => inv.moveItem(s, itemId, holder, place, note)),
        setCondition: (itemId, condition, note) => set((s) => inv.setCondition(s, itemId, condition, note)),
        startStockCheck: (label) => {
          let id = "";
          set((s) => {
            id = inv.startStockCheck(s, label);
          });
          return id;
        },
        markStock: (checkId, itemId, mark) => set((s) => inv.markStock(s, checkId, itemId, mark)),
        completeStockCheck: (checkId) => set((s) => inv.completeStockCheck(s, checkId)),
        requestWriteoff: (itemId, reason) => {
          let id: ID | null = null;
          set((s) => {
            id = inv.requestWriteoff(s, itemId, reason);
          });
          return id;
        },

        enrolInClass: (classId, method) => {
          let id: ID | null = null;
          set((s) => {
            id = adm.enrolInClass(s, classId, method);
          });
          return id;
        },
        refundPayment: (id) => set((s) => adm.refundPayment(s, id)),
        saveClass: (input, id) => {
          let out = "";
          set((s) => {
            out = adm.saveClass(s, input, id);
          });
          return out;
        },
        assignRole: (a) => {
          let out = "";
          set((s) => {
            out = adm.assignRole(s, a);
          });
          return out;
        },
        endAssignment: (id) => set((s) => adm.endAssignment(s, id)),
        updateConfig: (c) => set((s) => adm.updateConfig(s, c)),
        setupTenure: (id) => set((s) => adm.setupTenure(s, id)),
        planHandover: (id, picks) => set((s) => adm.planHandover(s, id, picks)),
        closeTenure: (id) => set((s) => adm.closeTenure(s, id)),
        correctResult: (compId, entries, reason) => {
          let ok = false;
          set((s) => {
            ok = adm.correctResult(s, compId, entries, reason);
          });
          return ok;
        },

        sealBlock: () => set((s) => adm.sealBlock(s)),

        setPref: (kind, channel, on) => set((s) => col.setPref(s, kind, channel, on)),
        saveNote: (input, id) => {
          let out = "";
          set((s) => {
            out = col.saveNote(s, input, id);
          });
          return out;
        },
        togglePin: (id) => set((s) => col.togglePin(s, id)),
        deleteNote: (id) => set((s) => col.deleteNote(s, id)),
        openRoom: (title, memberIds, firstMessage) => {
          let out = "";
          set((s) => {
            out = col.openRoom(s, title, memberIds, firstMessage);
          });
          return out;
        },
        joinRoom: (id) => set((s) => col.joinRoom(s, id)),
        addRoomMembers: (id, userIds) => set((s) => col.addRoomMembers(s, id, userIds)),
        postRoomMessage: (id, text) => set((s) => col.postRoomMessage(s, id, text)),
        closeRoom: (id, resolution) => set((s) => col.closeRoom(s, id, resolution)),

        addPasskey: (label) => {
          set((s) => {
            const u = s.users.find((x) => x.id === s.currentUserId);
            if (!u) return;
            const at = emit(
              s,
              { action: "mfa.passkey_add", resourceType: "user", resourceId: u.id, summary: `Added passkey "${label}"` },
              [
                {
                  userIds: [u.id],
                  kind: "security",
                  title: "Passkey added",
                  body: `"${label}" can now be used to sign in.`,
                  href: "/me",
                },
              ],
            );
            u.passkeys.push({ id: `pk-${s.seq++}`, label, addedAt: at });
            u.mfa = "passkey";
          });
          toast.success("Passkey set up", { description: "You'll be asked for it on sensitive actions." });
        },
      };
    }),
    {
      name: STORAGE_KEY,
      version: FIXTURE_VERSION,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { hydrated, ...rest } = s;
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== "function"));
      },
      // Any version mismatch: throw away the old copy and start from fresh fixtures.
      migrate: () => seedState() as unknown as DemoState,
    },
  ),
);

// ───────────────────────── Selectors ─────────────────────────

export const PUBLIC_VISITOR: User = {
  id: PUBLIC_USER_ID,
  name: "Public visitor",
  role: "public",
  email: "",
  linkedLogins: { kerberos: false, google: false },
  mfa: "none",
  passkeys: [],
};

export function useCurrentUser(): User {
  return useDemo((s) => s.users.find((u) => u.id === s.currentUserId)) ?? PUBLIC_VISITOR;
}

export function useNow(): number {
  return demoNow(useDemo((s) => s.tick));
}

export function useUnreadCount(): number {
  return useDemo((s) => s.notifications.filter((n) => n.userId === s.currentUserId && !n.read).length);
}

export function useHydrated(): boolean {
  return useDemo((s) => s.hydrated);
}
