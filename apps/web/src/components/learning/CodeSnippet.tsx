'use client';
import { useTranslations } from '../LocaleProvider';
import { javascriptLanguage } from '@codemirror/lang-javascript';
import { classHighlighter, highlightTree } from '@lezer/highlight';

export function CodeSnippet({
  code,
  label = 'JavaScript',
}: {
  code: string;
  label?: string;
}) {
  const { t, text } = useTranslations();
  const fragments: React.ReactNode[] = [];
  let position = 0;
  highlightTree(
    javascriptLanguage.parser.parse(code),
    classHighlighter,
    (from, to, classes) => {
      if (from > position) fragments.push(code.slice(position, from));
      fragments.push(
        <span className={classes} key={from}>
          {code.slice(from, to)}
        </span>,
      );
      position = to;
    },
  );
  if (position < code.length) fragments.push(code.slice(position));
  return (
    <div className="lesson-code">
      <div className="lesson-code-label">{text(label)}</div>
      <pre tabIndex={0} aria-label={label + t('CodeSnippet.001')}>
        <code>{fragments}</code>
      </pre>
    </div>
  );
}
