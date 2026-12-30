(function () {
    'use strict';

    var requestTimeout = 6000;
    var folderLimit = 12;
    var folderDepth = 3;
    var buttonClass = 'lampac-downloaded-button';
    var componentName = 'lampac_downloaded_episodes';

    var translations = {
        en: {
            downloadedSource: 'Downloaded', downloadedStatus: 'Downloaded', source: 'Source',
            filter: 'Filter', allSeasons: 'All seasons', season: 'Season', episode: 'Episode',
            watched: 'Watched', continueWatching: 'Continue watching', paused: 'Paused',
            downloadError: 'Download error', stillDownloading: 'Still downloading', video: 'Video'
        },
        uk: {
            downloadedSource: 'Завантажене', downloadedStatus: 'Завантажено', source: 'Джерело',
            filter: 'Фільтр', allSeasons: 'Усі сезони', season: 'Сезон', episode: 'Серія',
            watched: 'Переглянуто', continueWatching: 'Продовжити перегляд', paused: 'На паузі',
            downloadError: 'Помилка завантаження', stillDownloading: 'Ще завантажується', video: 'Відео'
        },
        pl: {
            downloadedSource: 'Pobrane', downloadedStatus: 'Pobrano', source: 'Źródło',
            filter: 'Filtr', allSeasons: 'Wszystkie sezony', season: 'Sezon', episode: 'Odcinek',
            watched: 'Obejrzano', continueWatching: 'Kontynuuj oglądanie', paused: 'Wstrzymano',
            downloadError: 'Błąd pobierania', stillDownloading: 'Pobieranie w toku', video: 'Wideo'
        },
        de: {
            downloadedSource: 'Downloads', downloadedStatus: 'Heruntergeladen', source: 'Quelle',
            filter: 'Filter', allSeasons: 'Alle Staffeln', season: 'Staffel', episode: 'Folge',
            watched: 'Angesehen', continueWatching: 'Weiterschauen', paused: 'Pausiert',
            downloadError: 'Downloadfehler', stillDownloading: 'Wird noch heruntergeladen', video: 'Video'
        },
        es: {
            downloadedSource: 'Descargas', downloadedStatus: 'Descargado', source: 'Fuente',
            filter: 'Filtro', allSeasons: 'Todas las temporadas', season: 'Temporada', episode: 'Episodio',
            watched: 'Visto', continueWatching: 'Seguir viendo', paused: 'En pausa',
            downloadError: 'Error de descarga', stillDownloading: 'Descarga en curso', video: 'Vídeo'
        },
        fr: {
            downloadedSource: 'Téléchargements', downloadedStatus: 'Téléchargé', source: 'Source',
            filter: 'Filtre', allSeasons: 'Toutes les saisons', season: 'Saison', episode: 'Épisode',
            watched: 'Vu', continueWatching: 'Reprendre la lecture', paused: 'En pause',
            downloadError: 'Erreur de téléchargement', stillDownloading: 'Téléchargement en cours', video: 'Vidéo'
        },
        it: {
            downloadedSource: 'Download', downloadedStatus: 'Scaricato', source: 'Fonte',
            filter: 'Filtro', allSeasons: 'Tutte le stagioni', season: 'Stagione', episode: 'Episodio',
            watched: 'Visto', continueWatching: 'Continua a guardare', paused: 'In pausa',
            downloadError: 'Errore di download', stillDownloading: 'Download in corso', video: 'Video'
        },
        pt: {
            downloadedSource: 'Transferências', downloadedStatus: 'Transferido', source: 'Fonte',
            filter: 'Filtro', allSeasons: 'Todas as temporadas', season: 'Temporada', episode: 'Episódio',
            watched: 'Visto', continueWatching: 'Continuar a ver', paused: 'Em pausa',
            downloadError: 'Erro na transferência', stillDownloading: 'Transferência em curso', video: 'Vídeo'
        },
        'pt-br': {
            downloadedSource: 'Downloads', downloadedStatus: 'Baixado', source: 'Fonte',
            filter: 'Filtro', allSeasons: 'Todas as temporadas', season: 'Temporada', episode: 'Episódio',
            watched: 'Assistido', continueWatching: 'Continuar assistindo', paused: 'Em pausa',
            downloadError: 'Erro no download', stillDownloading: 'Download em andamento', video: 'Vídeo'
        }
    };

    function labelsFor(language) {
        var locale = typeof language === 'string' ? language.trim().toLowerCase().replace(/_/g, '-') : '';
        var base = locale.split('-')[0];
        if (base === 'ua') base = 'uk';
        return Object.prototype.hasOwnProperty.call(translations, locale) ? translations[locale] :
            Object.prototype.hasOwnProperty.call(translations, base) ? translations[base] : translations.en;
    }

    function mediaKey(value) {
        if (!value || !/^[1-9][0-9]*$/.test(String(value.id))) return '';
        var type = value.media_type;
        if (type === 'movie' || type === 'tv') return type + ':' + value.id;
        if (value.name || value.original_name || value.first_air_date || value.number_of_seasons > 0) {
            return 'tv:' + value.id;
        }
        return value.title || value.original_title || value.release_date ? 'movie:' + value.id : '';
    }

    function normalizePath(path) {
        return typeof path === 'string' ? path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') : '';
    }

    function fileStatus(file, managers) {
        var path = normalizePath(file.path);
        if (!path || /\.part$/i.test(path)) return { ready: false };
        var result = { ready: file.length > 0 };

        managers.forEach(function (manager) {
            if (!manager) return;
            var name = normalizePath(manager.name);
            var inFolder = name && path.indexOf(name + '/') === 0;
            var files = Array.isArray(manager.files) ? manager.files : [];
            var entry = files.find(function (item) {
                var candidate = normalizePath(item && item.path);
                if (!candidate) return false;
                return (inFolder && (candidate === path || name + '/' + candidate === path)) ||
                    (path.indexOf('/') === -1 && files.length === 1 && candidate === path);
            });
            if (entry) {
                if (entry.priority === 'DoNotDownload') {
                    result = { ready: false, skipped: true };
                } else if (!result.skipped && entry.length > 0) {
                    var downloaded = Math.max(0, Number(entry.bytesDownloaded) || 0);
                    var ready = downloaded >= entry.length && file.length === entry.length;
                    result = { ready: ready, percent: ready ? 100 : Math.min(99, Math.floor(downloaded * 100 / entry.length)),
                        state: manager.state };
                }
            } else if (inFolder || name === path) {
                result = { ready: false };
            }
        });
        return result;
    }

    function isComplete(file, managers) {
        return fileStatus(file, managers).ready;
    }

    function timelineKey(movie, file) {
        var name = movie.original_title || movie.original_name;
        if (!name) return normalizePath(file.path);
        if (file.s > 0 && file.e > 0) {
            return [file.s, file.s > 10 ? ':' : '', file.e, name].join('');
        }
        return file.e > 0 ? normalizePath(file.path) : name;
    }

    function seasonOptions(files) {
        var seasons = files.map(function (file) { return Number(file.s); }).filter(function (season, index, all) {
            return Number.isInteger(season) && season > 0 && all.indexOf(season) === index;
        });
        return seasons.sort(function (left, right) { return left - right; });
    }

    function filesForSeason(files, season) {
        return season ? files.filter(function (file) { return Number(file.s) === season; }) : files;
    }

    function compareFiles(left, right) {
        var number = function (value) { return Number(value) || 0; };
        return number(left.s) - number(right.s) || number(left.e) - number(right.e) ||
            String(left.name).localeCompare(String(right.name), undefined, { numeric: true });
    }

    function resumeTarget(files, readTimeline, videoFor, endOfSeason) {
        var latest;
        files.forEach(function (file) {
            var timeline = readTimeline(file);
            if (!timeline || !(timeline.time > 0 || timeline.percent > 0)) return;
            var updated = Number(timeline.updated) || 0;
            if (!latest || (updated >= latest.updated)) latest = { file: file, timeline: timeline, updated: updated };
        });
        if (!latest) return null;

        if (!(latest.timeline.percent >= 90)) {
            return videoFor(latest.file) ? { file: latest.file, next: false } : null;
        }

        var season = Number(latest.file.s);
        var episode = Number(latest.file.e);
        if (!season || !episode) return null;
        var nextSeason = endOfSeason(season) === episode ? season + 1 : season;
        var nextEpisode = nextSeason === season ? episode + 1 : 1;
        var next = files.find(function (file) {
            return Number(file.s) === nextSeason && Number(file.e) === nextEpisode && videoFor(file);
        });
        return next ? { file: next, next: true } : null;
    }

    function serverUrl(value, origin, expectedPath) {
        if (typeof value !== 'string' || !value) return null;
        try {
            var url = new URL(value, origin);
            if (url.origin !== origin || url.pathname !== expectedPath || url.username || url.password) return null;
            return url;
        } catch (_) {
            return null;
        }
    }

    function loadFiles(key, origin, read, current, includePending) {
        var visited = Object.create(null);
        var files = [];
        var remaining = folderLimit;

        function scan(rows, inherited, depth) {
            return rows.reduce(function (chain, row) {
                return chain.then(function () {
                    if (!current() || !row) return;
                    var ownKey = mediaKey(row.tmdb);
                    var matches = ownKey ? ownKey === key : inherited;
                    if (!matches) return;
                    if (row.type === 'file') {
                        if (row.path && serverUrl(row.uri, origin, '/dlna/stream')) files.push(row);
                    } else if (row.type === 'folder' && depth < folderDepth && remaining > 0) {
                        var url = serverUrl(row.uri, origin, '/dlna');
                        if (!url || !url.searchParams.get('path') || visited[url.href]) return;
                        visited[url.href] = true;
                        remaining -= 1;
                        return read(url).then(function (children) {
                            return scan(children, true, depth + 1);
                        }, function () {});
                    }
                });
            }, Promise.resolve());
        }

        return read(new URL('/dlna', origin)).then(function (rows) {
            return scan(rows, false, 0);
        }).then(function () {
            if (!files.length || !current()) return [];
            return read(new URL('/dlna/tracker/managers', origin)).then(function (managers) {
                var seen = Object.create(null);
                return files.reduce(function (result, file) {
                    var path = normalizePath(file.path);
                    var status = fileStatus(file, managers);
                    if (seen[path] || status.skipped || (!status.ready && !includePending)) return result;
                    seen[path] = true;
                    result.push(includePending ? Object.assign({}, file, { download: status }) : file);
                    return result;
                }, []).sort(compareFiles);
            });
        });
    }

    function install(win) {
        var lampa = win.Lampa;
        var dollar = win.$;
        if (!lampa || !dollar || !win.document || win.lampacDlnaCardInstalled) return;
        var origin = win.location.origin;
        if (!/^https?:\/\//i.test(origin)) return;
        win.lampacDlnaCardInstalled = true;
        var requests = new WeakMap();
        var activeRequest = null;

        function authorize(url) {
            url = new URL(url.href);
            if (lampa.Storage && win.lampac_dlna_adres &&
                serverUrl(win.lampac_dlna_adres, origin, '/dlna')) {
                [['account_email', 'account_email'], ['uid', 'lampac_unic_id']].forEach(function (param) {
                    var value = lampa.Storage.get(param[1], '');
                    if (value && !url.searchParams.has(param[0])) url.searchParams.set(param[0], value);
                });
            }
            return url.href;
        }

        function read(url, signal) {
            var controller = new AbortController();
            var timeout = win.setTimeout(function () { controller.abort(); }, requestTimeout);
            var abort = function () { controller.abort(); };
            signal.addEventListener('abort', abort);
            if (signal.aborted) abort();

            function cleanup() {
                win.clearTimeout(timeout);
                signal.removeEventListener('abort', abort);
            }

            return win.fetch(authorize(url), {
                credentials: 'same-origin',
                redirect: 'error',
                cache: 'no-store',
                signal: controller.signal
            }).then(function (response) {
                if (!response.ok) throw new Error('DLNA request failed');
                return response.json();
            }).then(function (rows) {
                if (!Array.isArray(rows)) throw new Error('DLNA catalog is unavailable');
                return rows;
            }).then(function (rows) {
                cleanup();
                return rows;
            }, function (error) {
                cleanup();
                throw error;
            });
        }

        function asVideo(file, movie, labels) {
            var title = file.name || labels.video;
            if (file.s > 0 && file.e > 0) {
                var episodeTitle = file.episode && file.episode.name;
                var pad = function (number) { return (Number(number) < 10 ? '0' : '') + number; };
                title = 'S' + pad(file.s) + 'E' + pad(file.e) + ' · ' + (episodeTitle || title);
            }
            var video = {
                title: title,
                url: authorize(serverUrl(file.uri, origin, '/dlna/stream'))
            };
            if (Array.isArray(file.subtitles)) {
                video.subtitles = file.subtitles.filter(function (subtitle) {
                    return subtitle && serverUrl(subtitle.url, origin, '/dlna/stream');
                }).map(function (subtitle) {
                    return Object.assign({}, subtitle, {
                        url: authorize(serverUrl(subtitle.url, origin, '/dlna/stream'))
                    });
                });
            }
            if (lampa.Timeline && lampa.Utils && lampa.Utils.hash) {
                video.timeline = lampa.Timeline.view(lampa.Utils.hash(timelineKey(movie, file)));
            }
            return video;
        }

        function playVideo(playlist, video) {
            lampa.Player.play(Object.assign({}, video, { playlist: playlist }));
            lampa.Player.playlist(playlist);
        }

        function showVideos(files, title, movie) {
            var readyFiles = files.filter(function (file) { return !file.download || file.download.ready; });
            var language = lampa.Storage && lampa.Storage.get('language', 'en');
            var labels = labelsFor(language);
            var playlist = readyFiles.map(function (file) { return asVideo(file, movie, labels); });
            var videosByPath = Object.create(null);
            readyFiles.forEach(function (file, index) { videosByPath[file.path] = playlist[index]; });
            if (lampa.Component && lampa.Activity.push && lampa.Scroll) {
                lampa.Activity.push({
                    component: componentName,
                    title: title,
                    movie: movie,
                    files: files,
                    playlist: playlist,
                    videosByPath: videosByPath,
                    language: language
                });
                return;
            }
            var previous = lampa.Controller.enabled();
            lampa.Select.show({
                title: title,
                items: playlist.map(function (video) { return { title: video.title, video: video }; }),
                onSelect: function (item) { playVideo(playlist, item.video); },
                onBack: function () {
                    if (previous) lampa.Controller.toggle(previous.name);
                }
            });
        }

        function Downloads(object) {
            var navigator = lampa.Navigator || win.Navigator;
            var scroll = new lampa.Scroll({ mask: true, over: true, step: 250 });
            var explorer = lampa.Explorer ? new lampa.Explorer(object) : null;
            var body = dollar('<div class="lampac-downloads-page"></div>');
            var last = null;
            var labels = labelsFor(object.language);
            var availableSeasons = seasonOptions(object.files);
            var selectedSeason = 0;
            var filter = null;
            var toolbar = dollar('<div class="lampac-downloads-toolbar"></div>');

            function seasonLabel(season) {
                return season ? labels.season + ' ' + season : labels.allSeasons;
            }

            if (explorer) {
                var source = dollar('<div class="simple-button lampac-downloads-source"><span></span></div>');
                source.find('span').text(labels.source + ' · Lampac DLNA');
                toolbar.append(source);
                explorer.appendHead(toolbar);
                scroll.minus(explorer.render().find('.explorer__files-head'));
            }

            function navigationScope() {
                return explorer ? explorer.render() : scroll.render();
            }

            function filesPanel(scope) {
                var files = explorer && scope.find('.explorer__files').first();
                return files && files.length ? files : scope;
            }

            function focusedItem(scope) {
                return scope.find('.selector.focus').first()[0] || null;
            }

            function rightTarget(panel) {
                if (last && panel[0].contains(last)) return last;
                return body.find('.lampac-downloads-episode').first()[0] || null;
            }

            function setCollection() {
                var scope = navigationScope();
                var panel = filesPanel(scope);
                var focused = focusedItem(scope);
                var target = focused && !panel[0].contains(focused) ? focused : rightTarget(panel);
                lampa.Controller.collectionSet(scope, false, true);
                lampa.Controller.collectionFocus(target || false, panel, true);
            }

            function moveInDownloads(step) {
                var scope = navigationScope();
                var panel = filesPanel(scope);
                var focused = focusedItem(scope);
                if (focused && !panel[0].contains(focused)) {
                    var direction = step < 0 ? 'up' : 'down';
                    if (navigator && navigator.canmove && navigator.canmove(direction)) navigator.move(direction);
                    else if (step < 0) lampa.Controller.toggle('head');
                    return;
                }
                var targets = panel.find('.lampac-downloads-filter, .lampac-downloads-resume, .lampac-downloads-episode')
                    .toArray().filter(function (element) { return element.offsetParent !== null; });
                var index = targets.indexOf(focused || last);
                var next = targets[index < 0 ? 0 : index + step];
                if (next) lampa.Controller.collectionFocus(next, scope, true);
                else if (step < 0) lampa.Controller.toggle('head');
            }

            function moveAcrossDownloads(direction) {
                var scope = navigationScope();
                var panel = filesPanel(scope);
                var focused = focusedItem(scope);
                var isInList = !focused || panel[0].contains(focused);
                if (direction === 'right' && !isInList) {
                    lampa.Controller.collectionFocus(rightTarget(panel) || false, panel, true);
                } else if (direction === 'left' && isInList) {
                    var poster = scope.find('.explorer-card__head-img.selector').first()[0];
                    if (poster) lampa.Controller.collectionFocus(poster, scope, true);
                    else lampa.Controller.toggle('menu');
                } else if (navigator && navigator.canmove && navigator.canmove(direction)) {
                    navigator.move(direction);
                } else if (direction === 'left') {
                    lampa.Controller.toggle('menu');
                } else if (filter) {
                    showSeasonFilter();
                }
            }

            function showSeasonFilter() {
                var controller = lampa.Controller.enabled();
                function restore() {
                    lampa.Controller.toggle(controller ? controller.name : 'content');
                }
                lampa.Select.show({
                    title: labels.filter,
                    items: [0].concat(availableSeasons).map(function (value) {
                        return { title: seasonLabel(value), selected: value === selectedSeason, season: value };
                    }),
                    onSelect: function (item) {
                        if (item.season !== selectedSeason) {
                            selectedSeason = item.season;
                            filter.find('small').text(seasonLabel(selectedSeason));
                            last = filter[0];
                            updateRows();
                        }
                        restore();
                    },
                    onBack: restore
                });
            }

            if (availableSeasons.length > 1) {
                filter = dollar('<div class="simple-button selector lampac-downloads-filter">' +
                    '<span></span><small></small></div>');
                filter.find('span').text(labels.filter);
                filter.find('small').text(seasonLabel(selectedSeason));
                filter.on('hover:focus', function () { last = filter[0]; });
                filter.on('hover:enter', showSeasonFilter);
                toolbar.append(filter);
            }

            function createEpisodeRow(file, label, title, info, duration, episode, watched) {
                var row;
                if (lampa.Template && lampa.Template.get) {
                    try {
                        row = lampa.Template.get('lampac_prestige_full', {
                            title: '', info: '', time: duration || '', quality: '', translate_episode_end: ''
                        });
                        if (!row || !row.find || !row.find('.online-prestige__img').length) row = null;
                    } catch (_) {
                        // Older builds may not have loaded Lampac's episode template.
                    }
                }

                if (row) {
                    row.find('.online-prestige__title').text(title);
                    row.find('.online-prestige__info').text(info);
                    row.find('.online-prestige__img').append(
                        dollar('<div class="online-prestige__episode-number"></div>').text(label)
                    );
                } else {
                    row = dollar('<div class="selector lampac-downloads-fallback"><div class="lampac-downloads-preview">' +
                        '<b></b></div><div class="lampac-downloads-info"><strong></strong><small></small></div></div>');
                    row.find('b').text(label);
                    row.find('strong').text(title);
                    row.find('small').text(info);
                }

                row.addClass('selector lampac-downloads-episode');
                if (watched && row.find('.online-prestige__img').length) {
                    row.find('.online-prestige__img').append(
                        dollar('<div class="online-prestige__viewed lampac-downloads-watched"></div>')
                            .attr('aria-label', labels.watched)
                            .text('✓')
                    );
                }
                var still = episode.still_path || object.movie.backdrop_path;
                var localImage = serverUrl(file.img, origin, '/dlna/stream');
                var imageUrl = localImage ? authorize(localImage) :
                    (typeof still === 'string' && /^\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(still) &&
                    lampa.TMDB && lampa.TMDB.image ? lampa.TMDB.image('t/p/w300' + still) : '');
                if (imageUrl && row.find('.online-prestige__img').length) {
                    var image = row.find('.online-prestige__img');
                    image.find('img').one('load', function () {
                        image.addClass('online-prestige__img--loaded');
                    }).attr('src', imageUrl);
                } else if (imageUrl) {
                    row.find('.lampac-downloads-preview').prepend(
                        dollar('<img alt="" loading="lazy">').attr('src', imageUrl)
                    );
                }
                row.find('.online-prestige__loader').remove();
                return row;
            }

            var episodeData = Object.create(null);
            var pending = Object.create(null);
            var destroyed = false;

            function timelineFor(file) {
                if (!lampa.Timeline || !lampa.Utils || !lampa.Utils.hash) return;
                return lampa.Timeline.view(lampa.Utils.hash(timelineKey(object.movie, file)));
            }

            function videoFor(file) { return object.videosByPath[file.path]; }

            function endOfSeason(season) {
                var seasons = Array.isArray(object.movie.seasons) ? object.movie.seasons : [];
                var seasonInfo = seasons.find(function (item) { return item.season_number === season; });
                return Number(seasonInfo && seasonInfo.episode_count) || 0;
            }

            function addResumeRow(files, playlist, focusPath) {
                var target = resumeTarget(files, timelineFor, videoFor, endOfSeason);
                if (!target) return;

                var video = videoFor(target.file);
                var row;
                if (lampa.Template && lampa.Template.get) {
                    try {
                        row = lampa.Template.get('lampac_prestige_watched', {});
                        if (!row || !row.find || !row.find('.online-prestige-watched__body').length) row = null;
                    } catch (_) {}
                }

                var caption = labels.continueWatching;
                var episode = episodeData[target.file.s + ':' + target.file.e] || target.file.episode;
                var detail = video.title;
                if (target.file.s > 0 && target.file.e > 0) {
                    detail = 'S' + String(target.file.s).padStart(2, '0') + 'E' + String(target.file.e).padStart(2, '0');
                    if (episode && episode.name) detail += ' · ' + episode.name;
                }
                if (!row) row = dollar('<div class="simple-button"><div class="online-prestige-watched__body"></div></div>');
                var label = row.find('.online-prestige-watched__body').empty();
                label.append(dollar('<strong></strong>').text(caption));
                label.append(dollar('<span></span>').text(' · ' + detail));
                row.addClass('selector lampac-downloads-resume').attr('data-download-path', 'resume');
                if (focusPath === 'resume') last = row[0];
                row.on('hover:focus', function () {
                    last = row[0];
                    scroll.update(row, true);
                });
                row.on('hover:enter', function () {
                    var progress = timelineFor(target.file);
                    if (progress) video.timeline = progress;
                    playVideo(playlist, video);
                });
                body.append(row);
            }

            function updateRows() {
                body.empty();
                var season = null;
                var focusPath = last && last.getAttribute('data-download-path');
                var visibleFiles = filesForSeason(object.files, selectedSeason);
                var visiblePlaylist = selectedSeason ? visibleFiles.map(function (file) {
                    return object.videosByPath[file.path];
                }).filter(Boolean) : object.playlist;
                addResumeRow(visibleFiles, visiblePlaylist, focusPath);
                visibleFiles.forEach(function (file) {
                    if (!selectedSeason && file.s > 0 && file.s !== season) {
                        season = file.s;
                        body.append(dollar('<h3></h3>').text(seasonLabel(season)));
                    }
                    var video = videoFor(file);
                    var timeline = timelineFor(file);
                    if (video && timeline) video.timeline = timeline;
                    var episode = episodeData[file.s + ':' + file.e] || file.episode || {};
                    var label = file.e > 0 ? String(file.e).padStart(2, '0') : '▶';
                    var title = episode.name || (file.e > 0 ?
                        labels.episode + ' ' + file.e : object.movie.title || file.name);
                    var info = [];
                    if (episode.vote_average > 0) info.push('★ ' + Number(episode.vote_average).toFixed(1));
                    if (episode.air_date) info.push(lampa.Utils && lampa.Utils.parseTime ?
                        lampa.Utils.parseTime(episode.air_date).full || episode.air_date : episode.air_date);
                    var progress = file.download || {};
                    var status = video ? labels.downloadedStatus :
                        progress.state === 'Paused' ? labels.paused :
                        progress.state === 'Error' ? labels.downloadError :
                        labels.stillDownloading;
                    if (!video && typeof progress.percent === 'number') status += ' · ' + progress.percent + '%';
                    info.push(status);
                    var duration = episode.runtime > 0 && lampa.Utils && lampa.Utils.secondsToTime ?
                        lampa.Utils.secondsToTime(episode.runtime * 60, true) : '';
                    var row = createEpisodeRow(file, label, title, info.join(' · '), duration, episode,
                        !!timeline && timeline.percent >= 90);
                    row.attr('data-download-path', file.path);
                    if (!video) row.addClass('lampac-downloads-pending');
                    if (timeline && lampa.Timeline && lampa.Timeline.render) {
                        row.find('.online-prestige__timeline').append(lampa.Timeline.render(timeline));
                    }
                    if (focusPath === file.path) last = row[0];
                    row.on('hover:focus', function () {
                        last = row[0];
                        scroll.update(row, true);
                    });
                    row.on('hover:enter', function () {
                        if (video) playVideo(visiblePlaylist, video);
                        else if (lampa.Noty) lampa.Noty.show(status);
                    });
                    body.append(row);
                });
            }

            function loadEpisodeData() {
                var tmdb = lampa.Api && lampa.Api.sources && lampa.Api.sources.tmdb;
                if (!tmdb || typeof tmdb.get !== 'function' || mediaKey(object.movie).indexOf('tv:') !== 0) return;
                var queue = availableSeasons.slice(0, 8);

                function next() {
                    if (!queue.length || destroyed) return;
                    var seasonNumber = queue.shift();
                    var timer = win.setTimeout(finish, requestTimeout);
                    pending[seasonNumber] = timer;
                    function finish(data) {
                        if (destroyed || pending[seasonNumber] !== timer) return;
                        win.clearTimeout(timer);
                        delete pending[seasonNumber];
                        if (Array.isArray(data && data.episodes)) {
                            data.episodes.forEach(function (episode) {
                                episodeData[seasonNumber + ':' + episode.episode_number] = episode;
                            });
                            updateRows();
                            if (lampa.Controller.enabled().name === 'content') {
                                setCollection();
                            }
                        }
                        next();
                    }
                    try {
                        tmdb.get('tv/' + object.movie.id + '/season/' + seasonNumber, {}, finish, function () { finish(); });
                    } catch (_) { finish(); }
                }
                next();
            }

            updateRows();
            if (!explorer && filter) scroll.append(toolbar);
            scroll.append(body);
            if (explorer) explorer.appendFiles(scroll.render());
            this.create = function () { return explorer ? explorer.render() : scroll.render(); };
            this.render = this.create;
            var metadataRequested = false;
            this.start = function () {
                if (metadataRequested) updateRows();
                lampa.Controller.add('content', {
                    toggle: setCollection,
                    up: function () { moveInDownloads(-1); },
                    down: function () { moveInDownloads(1); },
                    left: function () { moveAcrossDownloads('left'); },
                    right: function () { moveAcrossDownloads('right'); },
                    back: function () { lampa.Activity.backward(); }
                });
                lampa.Controller.toggle('content');
                if (!metadataRequested) {
                    metadataRequested = true;
                    loadEpisodeData();
                }
            };
            this.pause = function () {};
            this.stop = function () {};
            this.destroy = function () {
                destroyed = true;
                Object.keys(pending).forEach(function (key) { win.clearTimeout(pending[key]); });
                if (filter) filter.off('hover:focus hover:enter');
                body.find('.lampac-downloads-episode, .lampac-downloads-resume').off('hover:focus hover:enter');
                scroll.destroy();
                if (explorer && explorer.destroy) explorer.destroy();
            };
        }

        if (lampa.Component && lampa.Component.add && lampa.Scroll) {
            lampa.Component.add(componentName, Downloads);
            dollar('<style>').text(
                '.lampac-downloads-page{padding-inline:1.5em}' +
                '.lampac-downloads-page h3{font-size:1.15em;margin:.65em 0 .5em}' +
                '.lampac-downloads-resume{margin-bottom:1em}' +
                '.lampac-downloads-pending .online-prestige__img{opacity:.55}' +
                '.lampac-downloads-episode .lampac-downloads-watched{inset:auto .4em .4em auto;width:1.7em;height:1.7em;' +
                'display:grid;place-items:center;padding:0;background:#318e47;color:white;font-size:1em;font-weight:700}' +
                '.lampac-downloads-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:.8em}' +
                '.lampac-downloads-source,.lampac-downloads-filter{display:inline-flex;align-items:center;gap:.6em}' +
                '.lampac-downloads-filter small{border-radius:.3em;background:#fff4;padding:.14em .45em}' +
                '.lampac-downloads-fallback{display:flex;align-items:center;gap:1em;padding:.5em;margin:.45em 0;' +
                'background:rgba(0,0,0,.28);border-radius:.45em}' +
                '.lampac-downloads-fallback.focus{outline:.16em solid currentColor;outline-offset:.12em}' +
                '.lampac-downloads-preview{width:6em;aspect-ratio:16/9;flex:none;position:relative;display:grid;' +
                'place-items:center;background:#26413c;overflow:hidden;border-radius:.3em}' +
                '.lampac-downloads-preview img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
                '.lampac-downloads-preview b{z-index:1;background:#172522cc;padding:.05em .3em;border-radius:.2em}' +
                '.lampac-downloads-info{min-width:0;overflow-wrap:anywhere}' +
                '.lampac-downloads-info strong,.lampac-downloads-info small{display:block}' +
                '.lampac-downloads-info small{opacity:.72;margin-top:.2em}'
            ).appendTo('head');
        }

        function onCard(event) {
            if (event.type !== 'complite' || !event.object || !event.object.activity) return;
            var movie = event.data && event.data.movie || event.object.movie;
            var key = mediaKey(movie);
            var activity = event.object.activity;
            var root = activity.render();
            var sources = root.find('.buttons--container').eq(0);
            var row = sources.length ? sources : root.find('.full-start-new__buttons, .full-start__buttons').eq(0);
            if (!row.length) row = root.find('.view--torrent, .view--online').first().parent();
            if (!row.length) return;

            var element = row[0];
            var existing = requests.get(element);
            if (existing && existing.key === key &&
                (!existing.controller.signal.aborted && !existing.done || row.find('.' + buttonClass).length)) return;
            if (activeRequest) activeRequest.abort();
            row.find('.' + buttonClass).remove();
            if (!key) return;
            var context = { key: key, controller: new AbortController(), done: false };
            activeRequest = context.controller;
            requests.set(element, context);

            function current() {
                var active = lampa.Activity.active();
                return !context.controller.signal.aborted && requests.get(element) === context &&
                    element.isConnected && (!active || !active.activity || active.activity === activity);
            }

            function catalog() {
                return loadFiles(key, origin, function (url) {
                    return read(url, context.controller.signal);
                }, current, true);
            }
            catalog().then(function (files) {
                if (!current() || !files.some(function (file) { return file.download.ready; })) return;
                var language = lampa.Storage && lampa.Storage.get('language', 'en');
                var title = labelsFor(language).downloadedSource;
                var button = dollar('<div class="full-start__button selector ' + buttonClass + '">' +
                    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" ' +
                    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                    '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></svg><span></span></div>');
                button.find('span').text(title);
                button.attr('data-subtitle', 'Lampac DLNA');
                var opening = false;
                button.on('hover:enter', function () {
                    if (opening) return;
                    opening = true;
                    return catalog().then(function (updated) {
                        if (current()) showVideos(updated.length ? updated : files, title, movie);
                    }, function () {
                        if (current()) showVideos(files, title, movie);
                    }).then(function () { opening = false; }, function () { opening = false; });
                });
                row.append(button);
                if (sources.length) {
                    root.find('.button--play').removeClass('hide');
                } else if (lampa.Controller.enabled().name === 'content' && lampa.Controller.collectionAppend) {
                    lampa.Controller.collectionAppend(button);
                }
            }).catch(function () {
                // Leave the standard card intact when the DLNA server is unavailable.
            }).then(function () {
                context.done = true;
            });
        }

        lampa.Listener.follow('full', onCard);
    }

    if (typeof module === 'object' && module.exports) {
        module.exports = { labelsFor: labelsFor, mediaKey: mediaKey, isComplete: isComplete, fileStatus: fileStatus,
            timelineKey: timelineKey, resumeTarget: resumeTarget, compareFiles: compareFiles, seasonOptions: seasonOptions, filesForSeason: filesForSeason,
            serverUrl: serverUrl, loadFiles: loadFiles, install: install };
    } else if (typeof window !== 'undefined') {
        install(window);
    }
}());
