import { memo, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";

function CodeBlock({ children }) {
  const block = useRef(null);
  const [status, setStatus] = useState("Copy code");
  const language = children?.props?.className?.match(/language-([^ ]+)/)?.[1] || "code";
  async function copy() {
    try {
      await navigator.clipboard.writeText(block.current.textContent.replace(/\n$/, ""));
      setStatus("Copied");
    } catch {
      setStatus("Select code to copy");
    }
    setTimeout(() => setStatus("Copy code"), 2200);
  }
  return <div className="mb-code">
    <div><span>{language}</span><button type="button" onClick={copy}>{status}</button></div>
    <pre ref={block} tabIndex={0}>{children}</pre>
  </div>;
}

const plugins = [remarkGfm];
const highlight = [rehypeHighlight];
const components = {
  pre: CodeBlock,
  table: ({ children }) => <div className="mb-table" tabIndex={0}><table>{children}</table></div>,
  img: ({ alt }) => alt || null,
  a: ({ children, href }) => /^https?:\/\//i.test(href || "")
    ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : children
};

export default memo(function MentorMarkdown({ text }) {
  return <div className="mb-markdown">
    <Markdown remarkPlugins={plugins} rehypePlugins={highlight} components={components} skipHtml>{text}</Markdown>
  </div>;
});
