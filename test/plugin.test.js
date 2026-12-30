'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { labelsFor, mediaKey, isComplete, fileStatus, timelineKey, resumeTarget, seasonOptions, filesForSeason, serverUrl, loadFiles, install } = require('../docs/plugin.js');

const origin = 'http://lampac.test:9118';
const show = { id: 42, name: 'Example Show' };
const folder = (path, tmdb) => ({
    type: 'folder', path, tmdb, uri: origin + '/dlna?path=' + encodeURIComponent(path)
});
const file = (path, { s = 1, e = 1, length = 100, tmdb } = {}) => ({
    type: 'file', path, name: path.split('/').pop(), s, e, length, tmdb,
    uri: origin + '/dlna/stream?path=' + encodeURIComponent(path)
});
const managerFile = (path, bytesDownloaded, priority = 'Normal') => ({
    path, bytesDownloaded, length: 100, priority
});

function catalog(entries) {
    const urls = [];
    return {
        urls,
        read(url) {
            const path = url.searchParams.get('path') || url.pathname;
            urls.push(path);
            return path in entries ? Promise.resolve(entries[path]) : Promise.reject(new Error('Missing response'));
        }
    };
}

test('TMDB IDs are scoped by media type and malformed IDs are rejected', () => {
    assert.equal(mediaKey(show), 'tv:42');
    assert.equal(mediaKey({ id: '42', title: 'Example' }), 'movie:42');
    assert.equal(mediaKey({ id: '42', media_type: 'tv', title: 'Example' }), 'tv:42');
    assert.equal(mediaKey({ id: '42x', name: 'Example' }), '');
    assert.equal(mediaKey({ id: 0, name: 'Example' }), '');
});

test('only same-origin catalog and stream routes are accepted', () => {
    assert.ok(serverUrl('/dlna/stream?path=x', origin, '/dlna/stream'));
    assert.equal(serverUrl('https://elsewhere.test/dlna/stream', origin, '/dlna/stream'), null);
    assert.equal(serverUrl('/dlna/delete?path=x', origin, '/dlna/stream'), null);
    assert.equal(serverUrl('http://user@lampac.test:9118/dlna', origin, '/dlna'), null);
});

test('a file that looks full-sized stays hidden until tracker bytes agree', () => {
    const episode = file('Show/Season 1/episode.mkv');
    const entries = (downloaded, priority) => [{
        name: 'Show', files: [managerFile('Season 1\\episode.mkv', downloaded, priority)]
    }];
    assert.equal(isComplete(episode, entries(99)), false);
    assert.equal(isComplete(episode, entries(100)), true);
    assert.equal(isComplete(episode, entries(100, 'DoNotDownload')), false);
    assert.equal(isComplete(episode, [{ name: 'Show', files: [] }]), false);
    assert.equal(isComplete(file('Show/Season 1/episode.mkv', { length: 99 }), entries(100)), false);
    assert.equal(isComplete(file('movie.mkv'), [{ name: 'Release title', files: [managerFile('movie.mkv', 10)] }]), false);
    assert.equal(isComplete(file('Show/video.mkv.part'), []), false);
    assert.equal(isComplete(episode, []), true);
});

test('discovers only the matching show and orders complete episodes by number', async () => {
    const entries = catalog({
        '/dlna': [folder('Show', show), folder('Another', { id: 42, title: 'Movie' }), folder('Unknown')],
        Show: [folder('Show/Season 1'), folder('Show/Season 1')],
        'Show/Season 1': [
            file('Show/Season 1/episode10.mkv', { e: 10 }),
            file('Show/Season 1/episode2.mkv', { e: 2 }),
            file('Show/Season 1/episode1.mkv', { e: 1 }),
            file('Show/Season 1/episode1.mkv', { e: 1 })
        ],
        '/dlna/tracker/managers': [{ name: 'Show', files: [
            managerFile('Season 1/episode1.mkv', 100), managerFile('Season 1/episode2.mkv', 85),
            managerFile('Season 1/episode10.mkv', 100)
        ] }]
    });
    const result = await loadFiles('tv:42', origin, entries.read, () => true);
    assert.deepEqual(result.map(value => value.e), [1, 10]);
    assert.deepEqual(entries.urls, ['/dlna', 'Show', 'Show/Season 1', '/dlna/tracker/managers']);
});

