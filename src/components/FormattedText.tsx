import { Fragment } from 'react';
import { parseFormattedBlocks, parseInlineTokens } from '../lib/formatText';

interface FormattedTextProps {
  text: string | null | undefined;
  className?: string;
  emptyFallback?: string;
}

function renderInline(line: string, keyPrefix: string) {
  const tokens = parseInlineTokens(line);
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (token.type === 'bold') {
      return (
        <strong key={key} className="font-extrabold text-ink">
          {token.value}
        </strong>
      );
    }
    if (token.type === 'link') {
      return (
        <a
          key={key}
          href={token.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold text-primary underline underline-offset-4 break-words hover:text-primary-hover"
        >
          {token.label}
        </a>
      );
    }
    return <Fragment key={key}>{token.value}</Fragment>;
  });
}

/**
 * Renders user/admin-entered text safely as real paragraphs, bullet lists,
 * numbered lists, bold emphasis, and http/https links using pure React nodes.
 * No raw HTML is ever parsed or injected.
 */
export function FormattedText({
  text,
  className = '',
  emptyFallback,
}: FormattedTextProps) {
  const blocks = parseFormattedBlocks(text);

  if (blocks.length === 0) {
    if (!emptyFallback) return null;
    return <p className={className}>{emptyFallback}</p>;
  }

  return (
    <div className={`space-y-3 leading-relaxed text-ink ${className}`}>
      {blocks.map((block, blockIdx) => {
        if (block.type === 'ul') {
          return (
            <ul
              key={`ul-${blockIdx}`}
              className="list-disc space-y-1.5 pl-5 marker:text-primary"
            >
              {block.items.map((item, itemIdx) => (
                <li key={`ul-${blockIdx}-${itemIdx}`} className="pl-1">
                  {renderInline(item, `ul-${blockIdx}-${itemIdx}`)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol
              key={`ol-${blockIdx}`}
              className="list-decimal space-y-1.5 pl-5 marker:font-extrabold marker:text-primary"
            >
              {block.items.map((item, itemIdx) => (
                <li key={`ol-${blockIdx}-${itemIdx}`} className="pl-1">
                  {renderInline(item, `ol-${blockIdx}-${itemIdx}`)}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={`p-${blockIdx}`} className="break-words">
            {block.lines.map((line, lineIdx) => (
              <Fragment key={`p-${blockIdx}-${lineIdx}`}>
                {lineIdx > 0 && <br />}
                {renderInline(line, `p-${blockIdx}-${lineIdx}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
