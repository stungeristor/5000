//let PRJ_ROOT = 'https://stungeristor.github.io/5000/';
const PRJ_ROOT = './';
const ASSET_PREFIX = PRJ_ROOT + 'asset/';
const ENTRY_PREFIX = PRJ_ROOT + 'entry/';
const AUDIO_PREFIX = ASSET_PREFIX + '0/';
const AUDIO_FILE_TYPE = '.m4a';
const VIDEO_PREFIX = ASSET_PREFIX + 'video/';
const VIDEO_FILE_TYPE = '.webm';

const IS_IOS = isIOS();

/**
 * 
 * Helpers
 * 
 */


let currentAudioLink = null;

function setAudioPlaying(aTag, isPlaying) {
    if (!aTag) return;

    if (isPlaying) {
        aTag.classList.add('playing');
    } else {
        aTag.classList.remove('playing');
    }
}


// Automatically populate the dropdowns with system voices & bind change behaviors
function initVoiceSelectors() {
    const prefixes = ['a', 'b', 'c'];

    // 1. Instantly restore saved Rate and Pitch sliders from cookies (before voices are loaded)
    prefixes.forEach(prefix => {
        const savedRate = CookieManager.get(`5000_syn_${prefix}_rate`);
        const savedPitch = CookieManager.get(`5000_syn_${prefix}_pitch`);

        if (savedRate) {
            const rateInput = document.getElementById(`${prefix}-rate`);
            if (rateInput) {
                rateInput.value = savedRate;
                const valueDisplay = rateInput.nextElementSibling;
                if (valueDisplay) valueDisplay.textContent = savedRate;
            }
        }

        if (savedPitch) {
            const pitchInput = document.getElementById(`${prefix}-pitch`);
            if (pitchInput) {
                pitchInput.value = savedPitch;
                const valueDisplay = pitchInput.nextElementSibling;
                if (valueDisplay) valueDisplay.textContent = savedPitch;
            }
        }
    });

    const populateVoices = () => {
        // Retrieve and filter voices to only include English codes (e.g., en-US, en-GB)
        const englishVoices = window.speechSynthesis.getVoices().filter(voice =>
            voice.lang.toLowerCase().startsWith('en-us')
        );

        prefixes.forEach(prefix => {
            const select = document.getElementById(`${prefix}-synSelect`);
            if (!select) return;

            // Find either a previous selection or retrieve the saved voice from cookies
            const savedVoiceCookie = CookieManager.get(`5000_syn_${prefix}_voice`);
            const targetSelection = select.value || savedVoiceCookie;

            select.innerHTML = '';

            if (englishVoices.length === 0) {
                select.innerHTML = '<option value="">No English voices found</option>';
                return;
            }

            // Fill select dropdown with English voices
            englishVoices.forEach(voice => {
                const option = document.createElement('option');
                option.value = voice.name;
                option.textContent = `${voice.name} (${voice.lang})`;

                if (voice.name === targetSelection) {
                    option.selected = true;
                }
                select.appendChild(option);
            });
        });
    };

    // Run population sequence
    populateVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = populateVoices;
    }

    // 2. Global event delegation to handle UI changes, update label displays, and save to cookies
    document.body.addEventListener('input', (e) => {
        const target = e.target;
        if (!target) return;

        // Matches 'a-rate', 'b-pitch', etc.
        const match = target.id.match(/^([abc])-(rate|pitch)$/);
        if (match) {
            const [, prefix, setting] = match;
            const val = target.value;

            // Sync UI text label adjacent to the range slider
            const valDisplay = target.nextElementSibling;
            if (valDisplay && valDisplay.classList.contains(`${setting}-value`)) {
                valDisplay.textContent = val;
            }

            // Save slider settings to cookie
            CookieManager.set(`5000_syn_${prefix}_${setting}`, val);
        }
    });

    // Handle voice dropdown updates
    document.body.addEventListener('change', (e) => {
        const target = e.target;
        if (!target) return;

        const match = target.id.match(/^([abc])-synSelect$/);
        if (match) {
            const prefix = match[1];
            // Save dropdown voice selections to cookie
            CookieManager.set(`5000_syn_${prefix}_voice`, target.value);
        }
    });
}



let DEFAULT_AUDIO_GAP_VALUE = 1500;
let DEFAULT_WORD_GAP_VALUE = 5000;

