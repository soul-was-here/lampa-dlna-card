(function () {
    'use strict';

    var link = document.getElementById('plugin-url');
    var button = document.getElementById('copy-url');
    var status = document.getElementById('copy-status');

    if (!/^https?:$/.test(window.location.protocol)) {
        status.textContent = 'Local preview. The installation URL will be available after publishing.';
        return;
    }

    link.textContent = link.href;
    if (!navigator.clipboard) return;
    button.hidden = false;
    button.addEventListener('click', function () {
        navigator.clipboard.writeText(link.href).then(function () {
            status.textContent = 'Installation URL copied.';
        }, function () {
            status.textContent = 'Select and copy the URL above.';
        });
    });
}());
