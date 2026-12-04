/**
 * Fetch JSON
 */
let APP_DATA = {};
const DICTATION_JSON_URL = '_data/dictation.json';
const MATCHUP_JSON_URL = '_data/matchup.json';
const REORDERING_JSON_URL = '_data/reordering.json';
const SORTING_JSON_URL = '_data/sorting.json';
const resources = [
    {
        key: 'DICTATION_JSON',
        url: IS_ONLINE
            ? PRJ_ROOT + DICTATION_JSON_URL
            : new URL('../' + DICTATION_JSON_URL, import.meta.url)
    },
    {
        key: 'MATCHUP_JSON',
        url: IS_ONLINE
            ? PRJ_ROOT + MATCHUP_JSON_URL
            : new URL('../' + MATCHUP_JSON_URL, import.meta.url)
    },
    {
        key: 'REORDERING_JSON',
        url: IS_ONLINE
            ? PRJ_ROOT + REORDERING_JSON_URL
            : new URL('../' + REORDERING_JSON_URL, import.meta.url)
    },
    {
        key: 'SORTING_JSON',
        url: IS_ONLINE
            ? PRJ_ROOT + SORTING_JSON_URL
            : new URL('../' + SORTING_JSON_URL, import.meta.url)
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

/**
 * DRAG AND DROP
 */
function initDragAndDropSystem() {
    // Shared state variables
    let draggedElement = null;
    let initialParent = null;
    let offsetX = 0;
    let offsetY = 0;

    // Helper: Find target TD under viewport coordinates (Matchup or Reordering)
    function getCellAtLocation(clientX, clientY) {
        const element = document.elementFromPoint(clientX, clientY);
        return element ? element.closest('.table-matchup td, .table-reordering td, .table-sorting td') : null;
    }

    // Helper: Shared logic to set up the element styles immediately on drag start
    function startDrag(element, clientX, clientY) {
        draggedElement = element;
        initialParent = element.parentElement;

        const rect = element.getBoundingClientRect();
        offsetX = clientX - rect.left;
        offsetY = clientY - rect.top;

        // Freeze dimensions to prevent compression layout bugs
        element.style.width = `${rect.width}px`;
        element.style.height = `${rect.height}px`;

        // Break out of layout containers straight to the body viewport
        element.style.position = 'fixed';
        element.style.left = `${clientX - offsetX}px`;
        element.style.top = `${clientY - offsetY}px`;
        element.style.zIndex = '1000';
        element.style.pointerEvents = 'none';

        document.body.appendChild(element);
        element.classList.add('dragging');
    }

    // Helper: Shared logic to clean up styles and drop the element
    function endDrag(clientX, clientY) {
        if (!draggedElement) return;

        draggedElement.classList.remove('dragging');
        draggedElement.style.position = '';
        draggedElement.style.left = '';
        draggedElement.style.top = '';
        draggedElement.style.width = '';
        draggedElement.style.height = '';
        draggedElement.style.zIndex = '';
        draggedElement.style.pointerEvents = '';

        const targetCell = getCellAtLocation(clientX, clientY);

        if (targetCell && targetCell !== initialParent) {
            const matchupTable = targetCell.closest('.table-matchup');
            const reorderingTable = targetCell.closest('.table-reordering');
            const sortingTable = targetCell.closest('.table-sorting');

            const initialCellIndex = initialParent.cellIndex;
            const targetCellIndex = targetCell.cellIndex;

            if (matchupTable) {
                // Matchup rules: Only allow if BOTH cells are the 2nd <td> of their respective rows

                if (initialCellIndex === 1 && targetCellIndex === 1) {
                    const targetWord = targetCell.querySelector('.game-word');
                    if (targetWord) {
                        initialParent.appendChild(targetWord);
                    }
                    targetCell.appendChild(draggedElement);
                } else {
                    initialParent.appendChild(draggedElement);
                }

            } else if (reorderingTable) {
                // Reordering rules: Only allow within the same <tr> row
                const initialRow = initialParent.closest('tr');
                const targetRow = targetCell.closest('tr');

                if (initialRow === targetRow) {
                    const tdInInitialRow = initialRow.cells;

                    if (initialCellIndex > targetCellIndex) {
                        // Loop from initial position down to target position
                        for (let i = initialCellIndex; i > targetCellIndex; i--) {
                            const prevWord = tdInInitialRow[i - 1].querySelector('.game-word');
                            if (prevWord) {
                                tdInInitialRow[i].appendChild(prevWord);
                            }
                        }
                    } else if (initialCellIndex < targetCellIndex) {
                        // Loop from initial position up to target position
                        for (let i = initialCellIndex; i < targetCellIndex; i++) {
                            const nextWord = tdInInitialRow[i + 1].querySelector('.game-word');
                            if (nextWord) {
                                tdInInitialRow[i].appendChild(nextWord);
                            }
                        }
                    }

                    // Drop the dragged element into its final destination cell
                    targetCell.appendChild(draggedElement);
                } else {
                    initialParent.appendChild(draggedElement);
                }
            } else if (sortingTable) {
                // Reordering rules: Only allow within the same <tr> row
                const initialRow = initialParent.closest('tr');
                const targetRow = targetCell.closest('tr');
                const numberSpanLast = initialParent.querySelectorAll('span').length;
                if (initialRow === targetRow && numberSpanLast > 1) {
                    targetCell.appendChild(draggedElement);
                } else {
                    initialParent.appendChild(draggedElement);
                }
            } else {
                initialParent.appendChild(draggedElement);
            }
        } else {
            // Revert back home if out of bounds or dropped on original parent
            initialParent.appendChild(draggedElement);
        }

        // Reset tracking references
        draggedElement = null;
        initialParent = null;
    }

    // ==========================================
    // DESKTOP EVENT DELEGATION
    // ==========================================
    document.body.addEventListener('mousedown', (e) => {
        // Only allow main/left-click (button === 0)
        if (e.button !== 0) return;

        // Do nothing if clicking directly on the audio play button
        if (e.target.closest('.audio_play_button')) return;

        const targetWord = e.target.closest('.game-word');
        if (targetWord) {
            startDrag(targetWord, e.clientX, e.clientY);
            e.preventDefault();
        }
    });

    document.body.addEventListener('mousemove', (e) => {
        if (!draggedElement || e.touches) return;
        draggedElement.style.left = `${e.clientX - offsetX}px`;
        draggedElement.style.top = `${e.clientY - offsetY}px`;
    });

    document.body.addEventListener('mouseup', (e) => {
        if (!draggedElement || e.touches) return;
        endDrag(e.clientX, e.clientY);
    });

    // ==========================================
    // MOBILE TOUCH EVENT DELEGATION
    // ==========================================
    document.body.addEventListener('touchstart', (e) => {
        // Do nothing if clicking directly on the audio play button
        if (e.target.closest('.audio_play_button')) return;

        const targetWord = e.target.closest('.game-word');
        if (targetWord) {
            const touch = e.touches[0];
            startDrag(targetWord, touch.clientX, touch.clientY);
            e.preventDefault();
        }
    }, { passive: false });

    document.body.addEventListener('touchmove', (e) => {
        if (!draggedElement) return;
        e.preventDefault(); // Lock viewport scrolling

        const touch = e.touches[0];
        draggedElement.style.left = `${touch.clientX - offsetX}px`;
        draggedElement.style.top = `${touch.clientY - offsetY}px`;
    }, { passive: false });

    document.body.addEventListener('touchend', (e) => {
        if (!draggedElement) return;
        const touch = e.changedTouches[0];
        endDrag(touch.clientX, touch.clientY);
    });
}


/**
 * CLICK ENTER inside INPUT (submit)
 */
function handleBodyKeydown(e) {
    const eTarget = e.target;

    if (eTarget.matches('.dictation-textbox')) {
        // Enter or Shift do the same thing
        if (e.key === 'Enter' || e.key === 'Shift') {
            e.preventDefault();
            const targetButton = eTarget.closest('table')?.querySelector('button');
            if (targetButton) {
                targetButton.click();
            }
        }
        // / or ? do the same thing
        else if (e.key === '/' || e.key === '?') {
            e.preventDefault();
            eTarget.textContent = eTarget.getAttribute('data-text') || '';
            const targetButton = eTarget.closest('table')?.querySelector('button');
            if (targetButton) {
                targetButton.click();
            }
        }
    }

    // Navigation and checkbox controls (global)
    if (e.key === ',' || e.key === 'P') {
        e.preventDefault();
        document.querySelector('button.slick-prev')?.click();
    } else if (e.key === '.' || e.key === 'N') {
        e.preventDefault();
        document.querySelector('button.slick-next')?.click();
    } else if (e.key === "'" || e.key === '"') {
        e.preventDefault();
        document.querySelector('#randomCheckbox')?.click();
    }
}


/**
 * CLICK
 */

function handleBodyClick(e) {
    // 1. Handle game audio click
    const gameAudio = e.target.closest('.audio_play_button');
    if (gameAudio) {
        const rawSrc = gameAudio.getAttribute('href');
        if (!rawSrc) return;

        if (rawSrc.startsWith('sound://') || rawSrc.includes('/asset/')) {
            e.preventDefault();
            e.stopPropagation();
            HIDDEN_AUDIO_PLAYER.loadAndPlay(gameAudio.href);
        } else {
            const match = rawSrc.match(/^([abc])-tts:\/\/(.+)$/);
            if (match) {
                e.preventDefault();
                e.stopPropagation();
                const [, prefix, rawWord] = match;
                const textToSpeak = decodeURIComponent(accentText(rawWord));
                if (!textToSpeak) return false;
                ttsSpeak(prefix, textToSpeak);

            }
        }


        return; // Exit early if we handled the audio click
    }

    // 2. Handle matchup check click
    const checkMatchupBtn = e.target.closest('.check-matchup-btn');
    if (checkMatchupBtn) {
        e.preventDefault();
        e.stopPropagation();

        checkMatchup(checkMatchupBtn)
    }

    // 3. Handle matchup check click
    const checkDictationBtn = e.target.closest('.check-dictation-btn');
    if (checkDictationBtn) {
        e.preventDefault();

        checkDictation(checkDictationBtn);
    }

    // 4. Handle matchup check click
    const checkReorderingBtn = e.target.closest('.check-reordering-btn');
    if (checkReorderingBtn) {
        e.preventDefault();

        checkReordering(checkReorderingBtn);
    }

    // 5. Handle matchup check click
    const checkSortingBtn = e.target.closest('.check-sorting-btn');
    if (checkSortingBtn) {
        e.preventDefault();

        checkSorting(checkSortingBtn);
    }

    // 6. Handle bookmark button click
    const bookmarkBtn = e.target.closest('.bookmark-btn');
    if (bookmarkBtn) {
        e.preventDefault();

        // 1. Toggle UI class
        bookmarkBtn.classList.toggle('is-active');
        const isBookmarked = bookmarkBtn.classList.contains('is-active');

        // 2. Extract data attributes
        const jsonObjectKey = bookmarkBtn.getAttribute('json-object');
        const jsonArrayKey = bookmarkBtn.getAttribute('json-array');
        const selectedExercise = parseInt(bookmarkBtn.getAttribute('json-selectedExercise'), 10);
        const actIndex = parseInt(bookmarkBtn.getAttribute('json-act-index'), 10);

        // 3. Update memory data structure (APP_DATA)
        const targetAct = APP_DATA?.[jsonObjectKey]?.[jsonArrayKey]?.[selectedExercise]?.a?.[0]?.act?.[actIndex];
        if (targetAct) {
            targetAct.isBookmarked = isBookmarked;
        }

        // 4. Persist updated data object back to localStorage
        if (jsonObjectKey && APP_DATA[jsonObjectKey]) {
            localStorage.setItem(jsonObjectKey, JSON.stringify(APP_DATA[jsonObjectKey]));
        }
    }

}







/**
 * SELECTORS
 */


// Global Configuration
let lastGameAudioCheckPlay = 1;

// Keep track of the random mode globally or within scope
let isRandomMode = false;
let isBookmarkMode = false;

function initSelectorGame() {
    const selector = document.getElementById('exercise-selector');
    if (!selector) return;

    const dropdownHeader = selector.querySelector('.dropdown-header');
    const dropdownList = selector.querySelector('.dropdown-list');
    const headerText = selector.querySelector('#headerText');
    const randomCheckbox = selector.querySelector('#randomCheckbox');

    const bookmarkCheckbox = selector.querySelector('#bookmarkCheckbox');

    // Toggle dropdown open/close state on header click
    dropdownHeader.addEventListener('click', (e) => {
        e.stopPropagation();
        selector.classList.toggle('open');
    });

    // Close dropdown when clicking outside the component
    document.addEventListener('click', (e) => {
        if (!selector.contains(e.target)) {
            selector.classList.remove('open');
        }
    });

    // Bind event to the random mode checkbox
    if (randomCheckbox) {
        randomCheckbox.addEventListener('change', (e) => {
            isRandomMode = e.target.checked;

            // Re-run execution only if an active dataset option value exists on the header element
            if (dropdownHeader.dataset.selectedValue) {
                handleCustomSelectorChange(dropdownHeader.dataset.selectedValue);
            }
        });
    }

    if (bookmarkCheckbox) {
        bookmarkCheckbox.addEventListener('change', (e) => {
            isBookmarkMode = e.target.checked;

            // Re-run execution only if an active dataset option value exists on the header element
            if (dropdownHeader.dataset.selectedValue) {
                handleCustomSelectorChange(dropdownHeader.dataset.selectedValue);
            }
        });
    }

    // Keep only the checkbox item row when re-initializing dynamic items
    const checkboxLabels = dropdownList.querySelectorAll('.checkbox-item');
    dropdownList.innerHTML = '';
    checkboxLabels.forEach(label => {
        dropdownList.appendChild(label);
    });

    const groupMapping = {
        'DICTATION_JSON': { label: 'Dictation', dataKey: 'dictation' },
        'MATCHUP_JSON': { label: 'Matchup', dataKey: 'matchup' },
        'REORDERING_JSON': { label: 'Reordering', dataKey: 'reordering' },
        'SORTING_JSON': { label: 'Sorting', dataKey: 'sorting' }
    };

    Object.keys(groupMapping).forEach(apiKey => {
        const groupInfo = groupMapping[apiKey];
        const exerciseList = APP_DATA[apiKey]?.[groupInfo.dataKey];

        if (exerciseList && Array.isArray(exerciseList) && exerciseList.length > 0) {
            const groupHeader = document.createElement('div');
            groupHeader.className = 'dropdown-group-header';
            groupHeader.textContent = groupInfo.label;
            dropdownList.appendChild(groupHeader);

            exerciseList.slice(0, -1).forEach((item, index) => {
                const baseText = item.exercise || `Exercise ${index + 1}`;

                const optionDiv = document.createElement('div');
                optionDiv.className = 'dropdown-item dynamic-item';
                optionDiv.textContent = baseText;
                optionDiv.dataset.value = JSON.stringify({ type: apiKey, index: index });

                optionDiv.addEventListener('click', (e) => {
                    e.stopPropagation(); // Stop parent element events
                    headerText.textContent = baseText;

                    // Track chosen option data directly on the header node for future access
                    dropdownHeader.dataset.selectedValue = optionDiv.dataset.value;

                    handleCustomSelectorChange(optionDiv.dataset.value);
                    selector.classList.remove('open'); // Close dropdown menu
                });

                dropdownList.appendChild(optionDiv);
            });
        }
    });
}

function handleCustomSelectorChange(valueStr) {
    if (!valueStr) return;

    cleanSliders();
    let navLinks = document.querySelector('.nav-links');

    if (navLinks) {
        navLinks.innerHTML = '';
    } else {
        navLinks = document.createElement('div');
        navLinks.className = 'nav-links';

        const container = document.querySelector('div.container');
        if (container) {
            container.appendChild(navLinks);
        }
    }

    const { type, index: selectedIndex } = JSON.parse(valueStr);

    const loaderMapping = {
        'DICTATION_JSON': loadDictation,
        'MATCHUP_JSON': loadMatchup,
        'REORDERING_JSON': loadReordering,
        'SORTING_JSON': loadSorting
    };

    const loaderFunction = loaderMapping[type];
    if (typeof loaderFunction === 'function') {
        Promise.resolve(loaderFunction(selectedIndex, navLinks, isRandomMode))
            .then(() => {
                initSliders();
            })
            .catch((err) => console.error("Error loading:", err));
    }
}















function loadDictation(selectedIndex, navLinks, isRandom) {
    const dictationData = APP_DATA.DICTATION_JSON.dictation;
    const selectedExercise = dictationData[selectedIndex];

    const bActs = selectedExercise.b?.[0]?.act || [];
    const aActs = selectedExercise.a?.[0]?.act || [];

    // Map the acts into a combined data array
    let dataAB = bActs.map((bAct, i) => {
        const aAct = aActs[i] || {};
        return {
            id: i,
            isBookmarked: aAct.isBookmarked ?? false,
            bAct: bAct,
            bAud: bAct.audio,
            aAud: aAct.audio,
            words: bAct.words || []
        };
    });

    // Filter bookmarked items if Bookmark Mode is enabled
    if (isBookmarkMode) {
        dataAB = dataAB.filter(item => item.isBookmarked === true);
    }

    // Shuffle array if Random Mode is enabled
    if (isRandom) {
        dataAB = shuffleArray(dataAB);
    }

    // Inject everything using the new dataAB array
    navLinks.innerHTML = `
        <div class="nav-links__list nav nav-tabs nav-tabs--slider" role="tablist">
            ${dataAB.map((_, i) => `
                <a class="nav-links__item" href="#">${i + 1}</a>
            `).join('')}
        </div>
        <div class="nav-links__content tab-content tab-content--slider">
            ${dataAB.map((item) => {
        const bAct = item.bAct;
        const bAud = item.bAud;
        const aAud = item.aAud;
        const words = item.words;

        // Determine the input layout based on selectedIndex
        let inputHtml = '';
        let dataText, textTTS;
        if (selectedIndex !== 1) {
            dataText = words[0]?.textbox?.split('|')[0] || '';
            textTTS = dataText;
            inputHtml = `<span contenteditable="true" class="dictation-textbox" type="text" spellcheck="false" data-text="${dataText}"></span>`;
        } else {
            dataText = words[1]?.textbox?.split('|')[0] || '';
            textTTS = `${words[0]?.value || ''} ${dataText}${words[2]?.value || ''}`;
            inputHtml = `
                        <span class="dictation-text">${words[0]?.value || ''}</span>
                        <span contenteditable="true" class="dictation-textbox" maxlength="${dataText?.length + 1}" style="width: ${dataText?.length * 0.7}em" type="text" spellcheck="false" data-text="${dataText}"></span>
                        <span class="dictation-text">${words[2]?.value || ''}</span>
                    `;
        }

        const textBoxWidth = `calc(min(${dataText?.length * 0.85}em, 100%))`;
        return `
                <div class="tab-pane">
                    <div class="tab-info">
                        <div class="bookmark-btn ${item.isBookmarked ? 'is-active' : ''}" 
                             json-object="DICTATION_JSON" 
                             json-array="dictation" 
                             json-selectedExercise="${selectedIndex}" 
                             json-act-index="${item.id}">
                        </div>
                        <table class="table-dictation" ${selectedIndex !== 1 ? `style="min-width: ${textBoxWidth}"` : ''}>
                            <tr>
                                <td>
                                    <span class="game-audio-index">
                ${bAud ? `<a class="game-audio sound audio_play_button icon-audio pron-uk" href="${AUDIO_PREFIX}${bAud.src}${AUDIO_FILE_TYPE}"></a>` : ''}
                ${aAud ? `<a class="game-audio sound audio_play_button icon-audio pron-us" href="${AUDIO_PREFIX}${aAud.src}${AUDIO_FILE_TYPE}"></a>` : ''}
                ${IS_IOS ? `
                    <a href="${iosShareTTS('Siri4Speaker', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
                    <a href="${iosShareTTS('SiriMonoSpeaker', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>`
                : `<a href="${ttsLink('b', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
                   <a href="${ttsLink('c', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>`}
                                    </span>
                                </td>
                                </tr><tr>
                               <td>
                                   ${inputHtml}
                               </td>
                            </tr>
                            <tr>
                                <td><button class="check-dictation-btn">Check</button></td>
                            </tr>
                        </table>
                    </div>
                </div>`;
    }).join('')}
        </div>
    `;
}


function checkDictation(checkBtn) {
    const table = checkBtn.closest('table');
    if (!table) return;
    if (lastGameAudioCheckPlay == 0) {
        lastGameAudioCheckPlay = 1;
    } else {
        lastGameAudioCheckPlay = 0;
    }
    HIDDEN_AUDIO_PLAYER.loadAndPlay(table.querySelectorAll('.game-audio')[lastGameAudioCheckPlay].href);
    const textboxInput = table.querySelector('.dictation-textbox');
    const wordInput = textboxInput.textContent.toLowerCase().replace(/[^a-z]/g, '');
    const wordData = textboxInput.getAttribute('data-text').toLowerCase().replace(/[^a-z]/g, '');
    if (wordInput === wordData) {
        textboxInput.style.borderColor = 'var(--border-color-success)';
    } else {
        textboxInput.style.borderColor = 'var(--border-color-error)';
    }
}









function loadMatchup(selectedIndex, navLinks, isRandom) {
    const matchupData = APP_DATA.MATCHUP_JSON.matchup;
    const selectedExercise = matchupData[selectedIndex];

    const bActs = selectedExercise.b?.[0]?.act || [];
    const aActs = selectedExercise.a?.[0]?.act || [];

    // Map the acts into a combined data array with normalized arrays
    let dataAB = bActs.map((bAct, i) => {
        const aAct = aActs[i] || {};

        return {
            id: i,
            isBookmarked: aAct.isBookmarked ?? false,
            bAudios: Array.isArray(bAct.audio) ? bAct.audio : (bAct.audio ? [bAct.audio] : []),
            aAudios: Array.isArray(aAct.audio) ? aAct.audio : (aAct.audio ? [aAct.audio] : []),
            words: Array.isArray(bAct.words) ? bAct.words : (bAct.words ? [bAct.words] : [])
        };
    });

    // Filter bookmarked items if Bookmark Mode is enabled
    if (isBookmarkMode) {
        dataAB = dataAB.filter(item => item.isBookmarked === true);
    }

    if (isRandom) {
        dataAB = shuffleArray(dataAB);
    }

    // Inject everything using the new dataAB array
    navLinks.innerHTML = `
            <div class="nav-links__list nav nav-tabs nav-tabs--slider" role="tablist">
                ${dataAB.map((_, i) => `
                    <a class="nav-links__item" href="#">${i + 1}</a>
                `).join('')}
            </div>
            <div class="nav-links__content tab-content tab-content--slider">
                ${dataAB.map((item) => {
        const { bAudios, aAudios, words } = item;
        const maxRows = Math.max(bAudios.length, aAudios.length, words.length);

        // 1. Create separate HTML arrays for audios and words
        let spanAudios = [];
        let spanWords = [];

        for (let j = 0; j < maxRows; j++) {
            const bAud = bAudios[j];
            const aAud = aAudios[j];
            const word = words[j];
            const textTTS = (aAud.src.includes('_gbs_') || aAud.src.includes('_uss_'))
                ? ''
                : aAud.src.split('_')[0];
            let ttsHTML = '';
            if (textTTS.length > 1) {
                IS_IOS ? ttsHTML = `
                    <a href="${iosShareTTS('Siri4Speaker', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
                    <a href="${iosShareTTS('SiriMonoSpeaker', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>`
                    : ttsHTML = `<a href="${ttsLink('b', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
                   <a href="${ttsLink('c', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>`
            }
            spanAudios.push(`
                            <span class="game-audio-index" index="${j}">
                ${bAud ? `<a class="game-audio sound audio_play_button icon-audio pron-uk" href="${AUDIO_PREFIX}${bAud.src}${AUDIO_FILE_TYPE}"></a>` : ''}
                ${aAud ? `<a class="game-audio sound audio_play_button icon-audio pron-us" href="${AUDIO_PREFIX}${aAud.src}${AUDIO_FILE_TYPE}"></a>` : ''}
                ${ttsHTML}
                            </span>
                        `);

            spanWords.push(`
                            <span class="game-word" index="${j}">${word?.text || ''}</span>
                        `);
        }

        // 2. Shuffle arrays
        spanAudios = shuffleArray(spanAudios);
        spanWords = shuffleArray(spanWords);

        // 3. Construct rowsHTML from the arrays
        let rowsHTML = '';
        for (let j = 0; j < maxRows; j++) {
            rowsHTML += `
                            <tr>
                                <td>${spanAudios[j] || ''}</td>
                                <td>${spanWords[j] || ''}</td>
                            </tr>
                        `;
        }

        return `
                        <div class="tab-pane">
                            <div class="tab-info">
                        <div class="bookmark-btn ${item.isBookmarked ? 'is-active' : ''}" 
                             json-object="MATCHUP_JSON" 
                             json-array="matchup" 
                             json-selectedExercise="${selectedIndex}" 
                             json-act-index="${item.id}">
                        </div>
                                <table class="table-matchup">
                                    ${rowsHTML}
                                    <tr><td colspan="2"><button class="check-matchup-btn">Check</button></td></tr>
                                </table>
                            </div>
                        </div>
                    `;
    }).join('')}
            </div>
    `;
}


function checkMatchup(checkBtn) {
    const rows = checkBtn.closest('table')?.querySelectorAll('tr');
    if (!rows) return;
    rows.forEach(row => {
        const audioSpan = row.querySelector('.game-audio-index');
        const wordSpan = row.querySelector('.game-word');

        // Ensure both elements exist and have the 'index' attribute
        if (audioSpan && wordSpan) {
            const audioIndex = audioSpan.getAttribute('index');
            const wordIndex = wordSpan.getAttribute('index');

            // console.log(wordSpan.innerHTML, audioIndex, wordIndex)

            if (audioIndex === wordIndex) {
                wordSpan.style.borderColor = 'var(--border-color-success)';
            } else {
                wordSpan.style.borderColor = 'var(--border-color-error)';
            }
        }
    });
}















function loadReordering(selectedIndex, navLinks, isRandom) {
    const reorderingData = APP_DATA.REORDERING_JSON.reordering;
    const selectedExercise = reorderingData[selectedIndex];

    const bActs = selectedExercise.b?.[0]?.act || [];
    const aActs = selectedExercise.a?.[0]?.act || [];

    // Map the acts into a combined data array
    let dataAB = bActs.map((bAct, i) => {
        const aAct = aActs[i] || {};
        return {
            id: i,
            isBookmarked: aAct.isBookmarked ?? false,
            bAct: bAct,
            bAud: bAct.audio,
            aAud: aAct.audio,
            valString: bAct.data?.[0]?.value || ''
        };
    });

    // Filter bookmarked items if Bookmark Mode is enabled
    if (isBookmarkMode) {
        dataAB = dataAB.filter(item => item.isBookmarked === true);
    }

    if (isRandom) {
        dataAB = shuffleArray(dataAB);
    }

    // Inject everything using the new dataAB array
    navLinks.innerHTML = `
        <div class="nav-links__list nav nav-tabs nav-tabs--slider" role="tablist">
            ${dataAB.map((_, i) => `
                <a class="nav-links__item" href="#">${i + 1}</a>
            `).join('')}
        </div>
        <div class="nav-links__content tab-content tab-content--slider">
            ${dataAB.map((item) => {
        const bAud = item.bAud;
        const aAud = item.aAud;

        const splitChar = selectedIndex === 0 ? '' : ' ';
        const data = item.valString ? item.valString.split(splitChar) : [];

        let dataHTML = data.map((char, index) => {
            return `<td><span class="game-word" ${selectedIndex === 0 ? `style="width: 2em;"` : ''} text-value="${data.join(' ')}">${char}</span></td>`;
        });

        dataHTML = shuffleArray(dataHTML);
        const inputHtml = dataHTML.join('');
        const textTTS = item.valString;

        return `
                <div class="tab-pane">
                    <div class="tab-info">
                        <div class="bookmark-btn ${item.isBookmarked ? 'is-active' : ''}" 
                             json-object="REORDERING_JSON" 
                             json-array="reordering" 
                             json-selectedExercise="${selectedIndex}" 
                             json-act-index="${item.id}">
                        </div>
                        <table class="table-reordering">
                            <tr>
                                <td>
                                    <span class="game-audio-index">
                ${bAud ? `<a class="game-audio sound audio_play_button icon-audio pron-uk" href="${AUDIO_PREFIX}${bAud.src}${AUDIO_FILE_TYPE}"></a>` : ''}
                ${aAud ? `<a class="game-audio sound audio_play_button icon-audio pron-us" href="${AUDIO_PREFIX}${aAud.src}${AUDIO_FILE_TYPE}"></a>` : ''}
                ${IS_IOS ? `
                    <a href="${iosShareTTS('Siri4Speaker', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
                    <a href="${iosShareTTS('SiriMonoSpeaker', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>`
                : `<a href="${ttsLink('b', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
                   <a href="${ttsLink('c', textTTS)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>`}
                                    </span>
                                </td>
                            </tr>
                            <tr>
                                ${inputHtml}
                            </tr>
                            <tr>
                                <td><button class="check-reordering-btn">Check</button></td>
                            </tr>
                        </table>
                    </div>
                </div>`;
    }).join('')}
        </div>
    `;
}

function checkReordering(checkBtn) {
    const table = checkBtn.closest('table');
    if (!table) return;
    if (lastGameAudioCheckPlay == 0) {
        lastGameAudioCheckPlay = 1;
    } else {
        lastGameAudioCheckPlay = 0;
    }
    HIDDEN_AUDIO_PLAYER.loadAndPlay(table.querySelectorAll('.game-audio')[lastGameAudioCheckPlay].href);
    const gameWords = table.querySelectorAll('.game-word');
    gameWords.forEach((gameWord, index) => {
        const gameWordValues = gameWord.getAttribute('text-value')?.split(' ') || null;
        const gameWordValue = gameWordValues[index];
        const gameWordText = gameWord.textContent.trim();
        if (gameWordValue === gameWordText) {
            gameWord.style.borderColor = 'var(--border-color-success)';
        } else {
            gameWord.style.borderColor = 'var(--border-color-error)';
        }
    });
}














function loadSorting(selectedIndex, navLinks, isRandom) {
    const reorderingData = APP_DATA.SORTING_JSON.sorting;
    const selectedExercise = reorderingData[selectedIndex];

    const bActs = selectedExercise.b?.[0]?.act || [];
    const aActs = selectedExercise.a?.[0]?.act || [];

    let dataAB = [];
    const maxLength = Math.max(bActs.length, aActs.length);
    for (let i = 0; i < maxLength; i++) {
        const bAct = bActs[i];
        const aAct = aActs[i];

        // Safely stringify the 'words' arrays to compare their values and ordering
        const bWordsStr = bAct?.words ? JSON.stringify(bAct.words) : null;
        const aWordsStr = aAct?.words ? JSON.stringify(aAct.words) : null;

        const isMatch = bWordsStr && aWordsStr && bWordsStr === aWordsStr;
        const isBookmarked = aAct?.isBookmarked ?? bAct?.isBookmarked ?? false;

        if (isMatch) {
            dataAB.push({ ...bAct, lang: "British and American English", id: i, isBookmarked: isBookmarked });
        } else {
            if (bAct) {
                dataAB.push({ ...bAct, lang: "British English", id: i, isBookmarked: isBookmarked });
            }
            if (aAct) {
                dataAB.push({ ...aAct, lang: "American English", id: i, isBookmarked: isBookmarked });
            }
        }
    }

    // Filter bookmarked items if Bookmark Mode is enabled
    if (isBookmarkMode) {
        dataAB = dataAB.filter(item => Boolean(item.isBookmarked));
    }

    // Shuffle array if Random Mode is enabled
    if (isRandom) {
        dataAB = shuffleArray(dataAB);
    }

    // Inject everything using the new dataAB array
    navLinks.innerHTML = `
        <div class="nav-links__list nav nav-tabs nav-tabs--slider" role="tablist">
            ${dataAB.map((_, i) => `
                <a class="nav-links__item" href="#">${i + 1}</a>
            `).join('')}
        </div>
        <div class="nav-links__content tab-content tab-content--slider">
            ${dataAB.map((item) => {
        let words = item.words || [];
        words = shuffleArray(words);

        // Split the array into two halves
        let halfLength = Math.ceil(words.length / 2);
        let firstHalf = words.slice(0, halfLength);
        let secondHalf = words.slice(halfLength);

        // Map each item to its span template literal string
        let td1Spans = firstHalf.map(item => `
            <span class="game-word" index="${item.box}">
                ${IS_IOS ? `
                    <a href="${iosShareTTS('Siri4Speaker', item.value)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
                    <a href="${iosShareTTS('SiriMonoSpeaker', item.value)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>`
                : `<a href="${ttsLink('b', item.value)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
                   <a href="${ttsLink('c', item.value)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>`}
                   ${item.value}</span>
            `).join('');

        let td2Spans = secondHalf.map(item => `
            <span class="game-word" index="${item.box}">
                ${IS_IOS ? `
                    <a href="${iosShareTTS('Siri4Speaker', item.value)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
                    <a href="${iosShareTTS('SiriMonoSpeaker', item.value)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>`
                : `<a href="${ttsLink('b', item.value)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
                   <a href="${ttsLink('c', item.value)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>`}
                   ${item.value}</span>
            `).join('');

        return `
                <div class="tab-pane">
                    <div class="tab-info">
                        <div class="bookmark-btn ${item.isBookmarked ? 'is-active' : ''}" 
                             json-object="SORTING_JSON" 
                             json-array="sorting" 
                             json-selectedExercise="${selectedIndex}" 
                             json-act-index="${item.id}">
                        </div>
                        <table class="table-sorting">
                            <tr style="font-size: 1.25em;"><td colspan="2"><span>${item.lang}</span></td></tr>
                            <tr style="font-size: 1.5em;">
                                <td><span>${item.title[0].text}</span></td>
                                <td><span>${item.title[1].text}</span></td>
                            </tr>
                            <tr><td class="column-words">${td1Spans}</td><td class="column-words">${td2Spans}</td></tr>
                            <tr>
                                <td colspan="2"><button class="check-sorting-btn">Check</button></td>
                            </tr>
                        </table>
                    </div>
                </div>`;
    }).join('')}
        </div>
    `;
}
function checkSorting(checkBtn) {
    const table = checkBtn.closest('table');
    if (!table) return;
    const gameWords = table.querySelectorAll('.game-word');
    gameWords.forEach((gameWord) => {
        const gameWordIndex = parseInt(gameWord.getAttribute('index'), 10);
        const boxIndex = gameWord.closest('td')?.cellIndex + 1;
        // console.log(gameWord.innerHTML, gameWordIndex, boxIndex);
        if (gameWordIndex === boxIndex) {
            gameWord.style.borderColor = 'var(--border-color-success)';
        } else {
            gameWord.style.borderColor = 'var(--border-color-error)';
        }
    });
}






/**
 * Slider
 */
let focusTimeout = null;

function cleanSliders() {

    const navLinksSelector = '.nav-links';
    const navSlidesSelector = '.nav-tabs--slider';
    const contentSlidesSelector = '.tab-content--slider';

    const $containers = $(navLinksSelector);

    $containers.each(function () {
        const $container = $(this);
        const $navSlides = $container.find(navSlidesSelector);
        const $contentSlides = $container.find(contentSlidesSelector);

        if ($navSlides.hasClass('slick-initialized')) {
            $navSlides.slick('unslick');
        }
        if ($contentSlides.hasClass('slick-initialized')) {
            $contentSlides.slick('unslick');
        }

        $navSlides.off().empty();
        $contentSlides.off().empty();
    });
}

function initSliders() {
    const navLinksSelector = '.nav-links';
    const navSlidesSelector = '.nav-tabs--slider';
    const contentSlidesSelector = '.tab-content--slider';

    const $containers = $(navLinksSelector);

    $containers.each(function () {
        const $container = $(this);
        const $navSlides = $container.find(navSlidesSelector);
        const $contentSlides = $container.find(contentSlidesSelector);

        if (!$navSlides.length || !$contentSlides.length) return;

        let navSTS = isPhone() ? 7 : 21;
        const actualSlideCount = $navSlides.children().length;
        if (actualSlideCount < navSTS) {
            navSTS = actualSlideCount;
        }

        $navSlides.slick({
            slidesToShow: navSTS,
            slidesToScroll: 1,
            asNavFor: contentSlidesSelector,
            centerMode: true,
            centerPadding: '0px',
            focusOnSelect: true,
            dots: false,
            arrows: false,
            infinite: true
        });

        $contentSlides.on('afterChange', function (event, slick, currentSlide) {
            if (focusTimeout) clearTimeout(focusTimeout);

            focusTimeout = setTimeout(() => {
                lastGameAudioCheckPlay = 1;
                const $currentSlide = $(slick.$slides.get(currentSlide));

                if ($currentSlide.length) {
                    if ($currentSlide.attr('aria-hidden') === 'true') {
                        $currentSlide.removeAttr('aria-hidden');
                    }

                    HIDDEN_AUDIO_PLAYER.loadAndPlay($currentSlide.find('.game-audio').eq(lastGameAudioCheckPlay)[0].href);
                    $currentSlide.find('.dictation-textbox').trigger('focus');
                }
            }, 100);
        }).slick({
            slidesToShow: 1,
            slidesToScroll: 1,
            arrows: true,
            dots: false,
            infinite: true,
            asNavFor: navSlidesSelector,
            draggable: false,
            swipe: true,
            touchMove: true,
            swipeToSlide: true
        });

        lastGameAudioCheckPlay = 1;
        const $firstSlide = $contentSlides.find('[data-slick-index="0"]');

        if ($firstSlide.length) {
            try {
                HIDDEN_AUDIO_PLAYER.loadAndPlay($firstSlide.find('.game-audio')?.eq(lastGameAudioCheckPlay)[0].href);
                $firstSlide.find('.dictation-textbox')?.first()?.trigger('focus');
            } catch (e) { }
        }
    });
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
        // console.log('All resources loaded:', APP_DATA);
        initSelectorGame();
    });
    initDragAndDropSystem();
    document.addEventListener('click', handleBodyClick, false); // click, keydown, and mousedown are automatically bubble
    document.addEventListener('keydown', handleBodyKeydown);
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