test('manager failure does not fall back to playing a partially downloaded video', async () => {
    const entries = catalog({ '/dlna': [folder('Show', show)], Show: [file('Show/episode.mkv')] });
    await assert.rejects(loadFiles('tv:42', origin, entries.read, () => true));
});

test('an obsolete card does not read child folders or managers', async () => {
    const entries = catalog({ '/dlna': [folder('Show', show)] });
    const result = await loadFiles('tv:42', origin, entries.read, () => false);
    assert.deepEqual(result, []);
    assert.deepEqual(entries.urls, ['/dlna']);
});

test('an unmatched card makes one request and never reads managers', async () => {
    const entries = catalog({ '/dlna': [folder('Different', { id: 43, name: 'Different' })] });
    assert.deepEqual(await loadFiles('tv:42', origin, entries.read, () => true), []);
    assert.deepEqual(entries.urls, ['/dlna']);
});

test('Lampa card passes the selected third episode and its playlist in the launch payload', async () => {
    const element = { isConnected: true };
    const buttons = [];
    const row = {
        0: element, length: 1, eq: () => row,
        find: () => ({ length: buttons.length, remove: () => { buttons.length = 0; } }),
        append: button => buttons.push(button)
    };
    const root = { find: selector => selector === '.buttons--container' ? { eq: () => ({ length: 0 }) } : row };
    const activity = { render: () => root };
    const supplied = catalog({
        '/dlna': [folder('Show', show)],
        Show: [
            file('Show/episode2.mkv', { e: 2 }),
            file('Show/episode3.mkv', { e: 3 }),
            file('Show/episode1.mkv')
        ],
        '/dlna/tracker/managers': []
    });
    let onCard, menu, played, playlist;
    const client = {
        document: {}, location: { origin }, setTimeout, clearTimeout,
        fetch: url => supplied.read(new URL(url)).then(data => ({ ok: true, json: async () => data })),
        $() {
            const button = {
                find: () => ({ text: value => { button.title = value; } }),
                attr() {},
                on: (event, fn) => { if (event === 'hover:enter') button.open = fn; }
            };
            return button;
        },
        Lampa: {
            Storage: { get: (_, fallback) => fallback },
            Listener: { follow: (name, callback) => { assert.equal(name, 'full'); onCard = callback; } },
            Activity: { active: () => ({ activity }) },
            Controller: { enabled: () => ({ name: 'content' }), collectionAppend() {} },
            Select: { show: config => { menu = config; } },
            Player: {
                play: item => { played = JSON.parse(JSON.stringify(item)); },
                playlist: items => { playlist = items; }
            }
        }
    };
    install(client);
    const event = { type: 'complite', object: { activity }, data: { movie: show } };
    onCard(event);
    onCard(event);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].title, 'Downloaded');
    assert.deepEqual(supplied.urls, ['/dlna', 'Show', '/dlna/tracker/managers']);
    await buttons[0].open();
    assert.deepEqual(menu.items.map(item => item.title), [
        'S01E01 · episode1.mkv', 'S01E02 · episode2.mkv', 'S01E03 · episode3.mkv'
    ]);
    menu.onSelect(menu.items[2]);
    assert.equal(played.title, 'S01E03 · episode3.mkv');
    assert.equal(new URL(played.url).searchParams.get('path'), 'Show/episode3.mkv');
    assert.deepEqual(played.playlist, playlist);
    assert.equal(played.playlist.length, 3);
    assert.equal(played.playlist[2].url, played.url);
    assert.equal(supplied.urls.length, 6);
});