function initGapValues() {
    const settings = [
        {
            key: '5000_audioGap',
            elementId: 'audio-gap',
            defaultValue: 1500,
            update: value => DEFAULT_AUDIO_GAP_VALUE = value
        },
        {
            key: '5000_wordGap',
            elementId: 'word-gap',
            defaultValue: 5000,
            update: value => DEFAULT_WORD_GAP_VALUE = value
        }
    ];

    settings.forEach(({ key, elementId, defaultValue, update }) => {
        const savedValue = CookieManager.get(key);
        const parsedValue = savedValue === null ? NaN : Number(savedValue);

        const value = Number.isFinite(parsedValue) && parsedValue >= 0
            ? parsedValue
            : defaultValue;

        update(value);

        const input = document.getElementById(elementId);
        if (!input) return;

        input.value = value;

        input.addEventListener('input', () => {
            const newValue = Number(input.value);

            if (!Number.isFinite(newValue) || newValue < 0) return;

            update(newValue);
            CookieManager.set(key, newValue);
        });
    });
}




function createHiddenElements() {
    let synthControllers = '';

    if (!isIOS()) {
        const buildSynthController = (prefix) => `
            <div class="syn-select" id="${prefix}-syn-select">
                <select class="form-select" id="${prefix}-synSelect">
                    <option value="">Loading voices...</option>
                </select>
                <div>
                    <label for="${prefix}-rate">Rate</label>
                    <input type="range" min="0.5" max="2" value="1"
                        step="0.1" id="${prefix}-rate">
                    <div class="rate-value">1</div>
                    <div class="clearfix"></div>
                </div>
                <div>
                    <label for="${prefix}-pitch">Pitch</label>
                    <input type="range" min="0" max="2" value="1"
                        step="0.1" id="${prefix}-pitch">
                    <div class="pitch-value">1</div>
                    <div class="clearfix"></div>
                </div>
            </div>
        `;

        synthControllers = ['a', 'b', 'c']
            .map(buildSynthController)
            .join('');
    }

    const dictTemplate = `
        <div class="dict-details un-active">
            <div class="dict-header">Setting</div>
            <div class="dict-content">

                ${synthControllers}

                <div class="gap-settings">
                    <div>
                        <label for="audio-gap">Audio Gap:</label>
                        <input
                            type="number"
                            class="form-control"
                            id="audio-gap"
                            min="0"
                            max="10000"
                            step="100"
                            value="${DEFAULT_AUDIO_GAP_VALUE}"
                        />
                        <span>ms</span>
                    </div>

                    <div>
                        <label for="word-gap">Word Gap:</label>
                        <input
                            type="number"
                            class="form-control"
                            id="word-gap"
                            min="0"
                            max="10000"
                            step="100"
                            value="${DEFAULT_WORD_GAP_VALUE}"
                        />
                        <span>ms</span>
                    </div>
                </div>

            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', dictTemplate);

    // Initialize saved gap preferences
    initGapValues();

    if (!isIOS()) {
        initVoiceSelectors();
    }
}



/**
 * Creates an Audio or Video HTML element with built-in IndexedDB caching.
 *
 * @param {'audio'|'video'} type - The media element type ('audio' or 'video').
 * @param {string} [id=''] - The ID attribute for the element.
 * @param {string} [className=''] - The class attribute for the element.
 * @param {string} [src=''] - The initial source URL.
 * @param {HTMLElement|string} [parentElement=document.body] - Parent element or query selector.
 * @param {string} [dbName='5000_DB'] - IndexedDB database name.
 * @param {string} [storeName='mediaBlobs'] - IndexedDB object store name.
 * @param {string} [dbVer=1] - IndexedDB database name.
 * @returns {HTMLMediaElement} The created media element extended with loadAndPending and loadAndPlay.
 */

const DB_NAME = '5000_DB';
const DB_STORE = 'mediaBlobs';
const DB_VERSION = 1;
function createMediaCaching(
    type,
    id = '',
    className = '',
    src = '',
    parentElement = null,
    dbName = DB_NAME,
    storeName = DB_STORE,
    dbVer = DB_VERSION
) {
    if (type !== 'audio' && type !== 'video') {
        throw new Error("Invalid type parameter. Must be 'audio' or 'video'.");
    }

    // 1. Create and configure HTML element
    const mediaElement = document.createElement(type);

    mediaElement.setAttribute('playsinline', '');
    mediaElement.setAttribute('webkit-playsinline', '');

    if (id) mediaElement.id = id;
    if (className) mediaElement.className = className;

    // 2. Resolve parent element and append
    const parent = typeof parentElement === 'string'
        ? document.querySelector(parentElement)
        : parentElement;

    (parent || document.body).appendChild(mediaElement);

    // 3. IndexedDB Helpers
    const openDB = () => new Promise((resolve, reject) => {
        const request = indexedDB.open(dbName, dbVer);

        request.onupgradeneeded = (e) => {
            const db = e.target.result;

            if (!db.objectStoreNames.contains(storeName)) {
                db.createObjectStore(storeName);
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

    const getBlob = async (key) => {
        const db = await openDB();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const request = tx.objectStore(storeName).get(key);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
            tx.oncomplete = () => db.close();
            tx.onerror = () => db.close();
        });
    };

    const saveBlob = async (key, blob) => {
        const db = await openDB();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            const request = tx.objectStore(storeName).put(blob, key);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
            tx.oncomplete = () => db.close();
            tx.onerror = () => db.close();
        });
    };

    // 4. Resolve Blob URL from cache/network
    const resolveMediaBlobUrl = async (href) => {
        let blob = await getBlob(href);

        if (!blob) {
            const response = await fetch(href);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            blob = await response.blob();
            await saveBlob(href, blob);
        }

        if (mediaElement._currentBlobUrl) {
            URL.revokeObjectURL(mediaElement._currentBlobUrl);
        }

        mediaElement._currentBlobUrl = URL.createObjectURL(blob);

        return mediaElement._currentBlobUrl;
    };

    // 5. OGG -> M4A fallback
    const getFallbackAudioUrl = (href) => {
        if (
            type === 'audio' &&
            /\.ogg(?=([?#]|$))/i.test(href)
        ) {
            return href.replace(/\.ogg(?=([?#]|$))/i, '.m4a');
        }

        return null;
    };

    // 6. Attach methods to element

    /**
     * Loads media from cache/network without playing.
     */
    mediaElement.loadAndPending = async function (href) {
        if (!href) return;

        if (this.dataset.originalSrc === href && this.src) {
            return;
        }

        this.pause();
        this.removeAttribute('src');

        this.dataset.originalSrc = href;

        const loadSource = async (source) => {
            const blobUrl = await resolveMediaBlobUrl(source);

            this.src = blobUrl;
            this.load();
        };

        try {
            await loadSource(href);

        } catch (error) {
            console.error('Failed to load media:', error);

            const fallbackUrl = getFallbackAudioUrl(href);

            if (fallbackUrl) {
                try {
                    await loadSource(fallbackUrl);

                    this.dataset.originalSrc = href;
                    return;

                } catch (fallbackError) {
                    console.error(
                        'Failed to load fallback audio:',
                        fallbackError
                    );
                }
            }

            // Final fallback: use original network URL
            this.src = href;
            this.load();
        }
    };

    /**
     * Loads media and plays immediately.
     */
    mediaElement.loadAndPlay = async function (href) {
        if (!href) return;

        if (this.dataset.originalSrc === href && this.src) {
            this.currentTime = 0;

            return this.play().catch(err => {
                console.error('Playback failed:', err);
            });
        }

        await this.loadAndPending(href);

        return this.play().catch(err => {
            console.error('Playback failed:', err);
        });
    };

    // 7. Load initial source
    if (src) {
        mediaElement.loadAndPending(src);
    }

    return mediaElement;
}












// --- Helper Functions for Cookie Storage ---
const CookieManager = {
    set(name, value, days = 365) {
        const d = new Date();
        d.setTime(d.getTime() + (days * 24 * 60 * 60 * 1000));
        document.cookie = `${name}=${encodeURIComponent(value)};expires=${d.toUTCString()};path=/;SameSite=Strict`;
    },
    get(name) {
        const matches = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/([\.$?*|{}\(\)\[\]\\\/\+^])/g, '\\$1')}=([^;]*)`));
        return matches ? decodeURIComponent(matches[1]) : null;
    }
};















