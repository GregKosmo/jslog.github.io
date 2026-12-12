/**
 * @type {HTMLTextAreaElement}
 */
var textarea = document.querySelector('#javascriptToRun');
/**
 * @type {HTMLPreElement}
 */
var output = document.querySelector('#javascriptOutput');
/**
 * @type {HTMLLinkElement}
 */
var darkMode = document.querySelector('#darkModeStylesheet');
/**
 * @type {HTMLInputElement}
 */
var darkModeCheckbox = document.querySelector('#darkModeCheckbox');
/**
 * @type {HTMLInputElement}
 */
var autoLogModeCheckbox = document.querySelector('#autoLogModeCheckbox');
/**
 * @type {HTMLInputElement}
 */
var booleanModeCheckbox = document.querySelector('#booleanModeCheckbox');
/**
 * @type {HTMLDivElement}
 */
var applicationMessage = document.querySelector('#applicationMessage');
/**
 * @type {HTMLTextAreaElement}
 */
var embedTextarea = document.querySelector('#embedTextarea');
/**
 * @type {HTMLIFrameElement}
 */
var embedIframe = document.querySelector('#embedIframe');
/**
 * @type {HTMLHtmlElement}
 */
var htmlInstance = document.querySelector('#html');
/**
 * @type {boolean}
 */
var autoLogMode;
/**
 * @type {boolean}
 */
var booleanMode;
/**
 * @type {boolean}
 */
var insertTextAllowed;

const urlParams = new URLSearchParams(window.location.search);
const COLOR_MODE_CACHE_KEY = 'colorMode';
const BOOLEAN_MODE_CACHE_KEY = 'booleanMode';
const AUTO_LOG_MODE_CACHE_KEY = 'autoLogMode';
const COLOR_MODE_DARK = 'dark';
const COLOR_MODE_LIGHT = 'light';
const TRUE_VALUE = 'true';
const FALSE_VALUE = 'false';
const TAB_KEY = 'Tab';
const LEFT_BRACKET = '{';
const RIGHT_BRACKET = '}';
const LEFT_PARENTHASES = '(';
const RIGHT_PARENTHASES = ')';
const LEFT_SQUARE_BRACKET = '[';
const RIGHT_SQUARE_BRACKET = ']';
const SINGLE_QUOTE = "'";
const DOUBLE_QUOTE = '"';
const ENTER = 'Enter';
const BACK_TICK = '`';
const MAX_LOGGED_ENTRIES = 100;

/**
 * Used to later determine how to auto-close each character
 * @type {Map<string, string>}
 */
const closingKeyMap = new Map()
    .set(LEFT_BRACKET, RIGHT_BRACKET)
    .set(LEFT_PARENTHASES, RIGHT_PARENTHASES)
    .set(LEFT_SQUARE_BRACKET, RIGHT_SQUARE_BRACKET)
    .set(SINGLE_QUOTE, SINGLE_QUOTE)
    .set(DOUBLE_QUOTE, DOUBLE_QUOTE)
    .set(BACK_TICK, BACK_TICK);

const CLOSING_CHARACTERS = Array.from(closingKeyMap.values());

/**
 * Hides the specified dialog by id
 * @param {string} dialogId 
 */
function hideDialog(dialogId) {
    /**
     * @type {HTMLDivElement}
     */
    var dialog = document.getElementById(dialogId);

    if(dialog !== undefined) {
        dialog.classList.remove('shown');
        dialog.classList.add('hidden');
    }

    htmlInstance.classList.remove('noScroll');
}

/**
 * Shows the specified dialog by id
 * @param {string} dialogId 
 */
function showDialog(dialogId) {
    /**
     * @type {HTMLDivElement}
     */
    var dialog = document.getElementById(dialogId);

    if(dialog !== undefined) {
        dialog.classList.remove('hidden');
        dialog.classList.add('shown');
    }

    htmlInstance.classList.add('noScroll');
}

/**
 * Displays the provided message in a global toast message
 * @param {string} message 
 */
function displayApplicationMessage(message) {
    applicationMessage.innerText = message;
    applicationMessage.classList.add('shown');

    setTimeout(() => {
        applicationMessage.classList.remove('shown');
    }, 3000)
}

/**
 * Empties all logged information in virtual console
 */
function resetConsole() {
    while (output.firstChild) {
        output.removeChild(output.firstChild);
    }
}

/**
 * Turns any logged value into readable text
 * @param {*} value
 * @param {number} depth how deeply nested the value is
 * @param {Set<object>} seen ancestors of the value, to detect circular references
 * @returns {string}
 */