test('grouped cards add Downloaded to the source menu and open a dedicated activity', async () => {
    const sources = [];
    const element = { isConnected: true };
    const group = {
        0: element, length: 1, eq: () => group,
        find: () => ({ length: sources.length, remove() {} }),
        append: button => sources.push(button)
    };
    let watchShown = false;
    const root = { find(selector) {
        if (selector === '.buttons--container') return group;
        if (selector === '.button--play') return { removeClass: () => { watchShown = true; } };
        assert.fail('The grouped layout should not add another standalone card button');
    } };
    const activity = { render: () => root };
    const supplied = catalog({
        '/dlna': [folder('Show', show)],
        Show: [file('Show/episode.mkv')],
        '/dlna/tracker/managers': []
    });
    let onCard, screen, registered;
    install({
        document: {}, location: { origin }, setTimeout, clearTimeout,
        fetch: url => supplied.read(new URL(url)).then(data => ({ ok: true, json: async () => data })),
        $(markup) {
            if (markup === '<style>') return { text: () => ({ appendTo() {} }) };
            const button = {
                find: () => ({ text: value => { button.title = value; } }),
                attr() {},
                on: (_, fn) => { button.open = fn; }
            };
            return button;
        },
        Lampa: {
            Scroll: function () {},
            Component: { add: name => { registered = name; } },
            Storage: { get: () => 'uk' },
            Listener: { follow: (_, callback) => { onCard = callback; } },
            Activity: { active: () => ({ activity }), push: value => { screen = value; } }
        }
    });
    onCard({ type: 'complite', object: { activity }, data: { movie: show } });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(sources.length, 1);
    assert.equal(sources[0].title, 'Завантажене');
    assert.equal(watchShown, true);
    await sources[0].open();
    assert.equal(screen.component, registered);
    assert.equal(screen.movie.id, 42);
    assert.equal(screen.playlist[0].title, 'S01E01 · episode.mkv');
});

test('pending rows retain download status while unselected files stay out of the list', async () => {
    const entries = catalog({
        '/dlna': [folder('Show', show)],
        Show: [file('Show/a.mkv'), file('Show/b.mkv', { e: 2 }), file('Show/c.mkv', { e: 3 })],
        '/dlna/tracker/managers': [{ name: 'Show', state: 'Downloading', files: [
            managerFile('a.mkv', 100), managerFile('b.mkv', 99), managerFile('c.mkv', 0, 'DoNotDownload')
        ] }]
    });
    const files = await loadFiles('tv:42', origin, entries.read, () => true, true);
    assert.deepEqual(files.map(value => [value.e, value.download.ready, value.download.percent]), [
        [1, true, 100], [2, false, 99]
    ]);
    assert.equal(fileStatus(file('Show/a.mkv'), [{ name: 'Show', files: [] }]).ready, false);
});

test('episode progress uses the same identity as the Lampac online episode template', () => {
    const movie = { original_title: 'Example', original_name: 'Alternative' };
    assert.equal(timelineKey(movie, { s: 1, e: 2 }), '12Example');
    assert.equal(timelineKey(movie, { s: 12, e: 3 }), '12:3Example');
    assert.equal(timelineKey(movie, {}), 'Example');
    assert.equal(timelineKey({}, { path: '/Show/episode.mkv' }), 'Show/episode.mkv');
});

test('season choices are sorted and unique and only include seasons with local files', () => {
    const files = [{ s: 2, e: 3 }, { s: '1', e: 4 }, { s: 2, e: 1 }, { s: 0 }, { s: 'bad' }];
    assert.deepEqual(seasonOptions(files), [1, 2]);
    assert.deepEqual(seasonOptions([{ s: 1 }, { s: '1' }]), [1]);
    assert.deepEqual(seasonOptions([]), []);
    assert.equal(filesForSeason(files, 0), files);
    assert.deepEqual(filesForSeason(files, 1), [files[1]]);
    assert.deepEqual(filesForSeason(files, 2), [files[0], files[2]]);
});

