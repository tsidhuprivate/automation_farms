// The typing area on hivemind's right page: plain text, with Markdown formatted as you type.
// The Markdown symbols show only on the line you are typing on. Nothing is saved.
import { EditorState } from '@codemirror/state';
import { EditorView, ViewPlugin, Decoration, WidgetType, keymap } from '@codemirror/view';
import { Language, defineLanguageFacet, syntaxTree } from '@codemirror/language';
import { history, historyKeymap, defaultKeymap } from '@codemirror/commands';
import { parser, Strikethrough } from '@lezer/markdown';

// Left out: indenting is only indenting, HTML is only text, and a line of dashes is always
// a divider, never a heading made out of the line above it
const markdown = new Language(defineLanguageFacet(), parser.configure([
  Strikethrough,
  { remove: ['IndentedCode', 'HTMLBlock', 'HTMLTag', 'SetextHeading', 'LinkReference'] },
]), [], 'markdown');

class Shape extends WidgetType {
  constructor(className, text) { super(); this.className = className; this.text = text; }
  eq(other) { return other.className === this.className && other.text === this.text; }
  toDOM() {
    const span = document.createElement('span');
    span.className = this.className;
    span.textContent = this.text;
    return span;
  }
  ignoreEvent() { return false; }
}
const mark = (name) => Decoration.mark({ class: `md-${name}` });
const line = (name) => Decoration.line({ class: `md-${name}` });
const shape = (name, text = '') => Decoration.replace({ widget: new Shape(name, text) });

const HIDDEN = Decoration.replace({}), SYMBOL = mark('symbol');
const BULLET = shape('md-bullet', '•'), DIVIDER = shape('md-divider');
const TEXT = {
  StrongEmphasis: mark('bold'), Emphasis: mark('italic'), Strikethrough: mark('strike'),
  InlineCode: mark('code'), Link: mark('link'), Autolink: mark('link'),
};
const LINES = { Blockquote: line('quote'), FencedCode: line('code') };
for (let n = 1; n <= 6; n++) LINES[`ATXHeading${n}`] = line(`h${n}`);
const SYMBOLS = new Set(['HeaderMark', 'EmphasisMark', 'StrikethroughMark', 'CodeMark', 'CodeInfo', 'LinkMark', 'LinkTitle', 'QuoteMark']);

function decorate(view) {
  const { state } = view, { doc } = state, found = [];
  const typingOn = (from, to) => view.hasFocus && state.selection.ranges.some((r) =>
    r.to >= doc.lineAt(from).from && r.from <= doc.lineAt(to).to);

  for (const { from, to } of view.visibleRanges) syntaxTree(state).iterate({ from, to, enter(node) {
    const { name } = node;
    if (node.from === node.to) return;
    if (TEXT[name]) found.push(TEXT[name].range(node.from, node.to));
    if (LINES[name]) {
      const last = doc.lineAt(Math.min(node.to, to)).number;
      for (let n = doc.lineAt(Math.max(node.from, from)).number; n <= last; n++) found.push(LINES[name].range(doc.line(n).from));
    }
    const typing = typingOn(node.from, node.to);
    // The address in [text](address), but not an address on its own
    const symbol = SYMBOLS.has(name) || (name === 'URL' && node.node.parent.name === 'Link');
    if (symbol && typing) found.push(SYMBOL.range(node.from, node.to));
    else if (symbol) {
      // Takes the space after # and > along
      const spaced = (name === 'HeaderMark' || name === 'QuoteMark') && doc.sliceString(node.to, node.to + 1) === ' ';
      found.push(HIDDEN.range(node.from, node.to + (spaced ? 1 : 0)));
    } else if (name === 'ListMark' && !typing && node.node.parent.parent.name === 'BulletList') found.push(BULLET.range(node.from, node.to));
    else if (name === 'HorizontalRule' && !typing) found.push(DIVIDER.range(node.from, node.to));
  } });
  return Decoration.set(found, true);
}

const formatting = ViewPlugin.fromClass(class {
  constructor(view) { this.decorations = decorate(view); }
  update(u) {
    if (u.docChanged || u.selectionSet || u.focusChanged || u.viewportChanged || syntaxTree(u.startState) !== syntaxTree(u.state))
      this.decorations = decorate(u.view);
  }
}, { decorations: (plugin) => plugin.decorations });

const page = document.getElementById('writing');
const view = new EditorView({
  parent: page,
  state: EditorState.create({ extensions: [
    markdown,
    formatting,
    history(),
    keymap.of([...defaultKeymap, ...historyKeymap]),
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({
      'aria-label': 'Notes', spellcheck: 'true', autocorrect: 'on', autocapitalize: 'sentences',
    }),
  ] }),
});

// With a mouse and keyboard you can type as soon as this page comes into view. On a phone,
// tap first. pages.js sends "arrive", and keeps the page inert while it is out of sight.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  page.addEventListener('arrive', () => view.focus());
  if (!page.inert) view.focus();                         // got here before this script loaded
}

// An on-screen keyboard covers the bottom of the page. End the typing area above it, so
// that the line you are typing on stays in sight.
const screen = window.visualViewport;
screen?.addEventListener('resize', () => {
  if (screen.scale > 1.01) return;                       // zoomed in, not a keyboard
  const keyboard = Math.max(0, document.documentElement.clientHeight - screen.height);
  document.documentElement.style.setProperty('--keyboard', `${keyboard}px`);
  if (!keyboard || !view.hasFocus) return;
  scrollTo(0, 0);                                        // iPhones push the header out of sight
  view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head) });
});
