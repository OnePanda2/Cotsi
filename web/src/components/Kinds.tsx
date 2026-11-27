import { BookOpen, BriefcaseBusiness, Lightbulb, type LucideIcon } from "lucide-react";

export type Kind = "topic" | "book" | "job";

/** One drawn icon and colour per kind of lesson, used everywhere a lesson appears. */
export const KIND: Record<Kind, { Icon: LucideIcon; label: string; start: string; to: string; line: string }> = {
  topic: { Icon: Lightbulb, label: "Topic", start: "Learn a topic", to: "/new/topic", line: "The few ideas that unlock it, one at a time." },
  book: { Icon: BookOpen, label: "Book", start: "Understand a book", to: "/new/book", line: "Every chapter, simply explained." },
  job: { Icon: BriefcaseBusiness, label: "Job path", start: "Get job-ready", to: "/job", line: "A syllabus for a role that's rising." },
};

export function KindIcon({ kind, size = 20 }: { kind: Kind; size?: number }) {
  const { Icon } = KIND[kind];
  return (
    <span className={`kind-icon k-${kind}`} aria-hidden="true">
      <Icon size={size} strokeWidth={1.9} />
    </span>
  );
}