/**
 * Load JSON data from the given resource list
 */

let APP_DATA;
async function fetchResources(resources = []) {
    const data = {};

    // Fetch all resources concurrently and preserve per-item outcomes on failure
    const results = await Promise.allSettled(resources.map(async (res) => {
        try {
            // Request fresh data from the resource URL
            const dataRes = await fetch(res.url);
            if (!dataRes.ok) throw new Error(`HTTP error! status: ${dataRes.status}`);

            return await dataRes.json();
        } catch (error) {
            console.warn(`Failed to fetch ${res.key}...`, error);

            throw new Error(`No network for ${res.key}`);
        }
    }));

    // Assign fulfilled payloads to the result object
    results.forEach((result, index) => {
        const key = resources[index].key;
        if (result.status === 'fulfilled') {
            data[key] = result.value;
        } else {
            console.error(`Resource [${key}] is unavailable:`, result.reason);
        }
    });

    APP_DATA = data;
}




















function makeDraggable(el) {
    if (isPhone()) return;
    let isDragging = false;
    let startX, startY;           // rename for clarity
    let initialLeft, initialTop;

    el.addEventListener('pointerdown', (e) => {
        // Only allow main/left-click (button === 0)
        if (e.button !== 0) return;

        if (e.target.closest('a, button, input, textarea, select')) {
            return;
        }

        e.preventDefault(); // ← helps prevent iOS touch weirdness

        startX = e.clientX;
        startY = e.clientY;

        // Read current position right at pointerdown — this is critical
        const style = getComputedStyle(el);
        initialLeft = parseFloat(style.left) || 0;
        initialTop = parseFloat(style.top) || 0;

        isDragging = true;
        el.style.userSelect = 'none';
        el.style.cursor = 'grabbing';
        // Optional: el.classList.add('dragging'); for visual feedback

        document.addEventListener('pointermove', onMove, { passive: false });
        document.addEventListener('pointerup', onUp, { passive: false });
        document.addEventListener('pointercancel', onUp, { passive: false });
    });

    function onMove(e) {
        if (!isDragging) return;
        e.preventDefault();

        const deltaX = e.clientX - startX;
        const deltaY = e.clientY - startY;

        const newLeft = initialLeft + deltaX;
        const newTop = initialTop + deltaY;

        /* el.style.left = `${newLeft}px`;
        el.style.top = `${newTop}px`; */

        //Optional: simple viewport clamp during drag(uncomment if needed)
        const rect = el.getBoundingClientRect();
        const minL = window.scrollX + 7;
        const minT = window.scrollY + 7;
        const maxL = window.innerWidth + window.scrollX - rect.width - 7;

        // Clamp Left and Right
        const clampedLeft = Math.max(minL, Math.min(maxL, newLeft));

        // Clamp Top only (allow moving downward infinitely)
        const clampedTop = Math.max(minT, newTop);

        el.style.left = `${clampedLeft}px`;
        el.style.top = `${clampedTop}px`;

    }

    function onUp() {
        isDragging = false;
        el.style.userSelect = '';
        el.style.cursor = '';
        // el.classList.remove('dragging');

        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onUp);
    }
}

