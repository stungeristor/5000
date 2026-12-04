/**
 * Fetch JSON
 */
let APP_DATA = {};
const TERM_DATA_JSON_URL = '_data/term_data.json';
const AUDIO_DATA_JSON_URL = '_data/audio_data.json';
const resources = [
    {
        key: 'TERM_DATA_JSON',
        url: IS_ONLINE
            ? PRJ_ROOT + TERM_DATA_JSON_URL
            : new URL('../' + TERM_DATA_JSON_URL, import.meta.url)
    },
    {
        key: 'AUDIO_DATA_JSON',
        url: IS_ONLINE
            ? PRJ_ROOT + AUDIO_DATA_JSON_URL
            : new URL('../' + AUDIO_DATA_JSON_URL, import.meta.url)
    }
];



async function fetchResources() {
    const results = await Promise.allSettled(resources.map(async (res) => {
        const etagKey = `${res.key}_ETAG`;

        try {
            // 1. Fetch HEAD to check ETag
            const headRes = await fetch(res.url, { method: 'HEAD' });
            const currentETag = headRes.headers.get('ETag');
            const savedETag = localStorage.getItem(etagKey);
            const cachedData = localStorage.getItem(res.key);

            // 2. Use cache if ETag matches and data exists
            if (currentETag && currentETag === savedETag && cachedData) {
                return JSON.parse(cachedData);
            }

            // 3. Fetch fresh data if ETag is new or missing
            const dataRes = await fetch(res.url);
            if (!dataRes.ok) throw new Error(`HTTP error! status: ${dataRes.status}`);

            const freshData = await dataRes.json();

            // 4. Update localStorage
            localStorage.setItem(res.key, JSON.stringify(freshData));
            if (currentETag) localStorage.setItem(etagKey, currentETag);

            return freshData;

        } catch (error) {
            console.warn(`Failed to fetch ${res.key}, trying local cache...`, error);

            // 5. Individual Fallback: return cache if network/link fails
            const backup = localStorage.getItem(res.key);
            if (backup) return JSON.parse(backup);

            throw new Error(`No network and no cache for ${res.key}`);
        }
    }));

    // 6. Assign results to the global object
    results.forEach((result, index) => {
        const key = resources[index].key;
        if (result.status === 'fulfilled') {
            APP_DATA[key] = result.value;
        } else {
            console.error(`Resource [${key}] is unavailable:`, result.reason);
        }
    });
}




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
        console.log('Audio link clicked for symbol: ' + IPAsymbol.textContent.trim());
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
    fetchResources().then(() => {
        //console.log('All resources loaded:', APP_DATA);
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