import React, { useMemo } from "react";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import { MdxAudioProvider } from "./MdxAudioContext";
import { RhythmPlayer } from "./RhythmPlayer";
import { BjorklundStepper } from "./BjorklundStepper";
import {
  PolyrhythmPlayer,
  type PolyrhythmChannelInput,
} from "./PolyrhythmPlayer";

interface MdastNode {
  type: string;
  value?: string;
  depth?: number;
  ordered?: boolean;
  url?: string;
  alt?: string;
  lang?: string;
  name?: string;
  attributes?: Array<{
    type: string;
    name?: string;
    value?: unknown;
  }>;
  children?: MdastNode[];
}

const mdxProcessor = unified().use(remarkParse).use(remarkGfm).use(remarkMdx);

export function parseMdxAst(source: string): MdastNode {
  try {
    return mdxProcessor.parse(source) as unknown as MdastNode;
  } catch {
    // Fallback to plain GFM markdown if a draft has incomplete JSX tags while typing
    return unified().use(remarkParse).use(remarkGfm).parse(source) as unknown as MdastNode;
  }
}

export function isSafeUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (trimmed.startsWith("#")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

// Strictly parse literal JSX attribute values (strings, numbers, booleans, JSON) — never eval JS!
export function extractSafeJsxProps(
  attributes?: MdastNode["attributes"]
): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  if (!Array.isArray(attributes)) return props;

  for (const attr of attributes) {
    if (attr.type !== "mdxJsxAttribute" || !attr.name) continue;
    const raw = attr.value;

    // Boolean shorthand: <RhythmPlayer showIntervals />
    if (raw === null || raw === undefined) {
      props[attr.name] = true;
      continue;
    }

    if (typeof raw === "string") {
      props[attr.name] = raw;
      continue;
    }

    if (typeof raw === "object") {
      const exprObj = raw as { type?: unknown; value?: unknown };
      if (
        exprObj.type === "mdxJsxAttributeValueExpression" &&
        typeof exprObj.value === "string"
      ) {
        const expr = exprObj.value.trim();
        if (expr === "true") {
          props[attr.name] = true;
        } else if (expr === "false") {
          props[attr.name] = false;
        } else if (/^-?\d+(?:\.\d+)?$/.test(expr)) {
          props[attr.name] = Number(expr);
        } else {
          // Allow strict JSON literals (e.g. arrays/objects/quoted strings) only
          try {
            props[attr.name] = JSON.parse(expr);
          } catch {
            // Ignore arbitrary JS expressions for XSS safety
          }
        }
      }
    }
  }

  return props;
}

