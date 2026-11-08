import React from "react";

/**
 * Parses a plain text message and converts any valid http/https URLs
 * into clickable, safe <a> links with target="_blank" and rel="noopener noreferrer".
 * Also preserves line breaks.
 */
export function renderMessageWithLinks(text) {
  if (!text) return null;

  // Regex to detect URLs
  const urlRegex = /(https?:\/\/[^\s]+)/g;

  // Split lines first to handle newlines nicely
  const lines = text.split("\n");

  return lines.map((line, lineIdx) => {
    const parts = line.split(urlRegex);

    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, partIdx) => {
          if (part.match(urlRegex)) {
            // Trim any trailing punctuation like period or comma attached to the link
            let cleanUrl = part;
            let trailing = "";
            const trailingMatch = /[.,!?;:]$/.exec(cleanUrl);
            if (trailingMatch) {
              trailing = trailingMatch[0];
              cleanUrl = cleanUrl.slice(0, -1);
            }

            return (
              <React.Fragment key={partIdx}>
                <a
                  href={cleanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    color: "var(--accent, #14468f)",
                    textDecoration: "underline",
                    wordBreak: "break-all",
                    fontWeight: 600
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {cleanUrl}
                </a>
                {trailing}
              </React.Fragment>
            );
          }
          return part;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}
