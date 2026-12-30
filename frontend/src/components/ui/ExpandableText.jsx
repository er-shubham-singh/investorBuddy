"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

/**
 * Collapses long paragraphs cleanly with a "View more / Show less" button
 * (especially helpful on mobile so startup detail pages stay scannable).
 */
export default function ExpandableText({
  text = "",
  mobileLines = 3,
  minChars = 160,
  desktopClamp = false,
  className = "",
  buttonClassName = "text-[#1d5744]",
}) {
  const [expanded, setExpanded] = useState(false);
  const clean = String(text || "").trim();
  if (!clean) return null;

  const isLong = clean.length > minChars || clean.split("\n").length > 3;

  const clampClass =
    mobileLines === 2
      ? desktopClamp
        ? "line-clamp-2"
        : "line-clamp-2 md:line-clamp-none"
      : mobileLines === 4
        ? desktopClamp
          ? "line-clamp-4"
          : "line-clamp-4 md:line-clamp-none"
        : desktopClamp
          ? "line-clamp-3"
          : "line-clamp-3 md:line-clamp-none";

  return (
    <div>
      <p
        className={`whitespace-pre-line break-words [overflow-wrap:anywhere] ${className} ${
          isLong && !expanded ? clampClass : ""
        }`}
      >
        {clean}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={`mt-2 inline-flex items-center gap-1 text-xs font-semibold hover:underline ${buttonClassName} ${
            desktopClamp ? "" : "md:hidden"
          }`}
        >
          {expanded ? (
            <>
              Show less <ChevronUp size={13} />
            </>
          ) : (
            <>
              View more <ChevronDown size={13} />
            </>
          )}
        </button>
      )}
    </div>
  );
}