function asNumber(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function asString(v: unknown): string | undefined {
  return typeof v === "string" ? v : undefined;
}

function asBoolean(v: unknown): boolean | undefined {
  if (typeof v === "boolean") return v;
  if (v === "true") return true;
  if (v === "false") return false;
  return undefined;
}

function renderNode(node: MdastNode, key: React.Key): React.ReactNode {
  const renderChildren = () =>
    node.children?.map((child, idx) => renderNode(child, `${key}-${idx}`));

  switch (node.type) {
    case "root":
      return <>{renderChildren()}</>;

    case "heading": {
      const depth = node.depth ?? 2;
      if (depth === 1) {
        return (
          <h1 key={key} className="mt-8 mb-4 text-3xl font-bold text-white">
            {renderChildren()}
          </h1>
        );
      }
      if (depth === 2) {
        return (
          <h2
            key={key}
            className="mt-10 mb-3 border-b border-zinc-800 pb-2 text-2xl font-semibold text-white"
          >
            {renderChildren()}
          </h2>
        );
      }
      if (depth === 3) {
        return (
          <h3 key={key} className="mt-6 mb-2 text-lg font-semibold text-zinc-100">
            {renderChildren()}
          </h3>
        );
      }
      return (
        <h4 key={key} className="mt-4 mb-2 text-base font-semibold text-zinc-200">
          {renderChildren()}
        </h4>
      );
    }

    case "paragraph":
      return (
        <p key={key} className="my-4 leading-7 text-zinc-300">
          {renderChildren()}
        </p>
      );

    case "text":
      return <React.Fragment key={key}>{node.value}</React.Fragment>;

    case "strong":
      return (
        <strong key={key} className="font-semibold text-white">
          {renderChildren()}
        </strong>
      );

    case "emphasis":
      return (
        <em key={key} className="italic text-zinc-200">
          {renderChildren()}
        </em>
      );

    case "delete":
      return (
        <del key={key} className="line-through text-zinc-500">
          {renderChildren()}
        </del>
      );

    case "inlineCode":
      return (
        <code
          key={key}
          className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[0.9em] text-red-300"
        >
          {node.value}
        </code>
      );

    case "code":
      return (
        <pre
          key={key}
          className="my-4 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-200"
        >
          <code>{node.value}</code>
        </pre>
      );

    case "blockquote":
      return (
        <blockquote
          key={key}
          className="my-4 border-l-4 border-[#cc2c11] bg-zinc-950/70 py-2 pl-4 pr-3 text-zinc-300 italic"
        >
          {renderChildren()}
        </blockquote>
      );

    case "list":
      return node.ordered ? (
        <ol key={key} className="my-4 list-decimal space-y-1.5 pl-6 text-zinc-300">
          {renderChildren()}
        </ol>
      ) : (
        <ul key={key} className="my-4 list-disc space-y-1.5 pl-6 text-zinc-300">
          {renderChildren()}
        </ul>
      );

    case "listItem":
      return (
        <li key={key} className="leading-7">
          {renderChildren()}
        </li>
      );

    case "thematicBreak":
      return <hr key={key} className="my-8 border-zinc-800" />;

    case "link": {
      if (!isSafeUrl(node.url)) {
        return <span key={key}>{renderChildren()}</span>;
      }
      const isExternal = /^https?:\/\//.test(node.url!);
      return (
        <a
          key={key}
          href={node.url}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          className="text-red-400 underline decoration-red-400/40 hover:text-red-300"
        >
          {renderChildren()}
        </a>
      );
    }

    case "image": {
      if (!isSafeUrl(node.url)) return null;
      return (
        <img
          key={key}
          src={node.url}
          alt={node.alt || ""}
          className="my-6 max-w-full rounded-lg border border-zinc-800"
        />
      );
    }

    case "table":
      return (
        <div key={key} className="my-6 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <tbody>{renderChildren()}</tbody>
          </table>
        </div>
      );

    case "tableRow":
      return (
        <tr key={key} className="border-b border-zinc-800">
          {renderChildren()}
        </tr>
      );

    case "tableCell":
      return (
        <td key={key} className="px-3 py-2 text-zinc-300">
          {renderChildren()}
        </td>
      );

    case "mdxJsxFlowElement":
    case "mdxJsxTextElement": {
      const props = extractSafeJsxProps(node.attributes);

      if (node.name === "RhythmPlayer") {
        return (
          <RhythmPlayer
            key={key}
            pulses={asNumber(props.pulses)}
            steps={asNumber(props.steps)}
            offset={asNumber(props.offset)}
            pattern={asString(props.pattern)}
            bpm={asNumber(props.bpm)}
            sample={asString(props.sample)}
            label={asString(props.label)}
            subtitle={asString(props.subtitle)}
            showIntervals={asBoolean(props.showIntervals)}
            allowRotate={asBoolean(props.allowRotate)}
            size={asNumber(props.size)}
          />
        );
      }

      if (node.name === "BjorklundStepper") {
        return (
          <BjorklundStepper
            key={key}
            pulses={asNumber(props.pulses)}
            steps={asNumber(props.steps)}
            bpm={asNumber(props.bpm)}
            sample={asString(props.sample)}
          />
        );
      }

      if (node.name === "PolyrhythmPlayer") {
        let channels: PolyrhythmChannelInput[] = [];
        if (Array.isArray(props.channels)) {
          channels = props.channels as PolyrhythmChannelInput[];
        } else if (typeof props.channels === "string") {
          try {
            const parsed = JSON.parse(props.channels);
            if (Array.isArray(parsed)) channels = parsed;
          } catch {
            channels = [];
          }
        }
        return (
          <PolyrhythmPlayer
            key={key}
            channels={channels}
            bpm={asNumber(props.bpm)}
            label={asString(props.label)}
          />
        );
      }

      if (node.name === "RhythmRow") {
        return (
          <div
            key={key}
            className="my-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {renderChildren()}
          </div>
        );
      }

      if (node.name === "Callout") {
        const title = asString(props.title);
        return (
          <div
            key={key}
            className="my-6 rounded-xl border border-red-900/60 bg-red-950/20 p-4 text-sm text-zinc-200"
          >
            {title && (
              <p className="mb-1 font-semibold text-red-300">{title}</p>
            )}
            <div>{renderChildren()}</div>
          </div>
        );
      }

      // Unknown JSX tags are not rendered as raw HTML (XSS protection)
      return null;
    }

    // Never evaluate arbitrary MDX JS expressions or ESM imports
    case "mdxFlowExpression":
    case "mdxTextExpression":
    case "mdxjsEsm":
    case "html":
      return null;

    default:
      return null;
  }
}

export function MdxRenderer({ content }: { content: string }) {
  const ast = useMemo(() => parseMdxAst(content), [content]);

  return (
    <MdxAudioProvider>
      <div className="mdx-content">{renderNode(ast, "root")}</div>
    </MdxAudioProvider>
  );
}
