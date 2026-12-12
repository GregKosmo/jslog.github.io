/**
 * The code editor. Built into codemirror.js with "npm run build".
 */
import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { javascript, javascriptLanguage, scopeCompletionSource } from '@codemirror/lang-javascript';
import { bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState, Prec } from '@codemirror/state';
import { drawSelection, EditorView, keymap, placeholder } from '@codemirror/view';
import { classHighlighter } from '@lezer/highlight';

/**
 * The browser's globals. Captured before the app's script runs, so the app's
 * own variables and functions aren't suggested
 */
const browserGlobals = new Set(Object.getOwnPropertyNames(window));

const scopeCompletions = scopeCompletionSource(window);

/**
 * Suggests browser globals and the properties of objects, like "Math."
 */
function globalCompletions(context) {
    const result = scopeCompletions(context);
    const afterDot = context.matchBefore(/\.[\w$]*/);

    if(!result || afterDot) {
        return result;
    }

    return { ...result, options: result.options.filter(option => browserGlobals.has(option.label)) };
}

/**
 * Tab leaves auto-closed characters, the same as vscode
 */
function skipClosingCharacter(view) {
    const { main } = view.state.selection;
    const next = view.state.sliceDoc(main.head, main.head + 1);

    if(!main.empty || !/^[)\]'"`]$/.test(next)) {
        return false;
    }

    view.dispatch({ selection: { anchor: main.head + 1 } });
    return true;
}

/**
 * @param {HTMLElement} parent element to put the editor in
 * @param {{readOnly: boolean, onRun: function(): void}} options
 */
window.createEditor = function(parent, { readOnly, onRun }) {
    const darkTheme = new Compartment();

    const view = new EditorView({
        parent,
        state: EditorState.create({
            extensions: [
                //Has to take priority over the default "insert blank line" binding
                Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => { onRun(); return true; } }])),
                keymap.of([
                    { key: 'Tab', run: acceptCompletion },
                    { key: 'Tab', run: skipClosingCharacter },
                    ...closeBracketsKeymap,
                    ...completionKeymap,
                    ...historyKeymap,
                    indentWithTab,
                    ...defaultKeymap
                ]),
                history(),
                drawSelection(),
                indentOnInput(),
                bracketMatching(),
                closeBrackets(),
                autocompletion(),
                javascript(),
                javascriptLanguage.data.of({ autocomplete: globalCompletions }),
                syntaxHighlighting(classHighlighter),
                indentUnit.of('\t'),
                EditorState.tabSize.of(4),
                placeholder('Enter code here...'),
                EditorView.contentAttributes.of({ 'aria-label': 'Code' }),
                //Embedded snippets can't be edited, so wrap them to show everything
                readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false), EditorView.lineWrapping] : [],
                darkTheme.of([])
            ]
        })
    });

    return {
        getValue: () => view.state.doc.toString(),
        setValue: code => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } }),
        setDark: enabled => view.dispatch({ effects: darkTheme.reconfigure(EditorView.theme({}, { dark: enabled })) })
    };
};
