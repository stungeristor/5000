/**
 * Load JSON data from the resource list
 */
const resources = [
    { key: 'TERM_DATA_JSON', url: `${PRJ_ROOT}_data/term_data.json` },
    { key: 'AUDIO_DATA_JSON', url: `${PRJ_ROOT}_data/audio_data.json` }
];



/**
 * Hidden AUDIO auto load-save to IndexedDB
 */
let HIDDEN_AUDIO_PLAYER;

HIDDEN_AUDIO_PLAYER = createMediaCaching('audio', 'hidden-audio', '', '', null, 'IPA_Audio_DB');




/**
 * Unified Event Delegate Handler
 */
function handleBodyClick(e) {
    // Selects <a> elements with an "id" attribute inside a <th>
    const termLink = e.target.closest('.IPA-common-notes a[id], .IPA-common-caption a[id], th a[id]');

    if (termLink) {
        e.preventDefault();
        e.stopPropagation();

        const idOfTarget = termLink.id;
        showPopup(e, idOfTarget);
    }
    // Selects <a> elements with an "id" attribute inside a <tR>
    const IPAsymbol = e.target.closest('td a[id]');

    if (IPAsymbol) {
        // console.log('Audio link clicked for symbol: ' + IPAsymbol.textContent.trim());
        e.preventDefault();
        e.stopPropagation();
        playSymbolAudio(IPAsymbol);
    }
}



/**
 * Click on a[id] to show popup
 */
function showPopup(e, idOfTarget) {
    // Ensure APP_DATA and the dataset array exist safely before processing
    const dataset = (typeof APP_DATA !== 'undefined' && APP_DATA.TERM_DATA_JSON) || [];
    const term = dataset.find(item => item && item.id === idOfTarget);

    const popup = document.createElement('div');

    if (term) {
        popup.innerHTML = `
            <h3>${term.id}</h3>
            <p>${term.en}</p>
            <hr>
            <p>${term.vi}</p>
        `;
    } else {
        popup.innerHTML = `
            <p style="font-style: italic; font-weight: bold; align-items: center; display: flex; justify-content: center; height: 100%; padding-top: 10px">
                No information found.
            </p>`;
    }

    // Configure structural classes and functional close trigger
    popup.classList.add('popup-container', 'popup-comment');
    const closeBtn = document.createElement('button');
    closeBtn.className = 'popup-close-btn';
    closeBtn.type = 'button';

    closeBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        popup.remove();
    });

    popup.prepend(closeBtn);
    document.body.appendChild(popup);

    popup.style.display = 'block';
    popup.offsetHeight; // Forces absolute rendering reflow for Safari/iOS compatibility

    // Hardware Layout Thread Engine
    requestAnimationFrame(() => {
        const rect = popup.getBoundingClientRect();

        let left = e.pageX + 9;
        let top = e.pageY + 9;

        const maxRight = window.innerWidth + window.scrollX - 7;
        const maxBottom = window.innerHeight + window.scrollY - 7;

        if (left + rect.width > maxRight) {
            left = e.pageX - rect.width - 5;
            if (left < window.scrollX + 7) left = window.innerWidth - rect.width - 7;
        }

        if (top + rect.height > maxBottom) {
            top = e.pageY - rect.height - 5;
            if (top < window.scrollY + 7) {
                top = window.scrollY + 7;
            }
        }

        left = Math.max(window.scrollX + 7, left);
        top = Math.max(window.scrollY + 7, top);

        popup.style.left = `${left}px`;
        popup.style.top = `${top}px`;
    });

    if (typeof makeDraggable === 'function') {
        makeDraggable(popup);
    }
}

/**
 * Add audio links to the 'tr a[id]'
 */

function addAudioLinks() {
    const dataset = (typeof APP_DATA !== 'undefined' && APP_DATA.AUDIO_DATA_JSON) || [];
    // Map 'symbol' to 'audio' for direct lookup based on your data structure
    const audioMap = new Map(dataset.map(item => [item.symbol, item.audio]));
    if (audioMap.size === 0) {
        console.warn('Audio dataset is empty or unavailable.');
        return;
    }
    document.querySelectorAll('tr a[id]').forEach(symbolEl => {
        const symbol = symbolEl.textContent.trim();

        // Find symbol matched 'symbol' key in audioMap
        if (audioMap.has(symbol)) {
            const audioHref = audioMap.get(symbol);
            if (audioHref) {
                // Add an a.audio-link tag with href from 'audio' key
                const audioLink = document.createElement('a');
                audioLink.className = 'audio-link';
                audioLink.href = 'https://upload.wikimedia.org/wikipedia/commons/transcoded/' + audioHref;
                audioLink.textContent = '🔊'; // Or any text/icon you prefer

                // Insert the link right after the symbol element
                symbolEl.parentNode.insertBefore(audioLink, symbolEl.nextSibling);
                //console.log(`Added audio link for symbol: ${symbol}`);
                // Remove that object from audioMap
                audioMap.delete(symbol);
            }
        }
    });
}

function playSymbolAudio(el) {
    // Find closest 'tr' and the audio link within it
    const audioLink = el.closest('td')?.querySelector('.audio-link');
    if (!audioLink || !audioLink.href) return;
    HIDDEN_AUDIO_PLAYER.loadAndPlay(audioLink.href);
}



/**
 * 
 * 
 * 
 * 
 * 
 * Initialization
 * 
 * 
 * 
 * 
 */

const init = () => {
    createHiddenElements();
    fetchResources(resources).then(() => {
        // console.log('All resources loaded:', APP_DATA);
        addAudioLinks();
    });

    document.addEventListener('click', handleBodyClick, false);
};


/**
 * 
 * 
 * 
 * 
 * 
 * Execution Guard
 * 
 * 
 * 
 * 
 */
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}