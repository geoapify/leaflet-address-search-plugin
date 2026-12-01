/* eslint-env node */
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

class TestNode {
    constructor(tagName, text = '') {
        this.tagName = tagName;
        this.children = [];
        this._text = text;
    }

    appendChild(child) {
        if (child.tagName === '#fragment') {
            this.children.push(...child.children);
            child.children = [];
            return child;
        }
        this.children.push(child);
        return child;
    }

    set textContent(value) {
        this.children = [];
        this._text = String(value);
    }

    get textContent() {
        return this._text + this.children.map((child) => child.textContent).join('');
    }

    set innerHTML(_) {
        throw new Error('Address text must not be parsed as HTML');
    }

    addEventListener() {}
}

const document = {
    createDocumentFragment: () => new TestNode('#fragment'),
    createTextNode: (text) => new TestNode('#text', text)
};

const L = {
    Control: { extend: (definition) => definition },
    control: {},
    DomEvent: {
        addListener() {},
        on() {},
        disableClickPropagation() {}
    },
    DomUtil: {
        create(tagName, className, parent) {
            const element = new TestNode(tagName);
            element.className = className;
            if (parent) parent.appendChild(element);
            return element;
        }
    }
};

const source = readFileSync(path.join(__dirname, '../src/L.Control.GeoapifyAddressSearch.js'), 'utf8');
const browserContext = {
    document,
    window: { L, location: { href: 'https://example.com/map' } },
    URL,
    fetch: null
};
vm.runInNewContext(source, browserContext);

function controlWithItems(items) {
    return Object.assign(Object.create(L.Control.GeoapifyAddressSearch), {
        _container: new TestNode('div'),
        _input: { value: 'Main' },
        _currentItems: items
    });
}

test('suggestions show untrusted address text while highlighting the matching text', () => {
    const control = controlWithItems([{
        formatted: 'Main <img src=x onerror=alert(1)>, <svg onload=alert(1)>'
    }]);

    control._openDropDownList();

    const address = control._autocompleteItemsElement.children[0].children[0];
    assert.equal(address.textContent, 'Main <img src=x onerror=alert(1)><svg onload=alert(1)>');
    assert.deepEqual(address.children.map((part) => part.className), ['main-part', 'secondary-part']);
    assert.equal(address.children[0].children[1].tagName, 'strong');
    assert.equal(address.children[0].children[1].textContent, 'Main');
    assert.equal(address.children[1].children.length, 0);
});

test('highlighted address text is also treated as text', () => {
    const control = controlWithItems([{ formatted: 'Main <img src=x onerror=alert(1)>, City' }]);
    control._input.value = '<img';

    control._openDropDownList();

    const mainPart = control._autocompleteItemsElement.children[0].children[0].children[0];
    assert.equal(mainPart.textContent, 'Main <img src=x onerror=alert(1)>');
    assert.equal(mainPart.children[1].tagName, 'strong');
    assert.equal(mainPart.children[1].textContent, '<img');
});

test('no-results placeholder is rendered as text', () => {
    const control = controlWithItems([]);
    control.options = { noResultsPlaceholder: '<img src=x onerror=alert(1)>' };

    control._openDropDownList();

    const placeholder = control._noResultsElement.children[0].children[0];
    assert.equal(placeholder.className, 'no-results');
    assert.equal(placeholder.textContent, '<img src=x onerror=alert(1)>');
    assert.equal(placeholder.children.length, 0);
});

test('search URL encodes each parameter and preserves existing query parameters', () => {
    const control = controlWithItems(null);
    control._apiKey = 'key&format=xml#fragment';
    control.options = {
        ...control.options,
        autocompleteUrl: '/autocomplete?source=demo&format=xml',
        lang: 'en&limit=999',
        resultsLimit: 5,
        mapViewBias: true
    };
    control._map = { getBounds: () => ({ toBBoxString: () => '1,2,3,4' }) };

    const url = new URL(control._generateUrl('Main & First'));

    assert.equal(url.origin, 'https://example.com');
    assert.equal(url.searchParams.get('source'), 'demo');
    assert.equal(url.searchParams.get('text'), 'Main & First');
    assert.equal(url.searchParams.get('apiKey'), 'key&format=xml#fragment');
    assert.equal(url.searchParams.get('format'), 'json');
    assert.equal(url.searchParams.get('lang'), 'en&limit=999');
    assert.equal(url.searchParams.get('limit'), '5');
    assert.equal(url.searchParams.get('bias'), 'rect:1,2,3,4');
    assert.equal(url.searchParams.getAll('format').length, 1);
    assert.equal(url.searchParams.getAll('limit').length, 1);
});

function timerQueue() {
    const timers = new Map();
    let nextId = 0;
    browserContext.window.setTimeout = (callback) => {
        const id = nextId++;
        timers.set(id, callback);
        return id;
    };
    browserContext.window.clearTimeout = (id) => timers.delete(id);
    return {
        runNext() {
            const [id, callback] = timers.entries().next().value;
            timers.delete(id);
            callback();
        },
        get size() { return timers.size; }
    };
}

function requestControl() {
    const control = controlWithItems(null);
    const icons = [];
    const suggestions = [];
    const errors = [];
    control.options = { ...control.options, errorCallback: (error) => errors.push(error) };
    control._clearButton = new TestNode('div');
    control._addIcon = (_, icon) => icons.push(icon);
    control._generateUrl = (value) => value;
    control._notifySuggestions = (items) => suggestions.push(items);
    control._openDropDownList = () => { control.opened = true; };
    return { control, icons, suggestions, errors };
}

