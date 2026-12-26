/**
 * Fetch JSON
 */
let APP_DATA = {};
const JSON_5000_DATA_URL = '_data/5000.json';
const resources = [
    {
        key: 'JSON_5000_DATA',
        url: IS_ONLINE
            ? PRJ_ROOT + JSON_5000_DATA_URL
            : new URL('../' + JSON_5000_DATA_URL, import.meta.url)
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
 * 
 * Routing ERROR href|src ./ to ./asset/dictIndex/
 * 
 */
window.addEventListener('error', function (e) {
    if (e.message) return; // Ignore JS execution errors

    const target = e.target;

    const dictIndex = target.closest('.dict-details')?.getAttribute('dict-index');
    if (!dictIndex) return;

    if (target.dataset.fallbackAttempted) return;
    target.dataset.fallbackAttempted = "true";

    const appendIndexToPath = (originalPath) => {
        if (originalPath.includes('asset/')) {
            return originalPath;
        }
        return `${ASSET_PREFIX}${dictIndex}/${originalPath}`;
    };

    if (target.tagName === 'IMG') {
        const rawSrc = target.getAttribute('src');
        const newSrc = appendIndexToPath(rawSrc);
        target.src = newSrc;
    }
    else if (target.tagName === 'SCRIPT') {
        const rawSrc = target.getAttribute('src');
        const newScript = document.createElement('script');
        newScript.src = appendIndexToPath(rawSrc);
        newScript.dataset.fallbackAttempted = "true";
        target.parentNode.insertBefore(newScript, target);
        target.remove();
    }
    else if (target.tagName === 'LINK' && target.rel === 'stylesheet') {
        const rawHref = target.getAttribute('href');
        target.href = appendIndexToPath(rawHref);
    }
}, true);




/**
 * 
 * DOMContentLoaded
 * 
 */

document.addEventListener('DOMContentLoaded', () => {
    createHiddenElements();
    fetchResources().then(() => {
        // console.log('All resources fetched and cached:', APP_DATA);
        initDictDetailsProcessor();
    });
}, { once: true });





function initDictDetailsProcessor() {
    if (!APP_DATA || !APP_DATA.JSON_5000_DATA) return;

    const dictTemplatesHtml = APP_DATA.JSON_5000_DATA.map((item, index) => {
        const cat = item.category;
        const lvl = item.level;
        const len = item.length;

        return `
        <div class="dict-details un-active" dict-index="0" data-ox${cat}="${lvl}" data-level-index="${index}">
            <div class="dict-header">Category: ${cat} | Level: ${lvl.toUpperCase()} - ${len} words</div>
            <div class="dict-content">
                <ul class="top-g">
                    <!-- contains nothing yet -->
                </ul>
            </div>
        </div>
        `;
    }).join('');

    document.body.insertAdjacentHTML('beforeend', dictTemplatesHtml);
}




function processDictDetail(dictDetail) {
    const dictIndex = dictDetail.getAttribute('dict-index');
    if (!dictIndex) return;

    dictDetail.querySelectorAll('link').forEach(el => prependAssetPath(el, 'href', dictIndex));
    dictDetail.querySelectorAll('img').forEach(el => prependAssetPath(el, 'src', dictIndex));
    dictDetail.querySelectorAll('script').forEach(el => prependAssetPath(el, 'src', dictIndex));
    dictDetail.querySelectorAll('a').forEach(updateAnchorHref);
}
function prependAssetPath(element, attribute, dictIndex) {
    const currentValue = element.getAttribute(attribute);
    if (currentValue && !currentValue.includes('asset/')) {
        element.setAttribute(attribute, `${ASSET_PREFIX}${dictIndex}/${currentValue}`);
    }
}

function updateAnchorHref(anchorElement) {
    const currentHref = anchorElement.getAttribute('href');
    if (currentHref && currentHref.startsWith('entry://')) {
        anchorElement.setAttribute('href', currentHref.replace('entry://', '/entry/'));
    }
}

















/**
 * 
 * Global click
 * 
 */

document.addEventListener('click', (e) => {

    // Chỉ ghi nhận thông tin, không preventDefault.
    handleAudioPlayButtonClick(e);

    if (
        handleAutoPlayLastTypeBtnClick(e) ||
        handleAutoPlayAllBtnClick(e)
    ) {
        return;
    }

    handleTopicBookmarkBtnClick(e) ||
        toggleDictHead(e) ||
        handleTopicDetailsClick(e) ||
        handleLinkClick(e) ||
        handleExampleSentenceClick(e);
});

// --- Handlers ---







/**
 * Render HTML for an individual word item.
 * Includes word details, phonetic symbols, audio links, platform-specific TTS, and bookmark button.
 */
function renderWordItemHtml(word, wordIndexInLevel, cat, lvl, levelIndexAttr) {
    const cleanWord = word[0].replace(/‧/g, '');
    const rawWord = word[0];
    const partOfSpeech = word[1];

    const ukSound = word[2] ? word[2][0] : '';
    const ukPhon = word[2] ? word[2][1] : '';
    const usSound = word[3] ? word[3][0] : '';
    const usPhon = word[3] ? word[3][1] : '';

    const isBookmarked = word[4] === true;

    let otherButtonsHtml = '';

    // Platform detection: render iOS or default TTS controls
    if (!IS_IOS) {
        otherButtonsHtml = `
        <div>
            <a class="sound audio_play_button icon-audio define-word oald-define"> </a>
            <a href="${ttsLink('a', cleanWord)}" class="sound audio_play_button icon-audio pron-us pron-a-tts"> </a>
            <a href="${ttsLink('b', cleanWord)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
            <a href="${ttsLink('c', cleanWord)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>
        </div>
        `;
    } else {
        otherButtonsHtml = `
        <div>
            <a class="sound audio_play_button icon-audio define-word oald-define"> </a>
            <a href="${iosShareTTS('Siri4Speaker', cleanWord)}" class="sound audio_play_button icon-audio pron-us pron-b-tts"> </a>
            <a href="${iosShareTTS('SiriMonoSpeaker', cleanWord)}" class="sound audio_play_button icon-audio pron-us pron-c-tts"> </a>
            <a href="${iosShareTTS('SafariDefine', cleanWord)}" class="sound audio_play_button icon-audio define-word ios-define"> </a>
        </div>
        `;
    }

    return `
    <li class="word-info" data-hw="${cleanWord}" data-ox${cat}="${lvl}">
        <div class="bookmark-btn ${isBookmarked ? 'is-active' : ''}" 
             level-index="${levelIndexAttr}" 
             word-index="${wordIndexInLevel}">
        </div>
        <span class="pos">${partOfSpeech}</span>
        <span class="word-text">${cleanWord}</span>
        <span class="word-text-hyphen">${rawWord}</span>
        <div>
            <a href="${AUDIO_PREFIX}${ukSound}${AUDIO_FILE_TYPE}" class="sound audio_play_button icon-audio pron-uk"> </a>
            <span class="phon">/${ukPhon}/</span>
            <a href="${AUDIO_PREFIX}${usSound}${AUDIO_FILE_TYPE}" class="sound audio_play_button icon-audio pron-us"> </a>
            <span class="phon">/${usPhon}/</span>
        </div>
        ${otherButtonsHtml}
    </li>
    `;
}

/**
 * Generate Bookmarked group HTML containing all bookmarked words (word[4] === true).
 * This group has no word count limit.
 */
function renderBookmarkedGroupHtml(allWords, cat, lvl, levelIndexAttr) {
    // Filter bookmarked words while preserving their original index in levelData.words
    const bookmarkWords = allWords
        .map((word, index) => ({ word, index }))
        .filter(item => item.word[4] === true);

    // if (bookmarkWords.length === 0) return '';

    const listWordsHtml = bookmarkWords
        .map(item => renderWordItemHtml(item.word, item.index, cat, lvl, levelIndexAttr))
        .join('');

    return `
    <div class="topic-details un-active bookmarked-topic">
        <div class="topic-header">
            <span class="topic-header-title">📕 <sub>${bookmarkWords.length} words</sub></span>
            <div class="topic-header-actions">
                <div class="symbols" htag="div" hclass="symbols">
                    <a href="/entry/@ox${cat}&amp;level=${lvl}">
                        <div class="icon ox3ksym_${lvl}">&nbsp;</div>
                    </a>
                </div>
                <button class="auto-play-last-type-btn" type="button"></button>
                <button class="auto-play-all-btn" type="button"></button>
                <button class="hidden-topicwords-btn" type="button"></button>
                <button class="shuffle-topics-btn" type="button"></button>
            </div>
        </div>
        <ul class="top-g">${listWordsHtml}</ul>
    </div>
    `;
}

/**
 * Toggle visibility of dictionary headers and lazy-load word lists on demand.
 */
function toggleDictHead(e) {
    // Ignore clicks targeting button elements inside the header
    if (e.target.closest('button')) return false;

    // Identify if the clicked element is a category or group header
    const dictHead = e.target.closest('.dict-header');
    if (!dictHead) return false;

    e.preventDefault();

    // Find the closest wrapper container for the clicked header
    const dictDe = dictHead.closest('.dict-details');
    if (!dictDe) return false;

    // Toggle visibility state of the current block
    dictDe.classList.toggle('un-active');

    // Lazy load logic: Triggered if clicking a .dict-details header containing a data-level-index
    if (dictDe.classList.contains('dict-details') && dictDe.hasAttribute('data-level-index')) {
        const levelIndexAttr = dictDe.getAttribute('data-level-index');
        const targetContainer = dictDe.querySelector('.dict-content > .top-g');

        // Check if the container is empty or contains only the initial placeholder comment
        if (targetContainer && targetContainer.innerHTML.trim().startsWith('<!--')) {
            const levelData = APP_DATA.JSON_5000_DATA[levelIndexAttr];
            if (!levelData) return false;

            const words = levelData.words || [];
            const cat = levelData.category;
            const lvl = levelData.level;

            // 1. Generate HTML for the Bookmarked group (unlimited count)
            const bookmarkedGroupHtml = renderBookmarkedGroupHtml(words, cat, lvl, levelIndexAttr);

            // 2. Chunk words array into groups (35 words per group default)
            const groups = [];
            let currentGroup = [];

            for (let i = 0; i < words.length; i++) {
                // Store object containing original index and word data
                currentGroup.push({ word: words[i], index: i });

                if (currentGroup.length === 35 || i === words.length - 1) {
                    const remainingWordsCount = words.length - (i + 1);

                    if (remainingWordsCount > 0 && remainingWordsCount < 20) {
                        // Merge trailing words if remainder is less than 20
                        const remainingItems = words.slice(i + 1).map((w, idx) => ({
                            word: w,
                            index: i + 1 + idx
                        }));
                        currentGroup = currentGroup.concat(remainingItems);
                        groups.push(currentGroup);
                        break;
                    }

                    groups.push(currentGroup);
                    currentGroup = [];
                }
            }

            // 3. Generate structural HTML layout for each word chunk group
            const listGroupWordsHtml = groups.map((group, gIdx) => {
                const groupNumber = gIdx + 1;
                const wordsCount = group.length;

                const listWordsHtml = group
                    .map(item => renderWordItemHtml(item.word, item.index, cat, lvl, levelIndexAttr))
                    .join('');

                return `
                <div class="topic-details un-active">
                    <div class="topic-header">
                        <span class="topic-header-title">📓 ${String(groupNumber).padStart(2, '0')} <sub>${wordsCount} words</sub></span>
                        <div class="topic-header-actions">
                            <div class="symbols" htag="div" hclass="symbols">
                                <a href="/entry/@ox${cat}&amp;level=${lvl}">
                                    <div class="icon ox3ksym_${lvl}">&nbsp;</div>
                                </a>
                            </div>
                            <button class="auto-play-last-type-btn" type="button"></button>
                            <button class="auto-play-all-btn" type="button"></button>
                            <button class="hidden-topicwords-btn" type="button"></button>
                            <button class="shuffle-topics-btn" type="button"></button>
                        </div>
                    </div>
                    <ul class="top-g">${listWordsHtml}</ul>
                </div>
                `;
            }).join('');

            // Inject both Bookmarked section and standard groups into the target container
            targetContainer.innerHTML = bookmarkedGroupHtml + listGroupWordsHtml;
        }

        // Accordion behavior: Close all other main category blocks when this one is opened
        if (!dictDe.classList.contains('un-active')) {
            document.querySelectorAll('.dict-details').forEach(el => {
                if (el !== dictDe) {
                    el.classList.add('un-active');
                }
            });
            dictDe.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }
    }
    return true;
}














/**
 * Handle bookmark button click events.
 * Toggles bookmark status, updates APP_DATA, updates DOM (Bookmarked section), and syncs to localStorage.
 */
function handleTopicBookmarkBtnClick(e) {
    const bookmarkBtn = e.target.closest('.bookmark-btn');
    if (!bookmarkBtn) return false;

    e.preventDefault();

    // 1. Toggle UI class and capture status
    bookmarkBtn.classList.toggle('is-active');
    const isBookmarked = bookmarkBtn.classList.contains('is-active');

    // 2. Extract data attributes level-index and word-index
    const levelIndex = bookmarkBtn.getAttribute('level-index');
    const wordIndex = parseInt(bookmarkBtn.getAttribute('word-index'), 10);

    if (levelIndex === null || isNaN(wordIndex)) return true;

    // 3. Update memory data structure (APP_DATA)
    const levelData = APP_DATA?.JSON_5000_DATA?.[levelIndex];
    if (!levelData || !levelData.words || !levelData.words[wordIndex]) return true;

    const targetWord = levelData.words[wordIndex];
    targetWord[4] = isBookmarked;

    // Persist updated data back to localStorage
    const resourceKey = resources[0]?.key || 'JSON_5000_DATA';
    localStorage.setItem(resourceKey, JSON.stringify(APP_DATA.JSON_5000_DATA));

    // 4. Update UI: Sync state across identical word nodes (e.g., both inside standard group and bookmarked group)
    const allMatchingBtns = document.querySelectorAll(
        `.bookmark-btn[level-index="${levelIndex}"][word-index="${wordIndex}"]`
    );
    allMatchingBtns.forEach(btn => {
        if (btn !== bookmarkBtn) {
            btn.classList.toggle('is-active', isBookmarked);
        }
    });

    // 5. Dynamic update of the Bookmarked topic block DOM
    const dictDetail = document.querySelector(`.dict-details[data-level-index="${levelIndex}"]`);
    if (!dictDetail) return true;

    const targetContainer = dictDetail.querySelector('.dict-content > .top-g');
    if (!targetContainer) return true;

    let bookmarkedTopic = targetContainer.querySelector('.bookmarked-topic');

    // If Bookmarked topic block doesn't exist yet, render it dynamically
    if (!bookmarkedTopic && isBookmarked) {
        const cat = levelData.category;
        const lvl = levelData.level;
        const bookmarkedHtml = renderBookmarkedGroupHtml(levelData.words, cat, lvl, levelIndex);

        if (bookmarkedHtml) {
            targetContainer.insertAdjacentHTML('afterbegin', bookmarkedHtml);
        }
        return true;
    }

    if (bookmarkedTopic) {
        const bookmarkedList = bookmarkedTopic.querySelector('.top-g');
        const cleanWord = targetWord[0].replace(/‧/g, '');

        if (isBookmarked) {
            // Check if item already exists in the bookmarked list to prevent duplicate insertion
            const existingItem = bookmarkedList.querySelector(`li[data-hw="${cleanWord}"]`);
            if (!existingItem) {
                const wordHtml = renderWordItemHtml(
                    targetWord,
                    wordIndex,
                    levelData.category,
                    levelData.level,
                    levelIndex
                );
                bookmarkedList.insertAdjacentHTML('beforeend', wordHtml);
            }
        } else {
            // Remove item from bookmarked list if un-bookmarked
            const itemToRemove = bookmarkedList.querySelector(
                `.bookmark-btn[word-index="${wordIndex}"]`
            )?.closest('li');

            if (itemToRemove) {
                itemToRemove.remove();
            }
        }

        // Update header count or remove the bookmarked container if empty
        const remainingItems = bookmarkedList.querySelectorAll('li').length;
        const countSpan = bookmarkedTopic.querySelector('.topic-header-title sub');

        /* if (remainingItems > 0) {
            if (countSpan) {
                countSpan.textContent = `${remainingItems} words`;
            }
        } else {
            // Remove the entire Bookmarked topic section if no words remain
            bookmarkedTopic.remove();
        } */

        if (countSpan) {
            countSpan.textContent = `${remainingItems} words`;
        }
    }

    return true;
}


























const playAudioInEntry = (entry) => {
    entry.querySelector('.pron-us')?.click();
}


const playAudioUsBrEntry = (entry) => {
    if (!entry) return;
    const selectors = ['.pron-us:not([href*="tts://"])', '.pron-uk:not([href*="tts://"])'];

    // Find matching buttons strictly in the order of the selectors array (.pron-us first, then .pron-uk)
    const buttons = selectors
        .map(selector => entry.querySelector(selector))
        .filter(btn => btn !== null);

    if (buttons.length === 0) return;

    // Find the index of the button that was clicked last
    const lastClickedIndex = buttons.findIndex(btn => btn.getAttribute('data-last-click') === 'true');
    let targetIndex = lastClickedIndex + 1;

    // Reset to the first button if out of bounds or no previous click found
    if (targetIndex >= buttons.length || targetIndex <= 0) {
        targetIndex = 0;
    }

    // Reset all buttons in this group
    buttons.forEach(btn => btn.setAttribute('data-last-click', 'false'));

    // Click target and mark it as true
    const targetBtn = buttons[targetIndex];
    targetBtn.click();
    targetBtn.setAttribute('data-last-click', 'true');
};

const playTTSInEntry = (entry) => {
    if (!entry) return;
    if (IS_IOS) {
        const targetBtn = entry.querySelector('.pron-c-tts');
        if (!targetBtn) return;
        targetBtn.click();
    } else {
        const selectors = ['.pron-c-tts', '.pron-b-tts', '.pron-a-tts'];

        // Find all matching buttons strictly in the order of the selectors array
        const buttons = selectors
            .map(selector => entry.querySelector(selector))
            .filter(btn => btn !== null);

        if (buttons.length === 0) return;

        // Find the index of the button that was clicked last
        const lastClickedIndex = buttons.findIndex(btn => btn.getAttribute('data-last-click') === 'true');
        let targetIndex = lastClickedIndex + 1;

        // Reset to the first button if out of bounds or no previous click found
        if (targetIndex >= buttons.length || targetIndex <= 0) {
            targetIndex = 0;
        }

        // Reset all buttons in this group
        buttons.forEach(btn => btn.setAttribute('data-last-click', 'false'));

        // Click target and mark it as true
        const targetBtn = buttons[targetIndex];
        targetBtn.click();
        targetBtn.setAttribute('data-last-click', 'true');
    }
};

function handleTopicDetailsClick(e) {
    const topicDetails = e.target.closest('.topic-details');
    if (!topicDetails) return false;

    // 1. Handle clicking inside .topic-header
    const topicHeader = e.target.closest('.topic-header');
    if (topicHeader) {
        if (e.target.closest('.hidden-topicwords-btn')) {
            e.preventDefault();
            topicDetails.classList.toggle('hidden-topicwords');
            return true;
        }

        if (e.target.closest('.shuffle-topics-btn')) {
            e.preventDefault();
            const listContainer = topicDetails.querySelector('.top-g');
            if (listContainer) {
                const items = Array.from(listContainer.querySelectorAll('li[data-hw]'));
                for (let i = items.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [items[i], items[j]] = [items[j], items[i]];
                }
                items.forEach(item => listContainer.appendChild(item));
            }
            return true;
        }

        if (!e.target.closest('.topic-header-actions')) {
            e.preventDefault();
            topicDetails.classList.toggle('un-active');
            return true;
        }

        return false;
    }

    // 2. Handle clicking on .word-text inside .hidden-topicwords
    const wordText = e.target.closest('.hidden-topicwords .word-text');
    if (wordText) {
        const entry = wordText.closest('li[data-hw]');
        if (!entry) return false;

        e.preventDefault();
        entry.querySelectorAll('span').forEach(span => {
            span.classList.toggle('re-activate');
        });
        playAudioInEntry(entry);
        return true;
    }






    // 3. Handle clicking on .oald-define
    const oaldDefine = e.target.closest('.oald-define');
    if (oaldDefine) {
        e.preventDefault();

        // Target the individual entry element (li[data-hw]) instead of topicDetails
        const entry = oaldDefine.closest('li[data-hw]');
        if (!entry) return false;

        entry.classList.toggle('show-define');

        // Check if .entry-define element already exists inside this entry

        playAudioInEntry(entry);
        let entryDefine = entry.querySelector('.entry-define');
        if (!entryDefine) {
            entryDefine = document.createElement('div');
            entryDefine.className = 'entry-define';

            // Get data-hw directly from the entry element
            const dataHw = entry.getAttribute('data-hw') || '';
            const srcPath = `${ENTRY_PREFIX}${dataHw}`;

            // Fetch the content asynchronously
            // Helper function to try loading .html first, then fallback to original srcPath
            const fetchWithFallback = async (path) => {
                try {
                    const response = await fetch(`${path}.html`);
                    if (response.ok) return response;
                    throw new Error('HTML extension not found');
                } catch {
                    return fetch(path);
                }
            };

            fetchWithFallback(srcPath)
                .then(response => {
                    if (!response.ok) throw new Error('Network response was not ok');
                    return response.text();
                })
                .then(htmlText => {
                    // Regex pattern to strip the specific css link and js script tags
                    const targetCleaned = htmlText.replace(
                        /<link\s+rel="stylesheet"\s+type="text\/css"\s+href="oald10\.css">|<script\s+type="text\/javascript"\s+src="oald10\.js"><\/script>/gi,
                        ''
                    );

                    // Inject the cleaned text directly into the wrapper
                    entryDefine.innerHTML = targetCleaned;

                    // Compare POS (Part of Speech) items after HTML is inserted into the DOM
                    const parentPosText = entry.querySelector('.pos')?.textContent?.trim();

                    if (parentPosText) {
                        const innerPosElements = entryDefine.querySelectorAll('.pos');
                        if (innerPosElements.length > 1) {
                            innerPosElements.forEach(innerPos => {
                                if (innerPos.textContent?.trim() !== parentPosText) {
                                    innerPos.closest('.entry')?.classList.add('un-active');
                                }
                            });
                        }
                    }

                    // Change links and asset
                    entryDefine.querySelectorAll('a').forEach(updateAnchorHref);
                })
                .catch(err => {
                    console.error('Failed to load definition:', err);
                    entryDefine.innerHTML = '<p class="error">Failed to load definition.</p>';
                });

            // Append the definition layout to the entry node
            entry.appendChild(entryDefine);
        }
        return true;
    }












    // 4. Handle clicking on the entry row (excluding specific elements)
    const entry = e.target.closest('.dict-details>.top-g>li[data-hw], .topic-details>.top-g>li[data-hw]');
    if (!entry || e.target.closest('a, .pos, .symbols, .word-text, .oald-define, .entry-define')) return false;

    e.preventDefault();
    const dataHw = entry.getAttribute('data-hw');
    if (dataHw) {
        const rect = entry.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const midX = rect.width / 2;

        if (clickX < midX) {
            playAudioUsBrEntry(entry);
        } else {
            playTTSInEntry(entry);
        }
    }
    return true;
}










let last_word_info_clicked = null;
let last_audio_play_type = 'pron-us';

function handleAudioPlayButtonClick(e) {
    const audioButton = e.target.closest('.audio_play_button');
    if (!audioButton) return;

    const wordInfo = audioButton.closest('.word-info');
    if (!wordInfo) return;

    last_word_info_clicked = wordInfo;

    const audioTypes = [
        'pron-uk',
        'pron-us',
        'pron-a-tts',
        'pron-b-tts',
        'pron-c-tts'
    ];

    last_audio_play_type =
        audioTypes.find(type => audioButton.classList.contains(type))
        || 'pron-us';
}


let autoPlayTimer = null;
let activeAutoPlayButton = null;
let autoPlayToken = 0;


// Dừng AUTO-PLAY.
function stopAutoPlay(button = activeAutoPlayButton) {
    if (autoPlayTimer !== null) {
        clearTimeout(autoPlayTimer);
        autoPlayTimer = null;
    }

    autoPlayToken++;

    if (button) {
        button.classList.remove('active');
    }

    if (activeAutoPlayButton && activeAutoPlayButton !== button) {
        activeAutoPlayButton.classList.remove('active');
    }

    activeAutoPlayButton = null;
}


// Phát một loại âm thanh của một từ.
// Không gọi click().
function playWordAudio(wordInfo, audioType) {
    if (!wordInfo) return false;

    const audioButton = wordInfo.querySelector(
        `.audio_play_button.${audioType}`
    );

    if (!audioButton) return false;

    const rect = audioButton.getBoundingClientRect();

    const isInViewport =
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= window.innerHeight &&
        rect.right <= window.innerWidth;

    if (!isInViewport) {
        audioButton.closest('.word-info').scrollIntoView({
            behavior: "smooth",
            block: "nearest",
            inline: "nearest"
        });
    }

    return playAudioLink(audioButton);

}


// Khởi động AUTO-PLAY.
function startAutoPlay(button, mode) {
    stopAutoPlay();

    const topicDetails = button.closest('.topic-details');
    const topG = topicDetails?.querySelector('.top-g');
    if (!topG) return;

    const wordInfos = Array.from(topG.querySelectorAll('.word-info'));
    if (wordInfos.length === 0) return;

    let startIndex = last_word_info_clicked
        ? wordInfos.indexOf(last_word_info_clicked)
        : 0;
    if (startIndex < 0) startIndex = 0;

    const words = wordInfos.slice(startIndex);
    const audioTypes = mode === 'last-type'
        ? [last_audio_play_type]
        : ['pron-us', 'pron-c-tts'];

    activeAutoPlayButton = button;
    button.classList.add('active');

    const token = autoPlayToken;
    let wordIndex = 0;
    let audioIndex = 0;

    function playNext() {
        if (token !== autoPlayToken) return;

        if (wordIndex >= words.length) {
            stopAutoPlay(button);
            return;
        }

        const currentWord = words[wordIndex];
        const currentAudioType = audioTypes[audioIndex];

        last_word_info_clicked = currentWord;
        last_audio_play_type = currentAudioType;

        playWordAudio(currentWord, currentAudioType);

        audioIndex++;
        if (audioIndex < audioTypes.length) {
            autoPlayTimer = setTimeout(playNext, DEFAULT_AUDIO_GAP_VALUE);
            return;
        }

        audioIndex = 0;
        wordIndex++;
        if (wordIndex < words.length) {
            autoPlayTimer = setTimeout(playNext, DEFAULT_WORD_GAP_VALUE);
        } else {
            stopAutoPlay(button);
        }
    }

    playNext();
}



// Handler: AUTO-PLAY last type.
function handleAutoPlayLastTypeBtnClick(e) {
    const button = e.target.closest('.auto-play-last-type-btn');
    if (!button) return false;

    e.preventDefault();

    if (button.classList.contains('active')) {
        stopAutoPlay(button);
    } else {
        startAutoPlay(button, 'last-type');
    }

    return true;
}


// Handler: AUTO-PLAY all.
function handleAutoPlayAllBtnClick(e) {
    const button = e.target.closest('.auto-play-all-btn');
    if (!button) return false;

    e.preventDefault();

    if (button.classList.contains('active')) {
        stopAutoPlay(button);
    } else {
        startAutoPlay(button, 'all');
    }

    return true;
}
























function handleExampleSentenceClick(e) {
    const exampleSentence = e.target.closest('.examples .x, .examples .unx');
    if (!exampleSentence) return false;

    e.preventDefault();

    // Hoãn xử lý selection để tránh bị iOS xóa bỏ mặc định
    setTimeout(() => {
        const range = document.createRange();
        range.selectNodeContents(exampleSentence);

        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);

        handleTextSelection(e);
    }, 100);

    return true;
}





function handleLinkClick(e) {
    const aTag = e.target.closest('a');
    const rawSrc = aTag?.getAttribute('href');

    if (!rawSrc) return false;

    if (
        rawSrc.startsWith('sound://') ||
        rawSrc.includes('asset/') ||
        rawSrc.startsWith(AUDIO_PREFIX) ||
        rawSrc.startsWith('google-tts://') ||
        /^[abc]-tts:\/\//.test(rawSrc)
    ) {
        e.preventDefault();
        return playAudioLink(aTag);
    }

    // Handle Entry / Popup links
    const isEntryPrefix = rawSrc.startsWith('entry://');
    const isEntryPath = rawSrc.startsWith('/entry/');

    if (isEntryPrefix || isEntryPath) {
        e.preventDefault();

        const word = rawSrc.replace(
            isEntryPrefix ? 'entry://' : '/entry/',
            ''
        );

        createDefinePopup(aTag, word);
        return true;
    }

    return false;
}


function isIosShareTtsHref(href) {
    if (!href) return false;
    return /^(shortcuts|workflow|apple-shortcuts):\/\//i.test(href) || href.includes('iosShareTTS');
}

function playAudioLink(aTag) {
    const rawSrc = aTag?.getAttribute('href');
    if (!rawSrc) return false;

    if (currentAudioLink) {
        currentAudioLink.classList.remove('playing');
    }
    currentAudioLink = aTag;

    if (rawSrc.startsWith('sound://') || rawSrc.includes('asset/')) {
        const dictIndex = aTag.closest('.dict-details')?.getAttribute('dict-index') || '';
        const newSrc = rawSrc.replace('sound://', `asset/${dictIndex}/`);

        HIDDEN_AUDIO_PLAYER.loadAndPlay(newSrc);
        return true;
    }

    if (rawSrc.startsWith(AUDIO_PREFIX)) {
        HIDDEN_AUDIO_PLAYER.loadAndPlay(rawSrc);
        return true;
    }

    if (rawSrc.startsWith('google-tts://')) {
        const ttsSrc = rawSrc.replace('google-tts://', 'https://');

        HIDDEN_AUDIO_PLAYER.loadAndPlay(ttsSrc);
        return true;
    }

    const match = rawSrc.match(/^([abc])-tts:\/\/(.+)$/);
    if (match) {
        const [, prefix, rawWord] = match;
        const textToSpeak = decodeURIComponent(accentText(rawWord));
        if (!textToSpeak) return false;

        if (!IS_IOS) {
            // ttsSpeakWithTracking(aTag, textToSpeak);
            ttsSpeak(aTag, prefix, textToSpeak);
        }
        return true;
    }

    if (IS_IOS && isIosShareTtsHref(rawSrc)) {
        aTag.click();
        return true;
    }

    return false;
}






/**
 * 
 * SELECTING WORD
 * 
 */

document.addEventListener('pointerup', handleTextSelection);

let lastQueryText = '';
let lastDefinePopup = [];

function handleTextSelection(e) {
    // Avoid resetting if clicking the selection action buttons or inside the popup itself
    if (e.target.closest('.define-selection-btn') || e.target.closest('.tts-selection-btn') || e.target.closest('.define-popup')) {
        return;
    }

    const selection = window.getSelection();
    const selectedText = selection.toString().trim();

    let defineSelectionBtn = document.querySelector('.define-selection-btn');
    let ttsSelectionBtn = document.querySelector('.tts-selection-btn');

    // If no text is highlighted, hide both buttons and exit
    if (selectedText === '') {
        if (defineSelectionBtn) defineSelectionBtn.style.display = 'none';
        if (ttsSelectionBtn) ttsSelectionBtn.style.display = 'none';
        return;
    }

    // Capture selection geometry boundaries
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    // Geometric math assuming both buttons share equal widths (e.g., 24px) 
    // with a small layout gap (e.g., 4px) between them
    const btnWidth = 24;
    const gap = 10;
    const combinedWidth = (btnWidth * 2) + gap;

    // Center the structural cluster relative to the highlighted boundary box
    const centerPoint = rect.left + window.scrollX + (rect.width / 2);
    const leftTts = centerPoint - (combinedWidth / 2);
    const leftDefine = leftTts + btnWidth + gap;
    const top = rect.bottom + window.scrollY + 4;

    // Instantiation routine for Definition anchor link
    if (!defineSelectionBtn) {
        defineSelectionBtn = document.createElement('a');
        defineSelectionBtn.className = 'define-selection-btn';

        defineSelectionBtn.addEventListener('click', (event) => {
            if (ttsSelectionBtn) ttsSelectionBtn.style.display = 'none';
            window.getSelection().removeAllRanges();
            defineSelectionBtn.style.display = 'none';

            // handleLinkClick(event);
        });

        document.body.append(defineSelectionBtn);
    }

    // Instantiation routine for TTS Speech anchor link
    if (!ttsSelectionBtn) {
        ttsSelectionBtn = document.createElement('a');
        ttsSelectionBtn.className = 'tts-selection-btn';

        ttsSelectionBtn.addEventListener('click', (event) => {
            window.getSelection().removeAllRanges();
            if (defineSelectionBtn) defineSelectionBtn.style.display = 'none';
            ttsSelectionBtn.style.display = 'none';

            // handleLinkClick(event);
        });

        document.body.append(ttsSelectionBtn);
    }

    // Update operational targets dynamically based on current selected text
    defineSelectionBtn.setAttribute('href', `entry://${encodeURIComponent(selectedText)}`);

    if (!IS_IOS) {
        ttsSelectionBtn.setAttribute('href', ttsLink('c', selectedText));
    } else {
        ttsSelectionBtn.setAttribute('href', iosShareTTS('SiriMonoSpeaker', selectedText));
    }

    // Position and reveal elements side-by-side below the selection coordinates
    defineSelectionBtn.style.left = `${leftDefine}px`;
    defineSelectionBtn.style.top = `${top}px`;
    defineSelectionBtn.style.display = 'flex';

    ttsSelectionBtn.style.left = `${leftTts}px`;
    ttsSelectionBtn.style.top = `${top}px`;
    ttsSelectionBtn.style.display = 'flex';
}

async function handleDefineButtonClick(defineSelectionBtn, selectedText) {
    if (selectedText === lastQueryText && lastDefinePopup.length > 0) {
        positionPopup(defineSelectionBtn, lastDefinePopup.at(-1));
    } else {
        lastQueryText = selectedText;
        createDefinePopup(defineSelectionBtn, selectedText);
        defineSelectionBtn.style.display = 'none';
    }
}












async function createDefinePopup(triggerEl, query) {
    const definePopup = document.createElement('div');
    definePopup.className = 'define-popup';
    definePopup.style.display = 'block';

    // 1. Create search input element (hidden by default)
    const queryInput = document.createElement('input');
    queryInput.type = 'text';
    queryInput.className = 'query-popup-input';
    queryInput.value = query;
    queryInput.style.display = 'none';

    // 2. Create search button with SVG background
    const queryBtn = document.createElement('button');
    queryBtn.className = 'query-popup-btn';

    // 3. Create close button
    const closePopup = document.createElement('div');
    closePopup.className = 'close-popup';

    // 4. Create content elements (Fetch container & Fallback Iframe)
    const contentPopupFetch = document.createElement('div');
    contentPopupFetch.className = 'fetch-word-html dict-details';
    contentPopupFetch.setAttribute('dict-index', '0');

    const contentPopupIframe = document.createElement('iframe');
    contentPopupIframe.className = 'word-iframe-server';

    // --- HELPER FUNCTION: LOAD CONTENT ---
    const loadContent = async (targetQuery) => {
        const encodedQuery = encodeURIComponent(targetQuery);
        const fetchUrl = `${ENTRY_PREFIX}${encodedQuery}.html`;

        try {
            const response = await fetch(fetchUrl);
            if (!response.ok) throw new Error('HTML file not found');

            let htmlText = await response.text();
            htmlText = htmlText.replace(
                /<link\s+rel="stylesheet"\s+type="text\/css"\s+href="oald10\.css">|<script\s+type="text\/javascript"\s+src="oald10\.js"><\/script>/gi,
                ''
            );

            contentPopupFetch.innerHTML = htmlText;
            contentPopupFetch.style.display = 'block';
            contentPopupIframe.style.display = 'none';
            contentPopupIframe.removeAttribute('src');
        } catch (err) {
            contentPopupFetch.innerHTML = '';
            contentPopupFetch.style.display = 'none';
            contentPopupIframe.src = `${ENTRY_PREFIX}${encodedQuery}`;
            contentPopupIframe.style.display = 'block';
        }
    };

    // Load initial content
    loadContent(query);

    // --- EVENT LISTENERS REGISTER ---

    // Click search button: Hide itself, show input, and focus it
    const onBtnClick = (e) => {
        e.stopPropagation();
        queryBtn.style.display = 'none';
        queryInput.style.display = 'block';
        queryInput.select();
    };
    queryBtn.addEventListener('click', onBtnClick);

    // Press Enter in input: Update content dynamically
    const onInputKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const newQuery = queryInput.value.trim();
            if (newQuery) {
                loadContent(newQuery);
            }
        }
    };
    queryInput.addEventListener('keydown', onInputKeyDown);

    // Click close button: Clean up memory, remove events, and destroy element
    const onCloseClick = (e) => {
        e.stopPropagation();

        queryBtn.removeEventListener('click', onBtnClick);
        queryInput.removeEventListener('keydown', onInputKeyDown);
        closePopup.removeEventListener('click', onCloseClick);

        while (definePopup.firstChild) {
            definePopup.firstChild.remove();
        }
        definePopup.remove();
    };
    closePopup.addEventListener('click', onCloseClick);

    // --- RENDER PROCESS ---
    definePopup.append(queryBtn, queryInput, closePopup, contentPopupFetch, contentPopupIframe);

    if (typeof lastDefinePopup !== 'undefined') {
        lastDefinePopup.push(definePopup);
    }
    document.body.append(definePopup);

    positionPopup(triggerEl, definePopup);
    if (typeof makeDraggable === 'function') {
        makeDraggable(definePopup);
    }
}




function positionPopup(defineBtn, definePopup) {
    const btnRect = defineBtn.getBoundingClientRect();
    const btnLeft = btnRect.left + window.scrollX;
    const btnTop = btnRect.top + window.scrollY;

    const btnWidth = btnRect.width || 24;
    const popupWidth = definePopup.offsetWidth;
    const padding = 7;

    const btnCenteredX = btnLeft + (btnWidth / 2);

    let left = btnCenteredX - (popupWidth / 2);
    const top = btnTop;

    if (left < padding) {
        left = padding;
    }
    const maxLeft = window.innerWidth + window.scrollX - popupWidth - padding;
    if (left > maxLeft) {
        left = maxLeft;
    }

    definePopup.style.left = `${left}px`;
    definePopup.style.top = `${top}px`;
}

async function fetchAndRenderDefinition(link) {
    try {
        const response = await fetch(link);
        if (!response.ok) throw new Error('Network error');
        const data = await response.text();
        return data;
    } catch (error) {
        return '404 Network error!!!';
    }
}