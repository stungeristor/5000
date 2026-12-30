/**
 * Load JSON data from the resource list
 */
const resources = [
    { key: 'ENGLISH_PHONEME_JSON', url: `${PRJ_ROOT}_data/english_phoneme.json` }
];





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

    // Click to close phonemeQuickPlayer


    const btnClosePhonemeQuickPlayer = e.target.closest('#phoneme-quick-player .popup-close-btn');
    if (btnClosePhonemeQuickPlayer) {
        e.preventDefault();
        HIDDEN_VIDEO_PLAYER.pause();
        phonemeQuickPlayer.classList.remove('active');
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












/* POPUP */


const PHONEME_DB_NAME = '5000_Phoneme_DB';

const getTargetSrc = (url) => (url ? `${VIDEO_PREFIX}${url}${VIDEO_FILE_TYPE}` : '');

const escapeHtml = (str = '') =>
    String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const formatPhonemeHTML = (phoneme, trackClass, includeNoad = true) => {
    if (!phoneme) return '';
    const noad = includeNoad && typeof IPAtoNOAD === 'function' ? IPAtoNOAD(phoneme) : '';
    const noadHtml = noad && noad !== phoneme
        ? `<span class="phoneme-subtitle noad-phoneme">${noad}<span></span></span>`
        : '';
    return `<span class="phoneme-subtitle ${trackClass}-phoneme">${phoneme}<span></span></span>${noadHtml}`;
};
let lastPlayedCell = { key: null, index: null, trackPlayed: null };
let HIDDEN_VIDEO_PLAYER = null;

/**
 * Click on a[id] to show quickplay popup
 */

async function quickPlay(dataKeyName, dataKeyNameIndex) {
    const itemData = APP_DATA?.ENGLISH_PHONEME_JSON?.[dataKeyName]?.[dataKeyNameIndex];
    if (!itemData) return;

    if (!HIDDEN_VIDEO_PLAYER) {
        HIDDEN_VIDEO_PLAYER = createMediaCaching(
            'video',
            'hidden-video',
            '',
            '',
            phonemeQuickPlayer,
            PHONEME_DB_NAME
        );
    }

    if (typeof phonemeQuickPlayer !== 'undefined' && !phonemeQuickPlayer.classList.contains('active')) {
        phonemeQuickPlayer.classList.add('active');
    }

    const label = phonemeQuickPlayer.querySelector('p');
    const isSameCell = lastPlayedCell.key === dataKeyName && lastPlayedCell.index === dataKeyNameIndex;

    let track;
    if (isSameCell && lastPlayedCell.trackPlayed === 'a' && itemData.b?.link) {
        track = 'b';
    } else {
        track = itemData.a?.phoneme ? 'a' : 'b';
        lastPlayedCell.key = dataKeyName;
        lastPlayedCell.index = dataKeyNameIndex;
    }

    const trackData = itemData[track];
    if (!trackData) return;

    lastPlayedCell.trackPlayed = track;

    if (label) {
        label.innerHTML = formatPhonemeHTML(trackData.phoneme, track, track === 'a');
    }

    const targetSrc = getTargetSrc(trackData.link);
    if (!targetSrc) return;

    // Handle audio state transitions seamlessly
    HIDDEN_VIDEO_PLAYER.loadAndPlay(targetSrc);
}

/**
 * Click on a[id] to show popup
 */
function showPopup(e, dataKeyName, dataKeyNameIndex) {
    const itemData = APP_DATA?.ENGLISH_PHONEME_JSON?.[dataKeyName]?.[dataKeyNameIndex];
    const popup = document.createElement('div');
    const abortController = new AbortController(); // Tracks references to clean up event listeners

    if (dataKeyName !== undefined && dataKeyNameIndex !== undefined && itemData) {
        // Variables destructuring for cleaner code
        const { c, b, a } = itemData;

        // Top Players Container Setup
        const topPlayersContainer = document.createElement('div');
        topPlayersContainer.className = 'popup-players-grid';

        const topPlayerConfigs = [
            a?.link && { src: getTargetSrc(a.link), html: formatPhonemeHTML(a.phoneme, 'a', true) },
            b?.link && { src: getTargetSrc(b.link), html: formatPhonemeHTML(b.phoneme, 'b', false) },
            c && { src: getTargetSrc(c), html: '' }
        ].filter(Boolean);

        // Generate Top Players using createMediaCaching
        topPlayerConfigs.forEach(config => {
            const playerWrapper = document.createElement('div');
            playerWrapper.className = 'phoneme-player j-top-player';

            // Create Video via createMediaCaching
            createMediaCaching('video', '', '', config.src, playerWrapper, PHONEME_DB_NAME);

            if (config.html) {
                const p = document.createElement('p');
                p.innerHTML = config.html;
                playerWrapper.appendChild(p);
            }

            topPlayersContainer.appendChild(playerWrapper);
        });

        // Positions Block
        let firstSrc = '';
        let firstHtml = '';

        const positionRowsHTML = ['initial', 'medial', 'final', 'other']
            .map(pos => {
                const posDataA = a?.[pos];
                const posDataB = b?.[pos];
                if (!posDataA && !posDataB) return '';

                const aAudio = getTargetSrc(posDataA?.link);
                const bAudio = getTargetSrc(posDataB?.link);

                const highlightTargetPhoneme = (posPhoneme, basePhoneme) => {
                    if (!posPhoneme) return '';
                    if (!basePhoneme) return posPhoneme;

                    const norm = (s) => s.replace(/:/g, 'ː').trim();
                    const target = norm(basePhoneme);
                    const source = norm(posPhoneme);
                    const idx = source.indexOf(target);

                    if (idx === -1) return posPhoneme;

                    const before = posPhoneme.slice(0, idx);
                    const match = posPhoneme.slice(idx, idx + basePhoneme.length);
                    const after = posPhoneme.slice(idx + basePhoneme.length);
                    return `${before}<b>${match}</b>${after}`.replace(/:/g, 'ː');
                };



                const aHtml = posDataA
                    ? `<div class="head-word">${posDataA.text || ''}</div>${formatPhonemeHTML(highlightTargetPhoneme(posDataA.phoneme, a?.phoneme), 'a', true)}`
                    : '';
                const bHtml = posDataB
                    ? `<div class="head-word">${posDataB.text || ''}</div>${formatPhonemeHTML(highlightTargetPhoneme(posDataB.phoneme, b?.phoneme), 'b', false)}`
                    : '';



                if (!firstSrc) {
                    firstSrc = aAudio || bAudio || '';
                    firstHtml = aHtml || bHtml || '';
                }

                return `
                <div class="phoneme-position-row">
                    <span class="position-label">${pos.charAt(0).toUpperCase() + pos.slice(1)}</span>
                    <div class="position-audio-controls">
                        ${aAudio ? `<button type="button" class="j-pos-btn a-phone-btn" data-src="${escapeHtml(aAudio)}">
                            <span class="position-text">${aHtml}</span>
                        </button>` : ''}
                        ${bAudio ? `<button type="button" class="j-pos-btn b-phone-btn" data-src="${escapeHtml(bAudio)}">
                            <span class="position-text">${bHtml}</span>
                        </button>` : ''}
                    </div>
                </div>`;
            })
            .join('');

        // Assemble base Popup structure
        const divider = document.createElement('hr');
        divider.className = 'popup-divider';

        const positionsList = document.createElement('div');
        positionsList.className = 'popup-positions-list';
        positionsList.innerHTML = positionRowsHTML || '<p class="no-positions">No contextual examples available.</p>';

        // Shared Video Player Wrapper
        const sharedPlayerWrapper = document.createElement('div');
        sharedPlayerWrapper.className = 'phoneme-player shared-pos-player';

        // Create popupSharedVideo using createMediaCaching
        const sharedVideo = createMediaCaching(
            'video',
            'popupSharedVideo',
            '',
            firstSrc,
            sharedPlayerWrapper,
            PHONEME_DB_NAME
        );

        const sharedText = document.createElement('p');
        sharedText.id = 'popupSharedText';
        sharedText.innerHTML = firstHtml;
        sharedPlayerWrapper.appendChild(sharedText);

        positionsList.appendChild(sharedPlayerWrapper);
        popup.append(topPlayersContainer, divider, positionsList);

        // --- Dynamic Event Listeners Setup ---
        popup.querySelectorAll('.j-pos-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetSrc = btn.dataset.src;
                if (!targetSrc) return;

                if (sharedPlayerWrapper.style.display === 'none') {
                    sharedPlayerWrapper.style.display = 'block';
                }

                sharedVideo.scrollIntoView({
                    behavior: 'smooth',
                    block: 'end',
                    inline: 'nearest'
                });

                sharedText.innerHTML = btn.innerHTML;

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
            }, { signal: abortController.signal });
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
        abortController.abort();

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
    createHiddenElements();
    fetchResources(resources).then(() => {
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
        phonemeQuickPlayer.classList.toggle('active', checkbox.checked && !HIDDEN_VIDEO_PLAYER.src === '');
        HIDDEN_VIDEO_PLAYER.pause();
    }
    if (checkbox.checked) {
        document.querySelectorAll('.popup-container .popup-close-btn').forEach(btn => btn.click());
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