function formatValue(value, depth = 0, seen = new Set()) {
    if(typeof value === 'string') {
        //Only quote strings inside other values, the same as the browser console
        return depth === 0 ? value : JSON.stringify(value);
    }
    if(typeof value === 'bigint') {
        return `${value}n`;
    }
    if(typeof value === 'function') {
        return `[Function ${value.name || 'anonymous'}]`;
    }
    if(value === null || typeof value !== 'object') {
        return String(value);
    }

    try {
        if(value instanceof Error) {
            return value.stack || String(value);
        }
        if(value instanceof Date || value instanceof RegExp || value instanceof Promise) {
            return String(value);
        }
        if(value instanceof Element) {
            return value.outerHTML;
        }
        if(seen.has(value)) {
            return '[Circular]';
        }

        const isArray = Array.isArray(value) || (ArrayBuffer.isView(value) && !(value instanceof DataView));
        if(depth > 4) {
            return isArray ? '[...]' : '{...}';
        }

        seen.add(value);
        const format = item => formatValue(item, depth + 1, seen);
        let entries;
        if(value instanceof Map) {
            entries = Array.from(value, ([key, item]) => `${format(key)} => ${format(item)}`);
        } else if(value instanceof Set || isArray) {
            entries = Array.from(value, format);
        } else {
            entries = Object.keys(value).map(key => `${key}: ${format(value[key])}`);
        }
        seen.delete(value);

        if(entries.length > MAX_LOGGED_ENTRIES) {
            const hidden = entries.length - MAX_LOGGED_ENTRIES;
            entries = entries.slice(0, MAX_LOGGED_ENTRIES).concat(`... ${hidden} more`);
        }

        const name = value.constructor && value.constructor.name;
        const prefix = name && name !== 'Object' && name !== 'Array' ? `${name} ` : '';
        const body = entries.join(', ');

        return isArray ? `${prefix}[${body}]` : `${prefix}{${body}}`;
    } catch(e) {
        //Some objects, like cross origin windows, can't be inspected
        return '[Object]';
    }
}

/**
 * Appends a line to the virtual console without touching what's already there
 * @param {string} text
 * @param {string} [className]
 */
function appendToConsole(text, className) {
    if(output.hasChildNodes()) {
        output.appendChild(document.createTextNode('\n'));
    }

    const line = document.createElement('span');
    line.textContent = text;
    if(className) {
        line.className = className;
    }
    output.appendChild(line);
}

/**
 * Adds provided values to virtual console
 * @param {...*} values
 */
function logToConsole(...values) {
    appendToConsole(values.map(value => formatValue(value)).join(' '));
}

/**
 * Logs the error stack trace to virtual console
 * @param {*} error usually an Error, but anything can be thrown
 */
function logError(error) {
    const text = error instanceof Error
        ? `${error.message}\n@${error.stack}`
        : formatValue(error);
    appendToConsole(text, 'error');
}

/**
 * The console which the user's code sees. Logging methods write to the virtual console,
 * everything else falls through to the browser console.
 */
const virtualConsole = Object.assign(Object.create(window.console), {
    log: logToConsole,
    info: logToConsole,
    debug: logToConsole,
    warn: logToConsole,
    error: (...values) => appendToConsole(values.map(value => formatValue(value)).join(' '), 'error')
});

/**
 * Runs the javascript provided in the textarea and outputs the result in the virtual console
 */
function runJavascript() {
    resetConsole();

    if(textarea.value) {
        let body = textarea.value;

        if(autoLogMode) {
            //Autolog mode automatically logs the result of the evaluated code
            body = `console.log(${body})`;
        } else if(booleanMode) {
            //Boolean mode automatically logs a truthy/falsy result of the evaluated code
            body = `console.log(${body} ? true : false)`;
        }

        //Catches both compile errors and runtime errors
        try {
            //The outer function provides the virtual console. The inner one contains
            //variable scope to each run, and lets the code declare its own "console"
            const createRunCode = new Function('console', `return function runCode() {\n${body}\n}`);
            createRunCode(virtualConsole)();
        } catch(e) {
            logError(e);
        }
    }
}

/**
 * Manages dark mode css and checkbox state
 * @param {boolean} enabled 
 */
function toggleDarkMode(enabled) {
    if(darkModeCheckbox.checked !== enabled) {
        darkModeCheckbox.checked = enabled;
    }

    darkMode.disabled = !enabled;
}

/**
 * Manages dark mode checkbox, global state, and url params
 * @param {boolean} enabled 
 */
function toggleBooleanMode(enabled) {
    if(booleanModeCheckbox.checked !== enabled) {
        booleanModeCheckbox.checked = enabled;
    }

    booleanMode = enabled;

    //Update url params so behavior is maintaned on refresh
    const params = new URLSearchParams(window.location.search);

    if(booleanMode) {
        params.set('boolean', 'true');
    } else {
        params.delete('boolean');
    }

    if(params.toString() === '') {
        window.history.replaceState(undefined, 'Js Log', window.location.pathname);
    } else {
        history.replaceState(undefined, 'Js Log', `?${params.toString()}`);
    }
}