function isPhone() {
    return /Mobi|Android|iPhone|iPad|iPod|Windows Phone|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || ('ontouchstart' in window && window.innerWidth <= 1024);
}

function isIOS() {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    return isIOS;
}

function isOffline() {
    const hostname = window.location.hostname;

    // Regular expression matching IPv4 addresses (e.g., 192.168.1.1)
    const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;

    // Regular expression matching standard IPv6 addresses (e.g., ::1 or 2001:db8::)
    const ipv6Regex = /^([0-9a-fA-F]{1,4}:){1,7}[0-9a-fA-F]{1,4}$|^\s*((?=.*::)(?!.*::.*::)([0-9a-fA-F]{1,4}:?){0,7}|([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4})\s*$/;

    return hostname === 'localhost' || ipv4Regex.test(hostname) || ipv6Regex.test(hostname);
}


function ttsSpeak(aTag, prefix, textToSpeak) {
    window.speechSynthesis.cancel(); // Terminate existing speech
    const utterance = new SpeechSynthesisUtterance(textToSpeak);

    const voiceSelect = document.getElementById(`${prefix}-synSelect`);
    const rateInput = document.getElementById(`${prefix}-rate`);
    const pitchInput = document.getElementById(`${prefix}-pitch`);

    // Find and bind selected Voice object
    if (voiceSelect?.value) {
        const selectedVoice = window.speechSynthesis.getVoices().find(
            v => v.name === voiceSelect.value
        );
        if (selectedVoice) utterance.voice = selectedVoice;
    }

    // Bind speed (Rate) and Pitch
    if (rateInput) utterance.rate = parseFloat(rateInput.value) || 1.0;
    if (pitchInput) utterance.pitch = parseFloat(pitchInput.value) || 1.0;


    utterance.onstart = () => {
        setAudioPlaying(aTag, true);
    };

    utterance.onend = () => {
        setAudioPlaying(aTag, false);
    };

    utterance.onerror = () => {
        setAudioPlaying(aTag, false);
    };

    utterance.onpause = () => {
        setAudioPlaying(aTag, false);
    };

    utterance.onresume = () => {
        setAudioPlaying(aTag, true);
    };


    window.speechSynthesis.speak(utterance);
}


function accentText(text) {
    return `${text}? ${text}! ${text}, ${text}.`
}

function googleTTSLink(word) {
    const encodedWord = encodeURIComponent(word);
    return `google-tts://translate.google.com/translate_tts?ie=UTF-8&tl=en&client=tw-ob&q=${encodedWord}`;
}

function ttsLink(prefix, word) {
    const encodedWord = encodeURIComponent(word);
    return `${prefix}-tts://${encodedWord}`;
}

function iosShareTTS(shortcutName, word) {
    const encodedShortcutName = encodeURIComponent(shortcutName);
    const encodedWord = encodeURIComponent(word);
    return `shortcuts://run-shortcut?name=${encodedShortcutName}&input=${encodedWord}&silent=1`;
}


function removeElementByClass(className) {
    const element = document.querySelector(`.${className}`);
    if (element) {
        element.remove();
    }
}


function shuffleArray(array) {
    // Clone to avoid mutating original array (optional)
    const shuffled = [...array];

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        // Swap elements at index i and index j
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function IPAtoNOAD(ipaString) {
    if (ipaString === null || ipaString === undefined) return '';

    // Fix: Normalize regular colons ':' to IPA length marks 'ː' 
    // so they match your translationMap perfectly.
    let normalizedIpa = ipaString.replace(/:/g, 'ː');

    const translationMap = [
        { ipa: "aɪər", noad: "ī(ə)r" },
        { ipa: "ɛər", noad: "er" },
        { ipa: "ɑːr", noad: "är" },
        { ipa: "ɪər", noad: "ir" },
        { ipa: "ɔːr", noad: "ôr" },
        { ipa: "ʊər", noad: "o͝or" },
        { ipa: "ɜːr", noad: "ər" },
        { ipa: "juː", noad: "yo͞o" },
        { ipa: "ɑ̃ː", noad: "än" },



        { ipa: "ɜː", noad: "ər" },
        { ipa: "ɪə", noad: "ir" },
        { ipa: "əʊ", noad: "ō" },
        { ipa: "ʊə", noad: "o͝or" },
        { ipa: "ɛə", noad: "er" },
        { ipa: "eə", noad: "er" },



        { ipa: "tʃ", noad: "ᴄʜ" },
        { ipa: "dʒ", noad: "j" },
        { ipa: "eɪ", noad: "ā" },
        { ipa: "ɑː", noad: "ä" },
        { ipa: "ɑ̃", noad: "ä" },
        { ipa: "t̬", noad: "d" },
        { ipa: "iː", noad: "ē" },
        { ipa: "i", noad: "ē" },
        { ipa: "aɪ", noad: "ī" },
        { ipa: "oʊ", noad: "ō" },
        { ipa: "ɔː", noad: "ô" },
        { ipa: "ɔɪ", noad: "oi" },
        { ipa: "uː", noad: "o͞o" },
        { ipa: "u", noad: "o͞o" },
        { ipa: "aʊ", noad: "ou" },
        { ipa: "hw", noad: "hw" },
        { ipa: "ʃ", noad: "ꜱʜ" },
        { ipa: "ʒ", noad: "ᴢʜ" },
        { ipa: "θ", noad: "ᴛʜ" },
        { ipa: "ð", noad: "ᴛ͟ʜ" },
        { ipa: "ŋ", noad: "ɴɢ" },
        { ipa: "j", noad: "y" },
        { ipa: "æ", noad: "a" },
        { ipa: "ɑ", noad: "ä" },
        { ipa: "ɛ", noad: "e" },
        { ipa: "ɪ", i: "i", noad: "i" },
        { ipa: "ɒ", noad: "ä" },
        { ipa: "ɔ", noad: "ô" },
        { ipa: "ʊ", noad: "o͝o" },
        { ipa: "ʌ", noad: "ə" },
        { ipa: "ə", noad: "ə" },
        { ipa: "x", noad: "ᴋʜ" },
        { ipa: "ɡ", noad: "g" }
    ];

    let result = '';
    let i = 0;

    while (i < normalizedIpa.length) {
        let matched = false;

        for (const { ipa, noad } of translationMap) {
            if (normalizedIpa.startsWith(ipa, i)) {
                result += noad;
                i += ipa.length;
                matched = true;
                break;
            }
        }

        if (!matched) {
            result += normalizedIpa[i];
            i++;
        }
    }

    return result;
}