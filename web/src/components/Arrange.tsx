import { ArrowDown, ArrowUp, Pencil, Pin, PinOff, Star, StarOff, Trash2 } from "lucide-react";
import { api } from "../api";
import { useMe } from "../App";
import type { Me, TrackSummary } from "../types";
import type { MoreItem } from "./MoreMenu";

/** The name the learner sees: their own name for it, or the original title. */
export function nameOf(t: { title: string; label?: string | null }): string {
  return t.label || t.title;
}

/** The side panel's order: the priority lesson, then the pinned ones in their order, then the rest (latest first). */
export function arranged(me: Me | null): { list: TrackSummary[]; pinnedCount: number } {
  const all = me?.tracks ?? [];
  const byId = new Map(all.map((t) => [t.id, t]));
  const top = [me?.priority, ...(me?.pins ?? [])].filter((id): id is string => Boolean(id && byId.has(id)));
  const set = new Set(top);
  return { list: [...top.map((id) => byId.get(id)!), ...all.filter((t) => !set.has(t.id))], pinnedCount: top.length };
}

export type ArrangeAction = "prioritize" | "unprioritize" | "pin" | "unpin" | "up" | "down";

export function useArrange() {
  const { reload } = useMe();
  return {
    act: async (id: string, action: ArrangeAction) => {
      await api("POST", `/tracks/${id}/arrange`, { action });
      await reload();
    },
    rename: async (id: string, name: string) => {
      await api("PUT", `/tracks/${id}/name`, { name });
      await reload();
    },
  };
}

/** The lesson's ⋯ menu: priority, pin, order (pinned only), rename, delete. */
export function arrangeItems(
  me: Me | null,
  t: { id: string },
  act: (id: string, action: ArrangeAction) => void,
  extra: { onRename?: () => void; onDelete: () => void; more?: MoreItem[] },
): MoreItem[] {
  const isPriority = me?.priority === t.id;
  const pins = me?.pins ?? [];
  const at = pins.indexOf(t.id);
  const items: MoreItem[] = [
    isPriority
      ? { label: "Remove priority", icon: <StarOff size={16} aria-hidden="true" />, onClick: () => act(t.id, "unprioritize") }
      : { label: "Make this my priority", icon: <Star size={16} aria-hidden="true" />, onClick: () => act(t.id, "prioritize") },
  ];
  if (at >= 0 || isPriority) items.push({ label: "Unpin", icon: <PinOff size={16} aria-hidden="true" />, onClick: () => act(t.id, "unpin") });
  else items.push({ label: "Pin", icon: <Pin size={16} aria-hidden="true" />, onClick: () => act(t.id, "pin") });
  if (at > 0) items.push({ label: "Move up", icon: <ArrowUp size={16} aria-hidden="true" />, onClick: () => act(t.id, "up") });
  if (at >= 0 && at < pins.length - 1) items.push({ label: "Move down", icon: <ArrowDown size={16} aria-hidden="true" />, onClick: () => act(t.id, "down") });
  if (extra.onRename) items.push({ label: "Rename", icon: <Pencil size={16} aria-hidden="true" />, onClick: extra.onRename });
  items.push(...(extra.more ?? []));
  items.push({ label: "Delete", icon: <Trash2 size={16} aria-hidden="true" />, danger: true, onClick: extra.onDelete });
  return items;
}
