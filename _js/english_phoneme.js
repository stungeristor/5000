let APP_DATA = {};
const ENGLISH_PHONEME_JSON_URL = '_data/english_phoneme.json';
const resources = [
    {
        key: 'ENGLISH_PHONEME_JSON',
        url: IS_ONLINE
            ? PRJ_ROOT + ENGLISH_PHONEME_JSON_URL
            : new URL('../' + ENGLISH_PHONEME_JSON_URL, import.meta.url)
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
 * #phoneme-quick-player
 */
const phonemeQuickPlayer = document.getElementById('phoneme-quick-player');
if (phonemeQuickPlayer) {
    makeDraggable(phonemeQuickPlayer);
}

/**
 * Unified Event Delegate Handler
 */

let currentActiveItemCache = null;

function handleBodyClick(e) {
    // Selects the .item-cell with .active class
    const itemCell = e.target.closest('.item-cell.active');

    if (itemCell) {
        e.preventDefault();
        e.stopPropagation();

        if (currentActiveItemCache) {
            currentActiveItemCache.classList.remove('is-clicked');
        }
        currentActiveItemCache = itemCell;
        currentActiveItemCache.classList.add('is-clicked');

        const dataKeyName = itemCell.getAttribute('data-keyname');
        const dataKeyNameIndex = itemCell.getAttribute('data-keyname-index');

        // Check checkbox state dynamically on click
        const quickplayCheckbox = document.getElementById('quickplayCheckbox');

        if (quickplayCheckbox && quickplayCheckbox.checked) {
            quickPlay(dataKeyName, dataKeyNameIndex);
        } else {
            showPopup(e, dataKeyName, dataKeyNameIndex);
        }
    }

    // Click on video
    const video = e.target.closest('video');
    if (video) {
        e.preventDefault();
        e.stopPropagation();

        handleVideoClick(video);
    }

}

function handleBodyEnded(e) {
    if (e.target.tagName.toLowerCase() === 'video') {
        //e.currentTarget is the element that owns the event listener currently running (the listener) - document.body.
        // e.target means element that triggered the event - video
        handleVideoEnded(e.target);
    };
}

/**
 * Video Handlers
 */
function handleVideoClick(video) {
    const label = video.closest('.phoneme-player')?.querySelector('p');
    if (video.paused) {
        video.play().catch(() => { });
        // label ? label.style.display = 'none' : null;
    } else {
        video.pause();
        // label ? label.style.display = 'block' : null;
    }
};

function handleVideoEnded(video) {
    const label = video.closest('.phoneme-player')?.querySelector('p');
    // label ? label.style.display = 'block' : null;
};

/**
 * Click on a[id] to show quickplay popup
 */
let lastPlayedCell = { key: null, index: null, trackPlayed: null };
let HIDDEN_VIDEO_PLAYER;

async function quickPlay(dataKeyName, dataKeyNameIndex) {
    const dataset = (typeof APP_DATA !== 'undefined' && APP_DATA.ENGLISH_PHONEME_JSON) || {};
    const itemData = dataset[dataKeyName] && dataset[dataKeyName][dataKeyNameIndex];

    if (!itemData) return;

    if (!HIDDEN_VIDEO_PLAYER) return;

    const label = HIDDEN_VIDEO_PLAYER.closest('.phoneme-player')?.querySelector('p');
    // label ? label.style.display = 'none' : null;

    let selectedLink = '', selectedPhoneme = '';

    const checkAorB = () => {
        if (itemData.a.phoneme) {
            selectedPhoneme = itemData.a.phoneme;
            const noad = IPAtoNOAD(itemData.a.phoneme);
            if (noad !== selectedPhoneme) selectedPhoneme = `${selectedPhoneme} / ${noad}`;
            selectedLink = itemData.a.link;
            lastPlayedCell.trackPlayed = 'a';
        } else {
            selectedPhoneme = itemData.b.phoneme;
            selectedLink = itemData.b.link
            lastPlayedCell.trackPlayed = 'b';
        }
    }


    // Check if clicking the same cell consecutively
    if (lastPlayedCell.key === dataKeyName && lastPlayedCell.index === dataKeyNameIndex) {
        if (lastPlayedCell.trackPlayed === 'a' && itemData.b?.link) {
            selectedLink = itemData.b.link;
            selectedPhoneme = itemData.b?.phoneme;
            lastPlayedCell.trackPlayed = 'b';
        } else {
            checkAorB();
        }
    } else {
        // First time clicking this cell, prioritize a.link
        lastPlayedCell.key = dataKeyName;
        lastPlayedCell.index = dataKeyNameIndex;
        checkAorB();
    }


    label ? label.innerHTML = `/ ${selectedPhoneme} /` : null;

    if (!selectedLink) return;

    let targetSrc;
    IS_ONLINE
        ? targetSrc = `${PRJ_ROOT}${VIDEO_PREFIX}${selectedLink}${VIDEO_FILE_TYPE}`
        : targetSrc = `${window.location.origin}${VIDEO_PREFIX}${selectedLink}${VIDEO_FILE_TYPE}`;

    // Handle audio state transitions seamlessly
    HIDDEN_VIDEO_PLAYER.loadAndPlay(targetSrc);
}


/**
 * Click on a[id] to show popup
 */
function showPopup(e, dataKeyName, dataKeyNameIndex) {
    const dataset = (typeof APP_DATA !== 'undefined' && APP_DATA.ENGLISH_PHONEME_JSON) || {};
    const popup = document.createElement('div');
    const itemData = dataset[dataKeyName] && dataset[dataKeyName][dataKeyNameIndex];

    const globalControllers = []; // Tracks references to clean up event listeners

    if (dataKeyName !== undefined && dataKeyNameIndex !== undefined && itemData) {
        // Variables destructuring for cleaner code
        const { c, b, a } = itemData;

        // Base main phoneme values
        const bPhoneme = b?.phoneme || '';
        let aPhoneme = a?.phoneme || '';
        const noadText = (aPhoneme && typeof IPAtoNOAD === 'function') ? IPAtoNOAD(aPhoneme) : '';

        if (noadText !== aPhoneme) aPhoneme = `${aPhoneme} / ${noadText}`;

        // Top Players Container Setup
        const topPlayersContainer = document.createElement('div');
        topPlayersContainer.className = 'popup-players-grid';


        let TARGET_SRC;
        IS_ONLINE
            ? TARGET_SRC = `${PRJ_ROOT}${VIDEO_PREFIX}`
            : TARGET_SRC = `${VIDEO_PREFIX}`;


        const topPlayerConfigs = [];
        if (a?.link) {
            topPlayerConfigs.push({
                src: `${TARGET_SRC}${a.link}${VIDEO_FILE_TYPE}`,
                text: `/ ${aPhoneme} /`
            });
        }
        if (b?.link) {
            topPlayerConfigs.push({
                src: `${TARGET_SRC}${b.link}${VIDEO_FILE_TYPE}`,
                text: `/ ${bPhoneme} /`
            });
        }
        if (c) {
            topPlayerConfigs.push({
                src: `${TARGET_SRC}${c}${VIDEO_FILE_TYPE}`,
                text: ''
            });
        }

        // Generate Top Players using createMediaCaching
        topPlayerConfigs.forEach(config => {
            const playerWrapper = document.createElement('div');
            playerWrapper.className = 'phoneme-player j-top-player';

            // Create Video via createMediaCaching
            const videoEl = createMediaCaching('video', '', '', config.src, playerWrapper);

            if (config.text) {
                const p = document.createElement('p');
                p.textContent = config.text;
                playerWrapper.appendChild(p);
            }

            topPlayersContainer.appendChild(playerWrapper);
        });

        // Positions Block
        let positionRowsHTML = '';
        let firstSrc = '';
        let firstText = '';

        ['initial', 'medial', 'final', 'other'].forEach(pos => {
            const posDataB = b?.[pos];
            const posDataA = a?.[pos];
            if (posDataA || posDataB) {

                let textA = '';
                let textB = '';
                let aAudio = '';
                let bAudio = '';
                let aHtml = '';
                let bHtml = '';

                // 1. Handle posDataA independently
                if (posDataA) {
                    textA = posDataA?.text || '';
                    aAudio = posDataA?.link ? `${TARGET_SRC}${posDataA.link}${VIDEO_FILE_TYPE}` : '';
                    let aPosPhoneme = posDataA?.phoneme || '';
                    const usNoadText = (aPosPhoneme && typeof IPAtoNOAD === 'function') ? IPAtoNOAD(aPosPhoneme) : '';

                    if (usNoadText !== aPosPhoneme) aPosPhoneme = `${aPosPhoneme} / ${usNoadText}`;

                    aHtml = `${textA} <span class="phoneme-subtitle">/ ${aPosPhoneme} /</span>`;
                }

                // 2. Handle posDataB independently
                if (posDataB) {
                    textB = textB || posDataB?.text || '';
                    bAudio = posDataB?.link ? `${TARGET_SRC}${posDataB.link}${VIDEO_FILE_TYPE}` : '';
                    const bPosPhoneme = posDataB?.phoneme || '';

                    bHtml = `${textB} <span class="phoneme-subtitle">/ ${bPosPhoneme} /</span>`;
                }

                // 3. Construct final HTML
                positionRowsHTML += `
                <div class="phoneme-position-row">
                    <span class="position-label">${pos.charAt(0).toUpperCase() + pos.slice(1)}</span>
                    <div class="position-audio-controls">
                        ${aAudio ? `<button type="button" class="j-pos-btn a-phone-btn" data-src="${aAudio}">
                            <span class="position-text">${aHtml}</span>
                        </button>` : ''}
                        ${bAudio ? `<button type="button" class="j-pos-btn b-phone-btn" data-src="${bAudio}">
                            <span class="position-text">${bHtml}</span>
                        </button>` : ''}
                    </div>
                </div>`;

                // 4. Capture first source and text
                if (!firstSrc) {
                    firstSrc = aAudio || bAudio || '';
                    firstText = aHtml || bHtml || '';
                }
            }
        });

        // Assemble base Popup structure
        popup.appendChild(topPlayersContainer);

        const divider = document.createElement('hr');
        divider.className = 'popup-divider';
        popup.appendChild(divider);

        const positionsList = document.createElement('div');
        positionsList.className = 'popup-positions-list';
        positionsList.innerHTML = positionRowsHTML || '<p class="no-positions">No contextual examples available.</p>';

        // Shared Video Player Wrapper
        const sharedPlayerWrapper = document.createElement('div');
        sharedPlayerWrapper.className = 'phoneme-player shared-pos-player';
        sharedPlayerWrapper.style.marginTop = '10px';

        // Create popupSharedVideo using createMediaCaching
        const sharedVideo = createMediaCaching('video', 'popupSharedVideo', '', firstSrc, sharedPlayerWrapper);

        const sharedText = document.createElement('p');
        sharedText.id = 'popupSharedText';
        sharedText.innerHTML = firstText;
        sharedPlayerWrapper.appendChild(sharedText);

        positionsList.appendChild(sharedPlayerWrapper);
        popup.appendChild(positionsList);

        // --- Dynamic Event Listeners Setup ---
        const posButtons = popup.querySelectorAll('.j-pos-btn');

        posButtons.forEach(btn => {
            const handlePosClick = () => {
                const targetSrc = btn.getAttribute('data-src');

                if (!targetSrc) return;

                const targetTxt = btn.innerHTML;

                if (sharedPlayerWrapper.style.display === 'none') {
                    sharedPlayerWrapper.style.display = 'block';
                }

                sharedVideo.scrollIntoView({
                    behavior: "smooth"
                });

                sharedText.innerHTML = targetTxt;

                // Native call using createMediaCaching extended method
                if (typeof sharedVideo.loadAndPlay === 'function') {
                    sharedVideo.loadAndPlay(targetSrc);
                } else {
                    if (sharedVideo.src !== targetSrc) {
                        sharedVideo.src = targetSrc;
                        sharedVideo.load();
                    } else {
                        sharedVideo.currentTime = 0;
                    }
                    sharedVideo.play().catch(() => { });
                }
            };

            btn.addEventListener('click', handlePosClick);
            globalControllers.push({ element: btn, type: 'click', handler: handlePosClick });
        });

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

    // Clean close lifecycle management engine
    closeBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();

        // Kill all top player play cycles explicitly and release Blob URLs
        popup.querySelectorAll('video').forEach(v => {
            v.pause();
            if (v._currentBlobUrl) {
                URL.revokeObjectURL(v._currentBlobUrl);
                delete v._currentBlobUrl;
            }
            v.removeAttribute('src');
            v.load();
        });

        // Strip registered events to prevent memory leak
        globalControllers.forEach(item => {
            item.element.removeEventListener(item.type, item.handler);
        });

        popup.remove();
    });

    popup.append(closeBtn);
    document.body.appendChild(popup);

    popup.style.display = 'block';
    popup.offsetHeight; // Forces absolute rendering reflow

    // Hardware Layout Thread Engine Positioning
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
 * Render Table
 */

function renderEPTable() {
    const data = APP_DATA.ENGLISH_PHONEME_JSON;

    /* const getPhonemeText = (item) => {
        if (!item) return '';

        const b = item.b?.phoneme;
        const a = item.a?.phoneme;
        const noadT = item.a?.noad_phoneme;

        if (b && a) {
            const noad = typeof IPAtoNOAD === 'function' ? IPAtoNOAD(a) : '';
            const noadStr = noad ? `<br>${noad}` : '';
            return b === a ? `<span>${b}${noadStr}<br>_${noadT}</span>` : `<span>${b} / ${a}${noadStr}<br>_${noadT}</span>`;
        }

        const fallback = b || a || '';
        if (fallback && a && typeof IPAtoNOAD === 'function') {
            const noad = IPAtoNOAD(a);
            return noad ? `<span>${fallback}<br>${noad}<br>_${noadT}</span>` : `<span>${fallback}</span>`;
        }

        return `<span>${fallback}</span>`;
    }; */

    const getPhonemeText = (item) => {
        if (!item) return '';

        const b = item.b?.phoneme;
        const a = item.a?.phoneme;
        const noad = item.a?.noad_phoneme;

        const hasB = b != null && String(b).trim() !== '';
        const hasA = a != null && String(a).trim() !== '';
        const hasNoad = noad != null && String(noad).trim() !== '';

        let ipaCell = '';

        if (hasA && hasB) {
            ipaCell = a === b
                ? `<div class="ipa-cell">${a}</div>`
                : `<div class="ipa-cell">
                    <span class="ipa-cell-b">${b}</span>
                    <span class="ipa-separator"></span>
                    <span class="ipa-cell-a">${a}</span>
               </div>`;
        } else if (hasB || hasA) {
            ipaCell = `<div class="ipa-cell">${hasB ? b : a}</div>`;
        }

        const noadCell = hasNoad
            ? `<div class="noad-cell">${noad}</div>`
            : '';

        return `<div class="phoneme-cell">${ipaCell}${noadCell}</div>`;
    };

    // Map each item to its source configuration block
    const createCell = (cellClass, itemsConfig) => {
        const cell = document.createElement('div');
        cell.className = cellClass;

        itemsConfig.forEach(({ item, keyname, index }) => {
            const itemCell = document.createElement('div');
            itemCell.className = 'item-cell';

            // Attach the requested data attributes
            itemCell.setAttribute('data-keyname', keyname);
            itemCell.setAttribute('data-keyname-index', index);

            const cellText = getPhonemeText(item);
            if (cellText) {
                itemCell.innerHTML = cellText; // Using innerHTML to support <hr> tags
                itemCell.classList.add('active');
            } else {
                itemCell.innerHTML = '&nbsp;';
            }

            cell.appendChild(itemCell);
        });
        return cell;
    };

    // 1. Render Vowels
    const vowelContent = document.getElementById('vowel-mono-content');
    if (vowelContent) {
        const maxVowelLen = Math.max(data.vowel_long.length, data.vowel_short_1.length, data.vowel_short_2.length);
        for (let i = 0; i < maxVowelLen; i++) {
            const cell = createCell('vowel-cell', [
                { item: data.vowel_long[i], keyname: 'vowel_long', index: i },
                { item: data.vowel_short_1[i], keyname: 'vowel_short_1', index: i },
                { item: data.vowel_short_2[i], keyname: 'vowel_short_2', index: i }
            ]);
            vowelContent.appendChild(cell);
        }
    }

    // 2. Render Vowel Diphthongs
    const vowelDipContent = document.getElementById('vowel-dip-content');
    if (vowelDipContent) {
        for (let i = 0; i < data.vowel_dip.length; i += 2) {
            const cell = createCell('vowel-diph-cell', [
                { item: data.vowel_dip[i], keyname: 'vowel_dip', index: i },
                { item: data.vowel_dip[i + 1], keyname: 'vowel_dip', index: i + 1 }
            ]);
            vowelDipContent.appendChild(cell);
        }
    }

    // 3. Render Consonants
    const consonantContent = document.getElementById('consonant-content');
    if (consonantContent) {
        const maxConLen = Math.max(data.con_voiceless.length, data.con_voiced.length, data.con_other.length);
        for (let i = 0; i < maxConLen; i++) {
            const cell = createCell('con-cell', [
                { item: data.con_voiceless[i], keyname: 'con_voiceless', index: i },
                { item: data.con_voiced[i], keyname: 'con_voiced', index: i },
                { item: data.con_other[i], keyname: 'con_other', index: i }
            ]);
            consonantContent.appendChild(cell);
        }
    }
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
    HIDDEN_VIDEO_PLAYER = createMediaCaching('video', 'hidden-video', '', '', document.getElementById('phoneme-quick-player'));
    createHiddenElements();
    fetchResources().then(() => {
        //console.log('All resources loaded:', APP_DATA);
        renderEPTable();
    });

    document.addEventListener('click', handleBodyClick, false); // click, keydown, and mousedown are automatically bubble
    document.addEventListener('change', handleBodyChange, false); // click, keydown, and mousedown are automatically bubble
    document.addEventListener('ended', handleBodyEnded, true); // ended does not bubble by default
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










function renderRandomVowelContent() {
    const data = APP_DATA.ENGLISH_PHONEME_JSON;

    const createItemCell = (innerHtml, keyname, index) => {
        if (!innerHtml) return null;

        const itemCell = document.createElement('div');
        itemCell.className = 'item-cell active';
        itemCell.setAttribute('data-keyname', keyname);
        itemCell.setAttribute('data-keyname-index', index);
        itemCell.innerHTML = innerHtml;

        return itemCell;
    };

    const ipaCells = [];
    const noadCells = [];

    const createCell = (itemsConfig) => {
        itemsConfig.forEach(({ item, keyname, index }) => {
            if (!item) return;

            const b = item.b?.phoneme;
            const a = item.a?.phoneme;
            const noad = item.a?.noad_phoneme;

            const hasB = b != null && String(b).trim() !== '';
            const hasA = a != null && String(a).trim() !== '';
            const hasNoad = noad != null && String(noad).trim() !== '';

            let ipaHtml = '';

            if (hasA && hasB) {
                ipaHtml =
                    a === b
                        ? `<div class="ipa-cell">${a}</div>`
                        : `<div class="ipa-cell">
                            <span class="ipa-cell-b">${b}</span>
                            <span class="ipa-separator"></span>
                            <span class="ipa-cell-a">${a}</span>
                       </div>`;
            } else if (hasB || hasA) {
                ipaHtml = `<div class="ipa-cell">${hasB ? b : a}</div>`;
            }

            if (ipaHtml) {
                const baseCell = createItemCell(
                    `<div class="phoneme-cell">${ipaHtml}</div>`,
                    keyname,
                    index
                );
                if (baseCell) {
                    ipaCells.push(baseCell);
                }
            }

            if (hasNoad) {
                const noadHtml = `<div class="phoneme-cell"><div class="noad-cell">${noad}</div></div>`;
                const noadCell = createItemCell(noadHtml, keyname, index);
                if (noadCell) {
                    noadCells.push(noadCell);
                }
            }
        });
    };

    const maxVowelLen = Math.max(
        data.vowel_long.length,
        data.vowel_short_1.length,
        data.vowel_short_2.length
    );
    for (let i = 0; i < maxVowelLen; i++) {
        createCell([
            { item: data.vowel_long[i], keyname: 'vowel_long', index: i },
            { item: data.vowel_short_1[i], keyname: 'vowel_short_1', index: i },
            { item: data.vowel_short_2[i], keyname: 'vowel_short_2', index: i }
        ]);
    }

    for (let i = 0; i < data.vowel_dip.length; i++) {
        createCell([
            { item: data.vowel_dip[i], keyname: 'vowel_dip', index: i }
        ]);
    }

    const shuffledIPACells = [...shuffleArray(ipaCells)];
    const shuffledNOADCells = [...shuffleArray(noadCells)];

    const maxConLen = Math.max(
        data.con_voiceless.length,
        data.con_voiced.length,
        data.con_other.length
    );

    if (maxConLen <= 0) return;

    const appendToContainer = (container, cells) => {
        if (!container) return;

        container.innerHTML = '';

        const cols = Array.from({ length: maxConLen }, () => {
            const colDiv = document.createElement('div');
            colDiv.className = 'con-cell';
            return colDiv;
        });

        cells.forEach((itemCell, idx) => {
            cols[idx % maxConLen].appendChild(itemCell);
        });

        cols.forEach((colDiv) => {
            container.appendChild(colDiv);
        });
    };

    const randomIPAVowelContent = document.getElementById('random-ipa-vowel-content');
    const randomNOADVowelContent = document.getElementById('random-noad-vowel-content');

    appendToContainer(randomIPAVowelContent, shuffledIPACells);
    appendToContainer(randomNOADVowelContent, shuffledNOADCells);
}

function renderRandomConsonantContent() {
    const data = APP_DATA.ENGLISH_PHONEME_JSON;

    const createItemCell = (innerHtml, keyname, index) => {
        if (!innerHtml) return null;

        const itemCell = document.createElement('div');
        itemCell.className = 'item-cell active';
        itemCell.setAttribute('data-keyname', keyname);
        itemCell.setAttribute('data-keyname-index', index);
        itemCell.innerHTML = innerHtml;

        return itemCell;
    };

    const ipaCells = [];
    const noadCells = [];

    const createCell = (itemsConfig) => {
        itemsConfig.forEach(({ item, keyname, index }) => {
            if (!item) return;

            const b = item.b?.phoneme;
            const a = item.a?.phoneme;
            const noad = item.a?.noad_phoneme;

            const hasB = b != null && String(b).trim() !== '';
            const hasA = a != null && String(a).trim() !== '';
            const hasNoad = noad != null && String(noad).trim() !== '';

            let ipaHtml = '';

            if (hasA && hasB) {
                ipaHtml =
                    a === b
                        ? `<div class="ipa-cell">${a}</div>`
                        : `<div class="ipa-cell">
                            <span class="ipa-cell-b">${b}</span>
                            <span class="ipa-separator"></span>
                            <span class="ipa-cell-a">${a}</span>
                       </div>`;
            } else if (hasB || hasA) {
                ipaHtml = `<div class="ipa-cell">${hasB ? b : a}</div>`;
            }

            if (ipaHtml) {
                const baseCell = createItemCell(
                    `<div class="phoneme-cell">${ipaHtml}</div>`,
                    keyname,
                    index
                );
                if (baseCell) {
                    ipaCells.push(baseCell);
                }
            }

            if (hasNoad) {
                const noadHtml = `<div class="phoneme-cell"><div class="noad-cell">${noad}</div></div>`;
                const noadCell = createItemCell(noadHtml, keyname, index);
                if (noadCell) {
                    noadCells.push(noadCell);
                }
            }
        });
    };

    const maxConLen = Math.max(
        data.con_voiceless.length,
        data.con_voiced.length,
        data.con_other.length
    );

    if (maxConLen <= 0) return;

    for (let i = 0; i < maxConLen; i++) {
        createCell([
            { item: data.con_voiceless[i], keyname: 'con_voiceless', index: i },
            { item: data.con_voiced[i], keyname: 'con_voiced', index: i },
            { item: data.con_other[i], keyname: 'con_other', index: i }
        ]);
    }

    const shuffledIPACells = [...shuffleArray(ipaCells)];
    const shuffledNOADCells = [...shuffleArray(noadCells)];

    const appendToContainer = (container, cells) => {
        if (!container) return;

        container.innerHTML = '';

        const cols = Array.from({ length: maxConLen }, () => {
            const colDiv = document.createElement('div');
            colDiv.className = 'con-cell';
            return colDiv;
        });

        cells.forEach((itemCell, idx) => {
            cols[idx % maxConLen].appendChild(itemCell);
        });

        cols.forEach((colDiv) => {
            container.appendChild(colDiv);
        });
    };

    const randomIPAConsonantContent = document.getElementById('random-ipa-consonant-content');
    const randomNOADConsonantContent = document.getElementById('random-noad-consonant-content');

    appendToContainer(randomIPAConsonantContent, shuffledIPACells);
    appendToContainer(randomNOADConsonantContent, shuffledNOADCells);
}



function handleQuickplayCheckbox(checkbox) {
    if (typeof phonemeQuickPlayer !== 'undefined' && phonemeQuickPlayer) {
        phonemeQuickPlayer.classList.toggle('active', checkbox.checked);
    }
}

function syncRandomVowelConsonantView() {
    const randomIPACheckbox = document.getElementById('randomIPACheckbox');
    const randomNOADCheckbox = document.getElementById('randomNOADCheckbox');

    const consonantContainer = document.getElementById('consonant-container');
    const vowelContainer = document.getElementById('vowel-container');

    const randomIPAConsonantContainer = document.getElementById('random-ipa-consonant-container');
    const randomIPAConsonantContent = document.getElementById('random-ipa-consonant-content');
    const randomIPAVowelContainer = document.getElementById('random-ipa-vowel-container');
    const randomIPAVowelContent = document.getElementById('random-ipa-vowel-content');

    const randomNOADConsonantContainer = document.getElementById('random-noad-consonant-container');
    const randomNOADConsonantContent = document.getElementById('random-noad-consonant-content');
    const randomNOADVowelContainer = document.getElementById('random-noad-vowel-container');
    const randomNOADVowelContent = document.getElementById('random-noad-vowel-content');

    const ipaChecked = Boolean(randomIPACheckbox?.checked);
    const noadChecked = Boolean(randomNOADCheckbox?.checked);

    consonantContainer?.classList.toggle('active', !ipaChecked && !noadChecked);
    vowelContainer?.classList.toggle('active', !ipaChecked && !noadChecked);

    randomIPAConsonantContainer?.classList.toggle('active', ipaChecked);
    randomIPAVowelContainer?.classList.toggle('active', ipaChecked);

    randomNOADConsonantContainer?.classList.toggle('active', noadChecked);
    randomNOADVowelContainer?.classList.toggle('active', noadChecked);

    if (ipaChecked) {
        if (randomIPAConsonantContent && !randomIPAConsonantContent.innerHTML.trim()) {
            renderRandomConsonantContent();
        }
        if (randomIPAVowelContent && !randomIPAVowelContent.innerHTML.trim()) {
            renderRandomVowelContent();
        }
    }

    if (noadChecked) {
        if (randomNOADConsonantContent && !randomNOADConsonantContent.innerHTML.trim()) {
            renderRandomConsonantContent();
        }
        if (randomNOADVowelContent && !randomNOADVowelContent.innerHTML.trim()) {
            renderRandomVowelContent();
        }
    }
}

function handleRandomIPACheckbox(checkbox) {
    const randomNOADCheckbox = document.getElementById('randomNOADCheckbox');
    if (checkbox.checked && randomNOADCheckbox) {
        randomNOADCheckbox.checked = false;
    }
    syncRandomVowelConsonantView();
}

function handleRandomNOADCheckbox(checkbox) {
    const randomIPACheckbox = document.getElementById('randomIPACheckbox');
    if (checkbox.checked && randomIPACheckbox) {
        randomIPACheckbox.checked = false;
    }
    syncRandomVowelConsonantView();
}

function handleBodyChange(e) {
    const quickplayCheckbox = e.target.closest('#quickplayCheckbox');
    if (quickplayCheckbox) {
        handleQuickplayCheckbox(quickplayCheckbox);
        return;
    }

    const randomIPACheckbox = e.target.closest('#randomIPACheckbox');
    if (randomIPACheckbox) {
        handleRandomIPACheckbox(randomIPACheckbox);
        return;
    }

    const randomNOADCheckbox = e.target.closest('#randomNOADCheckbox');
    if (randomNOADCheckbox) {
        handleRandomNOADCheckbox(randomNOADCheckbox);
        return;
    }
}