/**
 * Manages auto log mode checkbox, global state, and url params
 * @param {boolean} enabled 
 */
function toggleAutoLogMode(enabled) {
    if(autoLogModeCheckbox.checked !== enabled) {
        autoLogModeCheckbox.checked = enabled;
    }

    autoLogMode = enabled;

    const params = new URLSearchParams(window.location.search);

    //Update url params so behavior is maintaned on refresh
    if(autoLogMode) {
        params.set('autoLog', 'true');
    } else {
        params.delete('autoLog');
    }

    if(params.toString() === '') {
        window.history.replaceState(undefined, 'Js Log', window.location.pathname);
    } else {
        history.replaceState(undefined, 'Js Log', `?${params.toString()}`);
    }
}

/**
 * Base64 encodes the code as UTF-8 and makes it safe to put in a url
 * @param {string} code
 */
function encodeCode(code) {
    const bytes = new TextEncoder().encode(code);
    const binary = Array.from(bytes, byte => String.fromCharCode(byte)).join('');
    return encodeURIComponent(btoa(binary));
}

/**
 * Reverses encodeCode, given the value of the "e" url param
 * @param {string} param
 */
function decodeCode(param) {
    //Some apps encode links a second time, or turn "%2B" into "+" which is then read as a space
    const base64 = (param.indexOf('%') === -1 ? param : decodeURIComponent(param)).replace(/ /g, '+');
    const binary = atob(base64);

    try {
        const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch(e) {
        //Links shared before UTF-8 support encoded one byte per character
        return binary;
    }
}

/**
 * Rudimentary "share" functionality which just base64 and uri encodes the code inside the textarea.
 */
async function share() {
    const urlValue = encodeCode(textarea.value);
    history.pushState(undefined, 'Js Log', `?e=${urlValue}${booleanMode ? '&boolean=true' : ''}${autoLogMode ? '&autoLog=true' : ''}`);

    try {
        //Attempt to use native share functionality for even more natural app feel. If it doesn't work, just copy to clipboard
        await navigator.share({
            title: 'Js Log',
            text: 'Check out my code on Js Log!',
            url: window.location.href
        })
    } catch(error) {
        if(!(error instanceof DOMException)) {
            writeToClipboard(window.location.href, 'URL Copied to Clipboard', 'Error Sharing Code Snippet');
        }
    }
}

/**
 * Attempt to copy the provided string to the user's clipboard
 * 
 * @param {string} string to copy to clipboard
 * @param {string} successMessage to show if clipboard copy works
 * @param {string} failMessage to show if clipboard copy doesn't work
 */
async function writeToClipboard(string, successMessage, failMessage) {
    try {
        await window.navigator.clipboard.writeText(string);
        displayApplicationMessage(successMessage);
    } catch(e) {
        displayApplicationMessage(failMessage);
    }
}

/**
 * Rudimentary "embed" functionality which just provides the user with an iframe set to the same url as a share
 * Sets embed url param so anything UI elements can be hidden
 */
function embed() {
    const urlValue = `${location.protocol}//${location.host}${location.pathname === '/' ? '' : location.pathname}?e=${encodeCode(textarea.value)}${booleanMode ? '&boolean=true' : ''}${autoLogMode ? '&autoLog=true' : ''}&embed=true`;
    
    embedTextarea.value = `<iframe src=${urlValue}></iframe>`;
    embedIframe.src = urlValue;
}

/**
 * When the user clicks the "Save" button in the options dialog. Allows them to set their preferences so the page load that way next time they visit
 */
function saveOptions() {
    try {
        window.localStorage.setItem(COLOR_MODE_CACHE_KEY, darkModeCheckbox.checked ? COLOR_MODE_DARK : COLOR_MODE_LIGHT);
        window.localStorage.setItem(AUTO_LOG_MODE_CACHE_KEY, autoLogModeCheckbox.checked ? TRUE_VALUE : FALSE_VALUE);
        window.localStorage.setItem(BOOLEAN_MODE_CACHE_KEY, booleanModeCheckbox.checked ? TRUE_VALUE : FALSE_VALUE);
        displayApplicationMessage('Options Saved');
    } catch(error) {
        displayApplicationMessage('Error Saving Options');
    }
}

//Allows me to hide any UI in embed mode to simplify view
if(urlParams.get('embed')) {
    document.querySelectorAll('.hideOnEmbed').forEach(element => {
        element.classList.replace('hideOnEmbed', 'hidden');
    });
    textarea.disabled = true;
}

//Color mode defaults to light, but in the case of
//A) The user overriding that preference to load dark by default, or
//B) The user's OS being set to dark
//It will default to dark.
//If the user explicitly saved light as their preference though, it
//have to default to that.
if(window.localStorage.getItem(COLOR_MODE_CACHE_KEY) === COLOR_MODE_DARK 
    || (window.localStorage.getItem(COLOR_MODE_CACHE_KEY) !== COLOR_MODE_LIGHT 
    && (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches))) {
    toggleDarkMode(true);
}

//See if the user has specified any of the other modes to be loaded by default
if(window.localStorage.getItem(BOOLEAN_MODE_CACHE_KEY) === TRUE_VALUE || urlParams.get('boolean')) {
    toggleBooleanMode(true);
}

if(window.localStorage.getItem(AUTO_LOG_MODE_CACHE_KEY) === TRUE_VALUE || urlParams.get('autoLog')) {
    toggleAutoLogMode(true);
}

//Watches the user's OS for color theme changes. Allows the app to change the theme dynamically
//unless the user has explicity saved a color mode
window.matchMedia('(prefers-color-scheme: dark)').addListener(event => {
    if(!window.localStorage.getItem(COLOR_MODE_CACHE_KEY)) {
        toggleDarkMode(event.matches);
    }
});

//Register service worker so the app can be installed and used offline
if('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('/sw.js?ver=4').then(function(registration) {
            console.log('ServiceWorker registration successful with scope: ', registration.scope);
        }, function(err) {
            console.log('ServiceWorker registration failed: ', err);
        });
    });
}

