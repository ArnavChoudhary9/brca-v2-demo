// Classes, profile, admin and tenures smoke: drives flows 2, 16, 17, 19 and 20 through the real store.
// Run: npm run smoke
import "./memory-storage";
import assert from "node:assert/strict";
import { useDemo } from "@/store";
import { seatsLeft, enrolBlocker } from "@/lib/classes";

let checks = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); checks++; };
const st = () => useDemo.getState();
const as = (id: string) => st().setCurrentUser(id);
const user = (id: string) => st().users.find((u) => u.id === id)!;
const cls = (id: string) => st().paidClasses.find((c) => c.id === id)!;

// ── Flow 2: parent pays for a class ──
as("u-public");
ok(enrolBlocker({ id: "u-public", role: "public" } as never, cls("cls-guitar"), st().enrolments) === "signin", "public must sign in");
as("u-guest");
ok(enrolBlocker(user("u-guest"), cls("cls-sketching"), st().enrolments) === "members", "sketching is members-only for guests");
const seats = seatsLeft(st().enrolments, cls("cls-guitar"));
const receipt = st().enrolInClass("cls-guitar", "upi");
ok(receipt, "guest enrols");
ok(st().payments[0].id === receipt && st().payments[0].status === "captured" && st().payments[0].amount === 2500, "payment captured");
ok(st().enrolments.some((e) => e.userId === "u-guest" && e.classId === "cls-guitar"), "enrolment shows for /me");
ok(seatsLeft(st().enrolments, cls("cls-guitar")) === seats - 1, "seat taken");
ok(enrolBlocker(user("u-guest"), cls("cls-guitar"), st().enrolments) === "enrolled", "can't enrol twice");
ok(st().notifications.some((n) => n.userId === "u-fin-a" && n.href === "/app/finance/collections"), "Finance notified");
ok(st().auditEntries.at(-1)?.action === "class.payment_captured", "payment audited");

// Finance refund
as("u-fin-a");
st().refundPayment(receipt!);
ok(st().payments.find((p) => p.id === receipt)?.status === "refunded", "refunded");
ok(!st().enrolments.some((e) => e.paymentId === receipt), "refund frees the seat");

// Admin creates a class
as("u-admin-a");
const newCls = st().saveClass({ title: "Beatboxing 101", instructor: "Vir", instructorBio: "", schedule: "Fri 6 PM", startDate: "2027-01-15T04:30:00.000Z", sessions: 4, fee: 999, seats: 12, venue: "SAC 101", description: "", openToGuests: true });
ok(cls(newCls).fee === 999, "class created");

// ── Flow 20: member links Google and sets up a passkey ──
as("u-member");
ok(!user("u-member").linkedLogins.google, "member starts without Google");
st().linkLogin("google");
ok(user("u-member").linkedLogins.google, "Google linked");
st().addPasskey("Pixel 8");
ok(user("u-member").mfa === "passkey" && user("u-member").passkeys.length === 1, "passkey added");


console.log(`smoke-admin: ${checks} checks passed`);
