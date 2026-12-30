/**
 * Announcements on React Native: `announceForAccessibility`, queued. Messages from one render
 * (several components reacting to the same change) are batched, duplicates dropped, and spoken
 * in order; on iOS a polite message waits for VoiceOver to finish speaking, and an assertive one
 * interrupts.
 */
import { AccessibilityInfo, Platform } from "react-native";

import { politenessOf, type Announce, type Politeness } from "./announce";

interface Pending {
  message: string;
  politeness: Politeness;
}

/** The pure part of the queue: what to say from a tick's messages, in order, once each. */
export const drainAnnouncements = (pending: readonly Pending[]): Pending[] => {
  // An assertive message drops the polite ones queued before it: they're out of date.
  const lastAssertive = pending.map((p) => p.politeness).lastIndexOf("assertive");
  const seen = new Set<string>();
  const out: Pending[] = [];
  pending.forEach((p, i) => {
    if (i < lastAssertive && p.politeness === "polite") {
      return;
    }
    if (seen.has(p.message)) {
      return;
    }
    seen.add(p.message);
    out.push(p);
  });
  return out;
};

const speak = ({ message, politeness }: Pending) => {
  if (Platform.OS === "ios") {
    AccessibilityInfo.announceForAccessibilityWithOptions(message, {
      queue: politeness === "polite",
    });
  } else {
    AccessibilityInfo.announceForAccessibility(message);
  }
};

let queue: Pending[] = [];
let scheduled = false;

/** Says `message` through the platform screen reader, queued (see the module comment). */
export const nativeAnnounce: Announce = (message, options) => {
  if (!message) {
    return;
  }
  queue.push({ message, politeness: politenessOf(options) });
  if (scheduled) {
    return;
  }
  scheduled = true;
  void Promise.resolve().then(() => {
    const batch = drainAnnouncements(queue);
    queue = [];
    scheduled = false;
    for (const p of batch) {
      speak(p);
    }
  });
};
