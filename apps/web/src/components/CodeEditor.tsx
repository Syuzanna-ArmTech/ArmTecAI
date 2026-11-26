'use client';
import { useTranslations } from './LocaleProvider';
import { useEffect, useRef } from 'react';
import {
  Annotation,
  Compartment,
  EditorState,
  Transaction,
} from '@codemirror/state';
import {
  EditorView,
  lineNumbers,
  highlightActiveLine,
  keymap,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands';
import {
  bracketMatching,
  syntaxHighlighting,
  HighlightStyle,
} from '@codemirror/language';
import { tags } from '@lezer/highlight';
import {
  closeBrackets,
  closeBracketsKeymap,
  autocompletion,
} from '@codemirror/autocomplete';
import { javascript } from '@codemirror/lang-javascript';

const externalValueUpdate = Annotation.define<boolean>();
const armtecHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: '#aac7ff' },
  {
    tag: [tags.function(tags.variableName), tags.function(tags.propertyName)],
    color: '#7dd5ff',
  },
  { tag: [tags.number, tags.bool, tags.null], color: '#ffad92' },
  { tag: tags.string, color: '#ffd5be' },
  { tag: tags.comment, color: '#8ea5c8', fontStyle: 'italic' },
  { tag: tags.operator, color: '#bed2f7' },
  { tag: tags.variableName, color: '#e5ecff' },
  { tag: tags.punctuation, color: '#adc4e8' },
]);

export default function CodeEditor({
  value,
  onChange,
  label = 'JavaScript կոդի խմբագրիչ',
  onReady,
  wrapLines = false,
  preserveFocusedEdits = false,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  onReady?: () => void;
  wrapLines?: boolean;
  preserveFocusedEdits?: boolean;
}) {
  const { text, locale } = useTranslations();
  const accessibility = useRef(new Compartment());
  const accessibilityExtensions = () => [
    EditorView.contentAttributes.of({ 'aria-label': text(label) }),
    EditorState.phrases.of({
      Completions: text('Completions'),
      'Control character': text('Control character'),
      close: text('close'),
    }),
  ];
  const parent = useRef<HTMLDivElement>(null),
    editor = useRef<EditorView | null>(null),
    change = useRef(onChange),
    ready = useRef(onReady);
  useEffect(() => {
    change.current = onChange;
  }, [onChange]);
  useEffect(() => {
    ready.current = onReady;
  }, [onReady]);
  useEffect(() => {
    if (!parent.current) return;
    const view = new EditorView({
      parent: parent.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLine(),
          history(),
          bracketMatching(),
          closeBrackets(),
          autocompletion(),
          javascript(),
          syntaxHighlighting(armtecHighlight),
          wrapLines ? EditorView.lineWrapping : [],
          keymap.of([
            ...defaultKeymap,
            ...historyKeymap,
            ...closeBracketsKeymap,
            indentWithTab,
          ]),
          accessibility.current.of(accessibilityExtensions()),
          EditorView.theme(
            {
              '&': { backgroundColor: '#081D49', color: '#e5ecff' },
              '.cm-content': { caretColor: '#fff' },
              '.cm-gutters': {
                backgroundColor: '#102c5b',
                color: '#99b4df',
                border: 'none',
              },
              '.cm-activeLine': { backgroundColor: '#19386a' },
              '&.cm-focused .cm-cursor': { borderLeftColor: '#fff' },
            },
            { dark: true },
          ),
          EditorView.updateListener.of((update) => {
            if (
              update.docChanged &&
              update.transactions.some(
                (transaction) => !transaction.annotation(externalValueUpdate),
              )
            )
              change.current(update.state.doc.toString());
          }),
        ],
      }),
    });
    editor.current = view;
    ready.current?.();
    return () => {
      view.destroy();
      editor.current = null;
    };
    // External document updates are handled separately below.
  }, []);
  useEffect(() => {
    const view = editor.current;
    // A delayed demo-typing prop must not overwrite DOM input before CodeMirror
    // has flushed it. Normal task editors retain controlled external updates.
    if (preserveFocusedEdits && view?.hasFocus) return;
    if (view && view.state.doc.toString() !== value)
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
        annotations: [
          Transaction.addToHistory.of(false),
          externalValueUpdate.of(true),
        ],
      });
  }, [value, preserveFocusedEdits]);
  useEffect(() => {
    editor.current?.dispatch({
      effects: accessibility.current.reconfigure(accessibilityExtensions()),
    });
  }, [label, locale, text]);
  return <div ref={parent} />;
}