test('network failures stop the spinner and report the active query', async () => {
    const timers = timerQueue();
    const { control, icons, errors } = requestControl();
    browserContext.fetch = () => Promise.reject(new Error('offline'));

    control._geocodeWithDelay('Main');
    timers.runNext();
    await new Promise(setImmediate);

    assert.deepEqual(icons, ['spinner', 'close']);
    assert.equal(control.opened, undefined);
    assert.equal(errors.length, 1);
    assert.equal(errors[0].type, 'network');
    assert.equal(errors[0].query, 'Main');
    assert.equal(errors[0].status, undefined);
});

test('HTTP failures report their status', async () => {
    const timers = timerQueue();
    const { control, errors, suggestions } = requestControl();
    browserContext.fetch = () => Promise.resolve({ ok: false, status: 429 });

    control._geocodeWithDelay('Main');
    timers.runNext();
    await new Promise(setImmediate);

    assert.equal(errors.length, 1);
    assert.equal(errors[0].type, 'http');
    assert.equal(errors[0].status, 429);
    assert.equal(errors[0].query, 'Main');
    assert.equal(suggestions.length, 0);
});

test('invalid JSON and missing results report invalid responses', async () => {
    const timers = timerQueue();
    const { control, errors } = requestControl();
    const responses = [
        { ok: true, json: () => Promise.reject(new SyntaxError('bad JSON')) },
        { ok: true, json: () => Promise.resolve({}) }
    ];
    browserContext.fetch = () => Promise.resolve(responses.shift());

    for (const query of ['first', 'second']) {
        control._geocodeWithDelay(query);
        timers.runNext();
        await new Promise(setImmediate);
    }

    assert.equal(errors.length, 2);
    assert.equal(errors[0].type, 'invalid-response');
    assert.equal(errors[0].query, 'first');
    assert.equal(errors[1].type, 'invalid-response');
    assert.equal(errors[1].query, 'second');
});

test('a successful empty result remains a no-results response', async () => {
    const timers = timerQueue();
    const { control, errors, suggestions } = requestControl();
    browserContext.fetch = () => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ results: [] })
    });

    control._geocodeWithDelay('Main');
    timers.runNext();
    await new Promise(setImmediate);

    assert.equal(errors.length, 0);
    assert.equal(suggestions.length, 1);
    assert.deepEqual(suggestions[0], []);
    assert.equal(control.opened, true);
});

test('an older response cannot replace newer suggestions or their spinner', async () => {
    const timers = timerQueue();
    const { control, icons, suggestions, errors } = requestControl();
    const responses = [];
    browserContext.fetch = () => new Promise((resolve) => responses.push(resolve));

    control._geocodeWithDelay('first');
    timers.runNext();
    await new Promise(setImmediate);
    control._cancelPendingRequest();
    control._geocodeWithDelay('second');
    timers.runNext();
    await new Promise(setImmediate);

    responses[0]({ ok: true, json: () => Promise.resolve({ results: ['old'] }) });
    await new Promise(setImmediate);
    assert.equal(control.opened, undefined);
    assert.deepEqual(icons, ['spinner', 'spinner']);

    responses[1]({ ok: true, json: () => Promise.resolve({ results: ['new'] }) });
    await new Promise(setImmediate);
    assert.equal(control.opened, true);
    assert.deepEqual(suggestions[0], ['new']);
    assert.deepEqual(icons, ['spinner', 'spinner', 'close']);
    assert.equal(errors.length, 0);
});

test('a canceled request does not report a later failure', async () => {
    const timers = timerQueue();
    const { control, errors } = requestControl();
    let rejectFetch;
    browserContext.fetch = () => new Promise((_, reject) => { rejectFetch = reject; });

    control._geocodeWithDelay('first');
    timers.runNext();
    await new Promise(setImmediate);
    control._cancelPendingRequest();
    rejectFetch(new Error('offline'));
    await new Promise(setImmediate);

    assert.equal(errors.length, 0);
});

test('canceling a pending search clears its debounce timer', () => {
    const timers = timerQueue();
    const { control } = requestControl();
    control._geocodeWithDelay('Main');

    control._cancelPendingRequest();

    assert.equal(timers.size, 0);
});

test('control removal unregisters the map listener and preserves prior drag state', () => {
    const calls = [];
    let draggingEnabled = false;
    const map = {
        dragging: {
            enabled: () => draggingEnabled,
            enable: () => { draggingEnabled = true; },
            disable: () => { draggingEnabled = false; }
        },
        on: (...args) => calls.push(['on', ...args]),
        off: (...args) => calls.push(['off', ...args])
    };
    const control = controlWithItems(null);
    control._addIcon = () => {};
    control._container = control.onAdd(map);

    control._disableMapDragging();
    control._restoreMapDragging();
    assert.equal(draggingEnabled, false);

    draggingEnabled = true;
    control._disableMapDragging();
    assert.equal(draggingEnabled, false);
    control._currentItems = ['stale suggestion'];
    control.onRemove(map);
    assert.equal(draggingEnabled, true);
    assert.equal(control._currentItems, null);
    assert.equal(calls.length, 2);
    assert.equal(calls[0][1], 'click');
    assert.equal(calls[0][2], calls[1][2]);
    assert.equal(calls[0][3], control);
    assert.equal(calls[1][0], 'off');
});
