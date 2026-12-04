/**
 * 
 * DEFAULT FUNCTIONS
 * 
 */

function toggle_enlarger(ctl) {
    var fullsize = ctl.children[0].children[0]
        , thumb = ctl.children[0].children[1];
    if (fullsize.style.display == 'none') {
        fullsize.style.display = 'block';
        thumb.style.display = 'none';
    } else {
        fullsize.style.display = 'none';
        thumb.style.display = 'block';
    }
}

function toggle_active(ctl) {
    ctl.parentElement.classList.toggle('is-active');
}


/**
 * 
 * Global Click
 * 
 */

document.addEventListener('click', function (e) {
    oaldGlobalToggleClickHandler(e);
});

const oaldToggleConfigs = [
    { selector: '.oald .shcut-g li.sense, .oald .senses_multiple li.sense', ignore: 'a, .examples, .collapse', class: 'is-active' },
    { selector: '.oald .idioms', ignore: 'a, .idm-g, .un', class: 'is-active' },
    { selector: '.oald .phrasal_verb_links', ignore: 'a, ul', class: 'is-active' },
    { selector: '.oald .entry', ignore: 'a, ol, .collapse, .idioms, .phrasal_verb_links', class: 'un-active' } // Kept it at bottom
];

function oaldGlobalToggleClickHandler(e) {
    for (const config of oaldToggleConfigs) {
        const entry = e.target.closest(config.selector);
        if (entry) {
            if (!e.target.closest(config.ignore)) {
                e.preventDefault();
                entry.classList.toggle(config.class);
                entry.querySelector('a.pron-us')?.click();
            }
            break;
        }
    }
}







// CUSTOM LOAD


function oaldProcessEntryContent() {
    const entries = document.querySelectorAll('.oald .entry');
    // if (entries.length < 2) return;
    const len = entries.length;
    entries.forEach((entry, index) => {
        entry.classList.add('un-active');
        const headword = entry.querySelector('.headword');
        if (headword) {
            len !== 1 ? headword.innerHTML = headword.innerHTML + `<span class="hm l">${index + 1}</span>` : null;
        }
    });
}

function oaldProcessPhonenme() {
    const entries = document.querySelectorAll('.oald .phons_n_am .phon');

    entries.forEach((entry, index) => {
        const ipa = entry.textContent;
        const noad = IPAtoNOAD(ipa);
        entry.textContent = `${ipa}${noad}`;
    });
}

function oaldAutoPlayPhonemeAtStart() {
    document.querySelector('.oald .entry a.pron-us')?.click();
}




oaldProcessEntryContent();
// oaldProcessPhonenme();
// setTimeout(oaldAutoPlayPhonemeAtStart, 1000);