test('the season filter updates the queue and remote arrows reach the episodes and poster', () => {
    class Element {
        constructor(markup) {
            this.markup = markup;
            this.children = [];
            this.events = {};
            this.attributes = {};
            this.classes = new Set((markup.match(/class="([^"]+)"/) || ['', ''])[1].split(' '));
            this[0] = {
                offsetParent: {},
                getAttribute: name => this.attributes[name],
                contains: node => this.descendants().some(element => element[0] === node)
            };
        }
        append(item) { this.children.push(item); return this; }
        appendTo() { return this; }
        empty() { this.children = []; return this; }
        descendants() {
            return this.children.flatMap(child => [child, ...child.descendants()]);
        }
        find(selector) {
            if (['.explorer__files', '.selector.focus', '.explorer-card__head-img.selector',
                '.lampac-downloads-episode', '.lampac-downloads-filter, .lampac-downloads-resume, .lampac-downloads-episode']
                .includes(selector)) {
                const matches = this.descendants().filter(element => selector.split(', ').some(part =>
                    part.slice(1).split('.').every(className => element.classes.has(className))));
                return { first: () => matches[0] || {}, toArray: () => matches.map(element => element[0]) };
            }
            this.parts = this.parts || {};
            return this.parts[selector] || (this.parts[selector] = new Element(selector));
        }
        text(value) { this.label = value; return this; }
        attr(name, value) { this.attributes[name] = value; return this; }
        get length() { return 1; }
        addClass(classes) {
            classes.split(' ').forEach(className => this.classes.add(className));
            return this;
        }
        remove() { return this; }
        on(event, handler) { this.events[event] = handler; return this; }
    }

    function render(files, withExplorer = false) {
        const elements = [];
        let Component;
        let menu;
        let queue;
        let navigation;
        let focused;
        const poster = new Element('<div class="explorer-card__head-img selector"></div>');
        const panel = new Element('<div class="explorer__files"></div>');
        const explorer = new Element('<div></div>').append(poster).append(panel);
        const videos = Object.fromEntries(files.map(entry => [entry.path, { title: entry.name }]));
        install({
            document: {}, location: { origin },
            $(markup) {
                const element = new Element(markup);
                elements.push(element);
                return element;
            },
            Lampa: {
                Component: { add: (_, item) => { Component = item; } },
                Explorer: withExplorer ? function () {
                    this.render = () => explorer;
                    this.appendHead = item => panel.append(item);
                    this.appendFiles = item => panel.append(item);
                } : undefined,
                Scroll: function () {
                    const scroll = new Element('<div></div>');
                    this.render = () => scroll;
                    this.append = item => scroll.append(item);
                    this.minus = () => {};
                    this.update = () => {};
                },
                Controller: {
                    add: (_, handlers) => { navigation = handlers; },
                    enabled: () => ({ name: 'content' }),
                    toggle: name => { if (name === 'content' && navigation) navigation.toggle(); },
                    collectionSet() {},
                    collectionFocus(target, scope) {
                        const next = explorer.descendants().find(element => element[0] === target) ||
                            scope.descendants().find(element => element.classes.has('selector'));
                        if (focused) focused.classes.delete('focus');
                        focused = next;
                        focused.classes.add('focus');
                        const onFocus = focused.events['hover:focus'];
                        if (onFocus) onFocus();
                    }
                },
                Select: { show: value => { menu = value; } },
                Player: { play() {}, playlist: value => { queue = value; } },
                Listener: { follow() {} }
            }
        });
        const component = new Component({ movie: show, files, playlist: Object.values(videos), videosByPath: videos });
        if (withExplorer) component.start();
        return {
            filter: elements.find(element => element.markup.includes('lampac-downloads-filter')),
            rows: () => elements.find(element => element.markup.includes('lampac-downloads-page')).children
                .filter(element => element.attributes['data-download-path']),
            menu: () => menu,
            queue: () => queue,
            navigation,
            focused: () => focused,
            poster
        };
    }

    const one = file('s1e1.mkv', { s: 1 });
    const two = file('s2e1.mkv', { s: 2 });
    assert.equal(render([one]).filter, undefined);
    const screen = render([one, two]);
    assert.equal(screen.rows().length, 2);
    screen.filter.events['hover:enter']();
    assert.deepEqual(screen.menu().items.map(item => item.title), ['All seasons', 'Season 1', 'Season 2']);
    screen.menu().onSelect(screen.menu().items[2]);
    assert.equal(screen.filter.find('small').label, 'Season 2');
    assert.deepEqual(screen.rows().map(item => item.attributes['data-download-path']), [two.path]);
    screen.rows()[0].events['hover:enter']();
    assert.deepEqual(screen.queue().map(item => item.title), [two.name]);
    screen.filter.events['hover:enter']();
    screen.menu().onSelect(screen.menu().items[0]);
    assert.equal(screen.rows().length, 2);

    const remote = render([one, two], true);
    assert.equal(remote.focused(), remote.rows()[0]);
    remote.navigation.down();
    assert.equal(remote.focused(), remote.rows()[1]);
    remote.navigation.left();
    assert.equal(remote.focused(), remote.poster);
    remote.navigation.right();
    assert.equal(remote.focused(), remote.rows()[1]);
    remote.navigation.up();
    remote.navigation.up();
    assert.equal(remote.focused(), remote.filter);
    remote.navigation.down();
    assert.equal(remote.focused(), remote.rows()[0]);
});

test('continue resumes the last watched playable episode and keeps its timestamp', () => {
    const files = [{ s: 1, e: 1 }, { s: 1, e: 2 }, { s: 1, e: 3 }];
    const saved = [{ percent: 100, updated: 50 }, { percent: 35, time: 522, updated: 80 }, {}];
    const result = resumeTarget(files, file => saved[file.e - 1], () => true, () => 0);
    assert.deepEqual(result, { file: files[1], next: false });
    assert.equal(saved[result.file.e - 1].time, 522);
    assert.equal(resumeTarget(files, () => ({}), () => true, () => 0), null);
    assert.equal(resumeTarget(files, file => saved[file.e - 1], file => file.e !== 2, () => 0), null);
});

test('continue advances only to the next ready episode without skipping a gap', () => {
    const files = [{ s: 1, e: 1 }, { s: 1, e: 2 }, { s: 1, e: 3 }, { s: 2, e: 1 }];
    const firstDone = file => file === files[0] ? { percent: 100 } : {};
    assert.deepEqual(resumeTarget(files, firstDone, () => true, () => 3), { file: files[1], next: true });
    assert.equal(resumeTarget(files, firstDone, file => file !== files[1], () => 3), null);
    const finaleDone = file => file === files[2] ? { percent: 100 } : {};
    assert.deepEqual(resumeTarget(files, finaleDone, () => true, () => 3), { file: files[3], next: true });
    assert.equal(resumeTarget(files, finaleDone, () => true, () => 0), null);
});

test('each supported locale covers every plugin label and regional settings use the right dictionary', () => {
    const keys = Object.keys(labelsFor('en')).sort();
    const labels = {
        'uk-UA': 'Завантажене', 'ua': 'Завантажене', 'en-GB': 'Downloaded', 'pl-PL': 'Pobrane',
        'de-AT': 'Downloads', 'es-MX': 'Descargas', 'fr-CA': 'Téléchargements', 'it-IT': 'Download',
        'pt-PT': 'Transferências', 'PT_BR': 'Downloads'
    };
    Object.entries(labels).forEach(([locale, name]) => {
        const dictionary = labelsFor(locale);
        assert.equal(dictionary.downloadedSource, name);
        assert.deepEqual(Object.keys(dictionary).sort(), keys);
        assert.ok(Object.values(dictionary).every(value => typeof value === 'string' && value.trim()));
    });
    assert.equal(labelsFor('pt-BR').continueWatching, 'Continuar assistindo');
    assert.equal(labelsFor('pl').downloadError, 'Błąd pobierania');
    assert.equal(labelsFor('ru').continueWatching, 'Continue watching');
    assert.equal(labelsFor('constructor'), labelsFor('en'));
    assert.equal(labelsFor(null), labelsFor('en'));
});