resetConsole();
//If there's code provided in the url params, go ahead and run it
const encodedParam = new URL(window.location).searchParams.get('e');
if(encodedParam) {
    try {
        textarea.value = decodeCode(encodedParam);
        runJavascript();
    } catch(e) {
        displayApplicationMessage('Error Loading Shared Code');
    }
}

textarea.addEventListener('keydown', event => {
    const value = textarea.value;
    const startIndex = textarea.selectionStart;
    const endIndex = textarea.selectionEnd;

    //Lazy-load to avoid unnecessary execCommand calls later on
    if(insertTextAllowed === undefined) {
        insertTextAllowed = document.execCommand('insertText', false, '');
    }

    if(insertTextAllowed) {
        //Automatically jump out of closing characters the next character already is that character
        if(CLOSING_CHARACTERS.indexOf(event.key) !== -1 && startIndex === endIndex && value.charAt(endIndex) === event.key) {
            event.preventDefault();
            textarea.selectionStart = endIndex + 1;
            return;
        }

        switch(event.key) {
            case LEFT_BRACKET:
            case LEFT_PARENTHASES:
            case LEFT_SQUARE_BRACKET:
            case SINGLE_QUOTE:
            case DOUBLE_QUOTE:
            case BACK_TICK:
                //Automatically close opening characters, vscode-esque
                event.preventDefault();
                textarea.selectionStart = startIndex;
                textarea.selectionEnd = startIndex;
                document.execCommand('insertText', false, event.key);
                textarea.selectionStart = endIndex + 1;
                textarea.selectionEnd = endIndex + 1;
                document.execCommand('insertText', false, closingKeyMap.get(event.key));
                textarea.selectionStart = startIndex + 1;
                textarea.selectionEnd = endIndex + 1;
                break;
    
            case TAB_KEY:
                event.preventDefault();
    
                //Auto-leave closing characters
                if([RIGHT_PARENTHASES, DOUBLE_QUOTE, SINGLE_QUOTE, BACK_TICK, RIGHT_SQUARE_BRACKET].indexOf(value.charAt(endIndex)) !== -1) {
                    textarea.selectionStart = endIndex + 1;
                    textarea.selectionEnd = endIndex + 1;
                } else {
                    if(event.shiftKey) {
                        //Remove tab vscode-esque
                        if(value.charAt(startIndex - 1) === '\t') {
                            document.execCommand('delete');
                        }
                    } else {
                        //Insert tab at index instead of leaving the input
                        document.execCommand('insertText', false, '\t');
                    }
                }
                break;
    
            case ENTER:
                //Automatically place functions two lines below with a tab.
                //TODO Doesn't really work if you're tabbed in more than once
                if(value.charAt(endIndex) === RIGHT_BRACKET && value.charAt(startIndex - 1) === LEFT_BRACKET) {
                    event.preventDefault();
                    document.execCommand('insertText', false , '\n\t\n');
                    textarea.selectionStart = endIndex + 2;
                    textarea.selectionEnd = endIndex + 2;
                }
                break;
        }
    }
});