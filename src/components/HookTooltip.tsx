import { useEffect, useState, type RefObject } from "react";
import { HOOK_GLOSSARY } from "../data/hookGlossary";

type ActiveTooltip = {
  title: string;
  explain: string;
  x: number;
  y: number;
};

/**
 * Enhances `<mark>` and `[data-hook-explain]` elements inside a chapter sheet
 * so hovering or focusing any mnemonic hook shows its full expansion.
 */
export default function HookTooltip({
  containerRef,
  chapterId,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  chapterId: string;
}) {
  const [tip, setTip] = useState<ActiveTooltip | null>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    setTip(null);

    // Tag known hooks on <mark> / <li> / [data-hook-explain]
    root.querySelectorAll<HTMLElement>("mark, [data-hook-explain]").forEach((el) => {
      if (el.dataset.hookExplain) {
        el.classList.add("hook-badge");
        if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
        return;
      }
      const txt = (el.textContent || "").trim();
      const parentTxt = (el.parentElement?.textContent || "").trim();
      const match = HOOK_GLOSSARY.find(
        (h) =>
          txt.toUpperCase().includes(h.key.toUpperCase()) ||
          (txt.toLowerCase().startsWith("hook") &&
            parentTxt.toUpperCase().includes(h.key.toUpperCase())),
      );
      if (match) {
        el.dataset.hookTitle = match.title;
        el.dataset.hookExplain = match.explain;
        el.classList.add("hook-badge");
        if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
      }
    });

    const showFor = (target: HTMLElement) => {
      const explain = target.dataset.hookExplain;
      if (!explain) return;
      const title =
        target.dataset.hookTitle || (target.textContent || "Memory Hook").trim();
      const rect = target.getBoundingClientRect();
      setTip({
        title,
        explain,
        x: Math.min(window.innerWidth - 170, Math.max(170, rect.left + rect.width / 2)),
        y: rect.top > 130 ? rect.top - 8 : rect.bottom + 8,
      });
    };

    const onOver = (e: Event) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-hook-explain]",
      );
      if (target) showFor(target);
    };

    const onOut = (e: Event) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-hook-explain]",
      );
      if (target) setTip(null);
    };

    root.addEventListener("mouseover", onOver);
    root.addEventListener("focusin", onOver);
    root.addEventListener("mouseout", onOut);
    root.addEventListener("focusout", onOut);

    return () => {
      root.removeEventListener("mouseover", onOver);
      root.removeEventListener("focusin", onOver);
      root.removeEventListener("mouseout", onOut);
      root.removeEventListener("focusout", onOut);
    };
  }, [containerRef, chapterId]);

  if (!tip) return null;

  return (
    <div
      role="tooltip"
      className="fixed z-50 w-80 max-w-[90vw] -translate-x-1/2 -translate-y-full rounded-xl border-2 border-amber-400 bg-slate-900 px-3.5 py-2.5 text-left text-xs text-white shadow-xl pointer-events-none"
      style={{ left: tip.x, top: tip.y }}
    >
      <div className="font-bold text-amber-300">💡 {tip.title}</div>
      <div className="mt-1 leading-relaxed text-stone-100">{tip.explain}</div>
    </div>
  );
}
