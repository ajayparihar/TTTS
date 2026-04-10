/**
 * TTTS Encryptor - Main Application Logic
 *
 * This application provides real-time encoding and decoding between plain text
 * and TUNG SAHUR Morse code, with audio playback capabilities. TUNG SAHUR is a
 * variant of Morse code where dots (.) are represented as "TUNG" and dashes (-)
 * are represented as "SAHUR".
 *
 * Features:
 * - Bidirectional text conversion (encode/decode)
 * - Real-time audio synthesis and playback
 * - WAV file download and sharing
 * - Progressive Web App (PWA) support
 * - Responsive design with dark theme
 *
 * Architecture:
 * - AudioManager: Handles Web Audio API operations and WAV encoding
 * - MorseCodec: Static utility for text/Morse conversion
 * - UIManager: Manages DOM interactions and UI state
 * - Service Worker: Provides offline caching
 *
 * @author TTTS Development Team
 * @version 1.0.0
 */

/* ── CONSTANTS ─────────────────────────────────────── */
/**
 * Morse code mapping for encoding text to Morse code.
 * Maps characters to their Morse code representations using dots (.) and dashes (-).
 * Supports letters A-Z, numbers 0-9, and common punctuation marks.
 * Note: All mappings use uppercase keys for case-insensitive encoding.
 * @type {Object<string, string>}
 */
const MORSE_MAP = {
    'A':'.-',    'B':'-...', 'C':'-.-.', 'D':'-..',
    'E':'.',     'F':'..-.', 'G':'--.',  'H':'....',
    'I':'..',    'J':'.---', 'K':'-.-',  'L':'.-..',
    'M':'--',    'N':'-.',   'O':'---',  'P':'.--.',
    'Q':'--.-',  'R':'.-.',  'S':'...',  'T':'-',
    'U':'..-',   'V':'...-', 'W':'.--',  'X':'-..-',
    'Y':'-.--',  'Z':'--..',
    '0':'-----', '1':'.----','2':'..---','3':'...--',
    '4':'....-', '5':'.....','6':'-....','7':'--...',
    '8':'---..', '9':'----.',
    '.':'.-.-.-',',':'--..--','?':'..--..',
    "'":'.----.',  '!':'-.-.--','/':'-..-.','(':'-.--.',')'
    :'-.--.-','&':'.-...',':':'---...',';':'-.-.-.',
    '=':'-...-',  '+':'.-.-.', '-':'-....-','"':'.-..-.','@':'.--.-.'
};

/**
 * Reverse mapping from Morse code to characters.
 * Created from MORSE_MAP for decoding.
 * @type {Object<string, string>}
 */
const REVERSE_MORSE_MAP = Object.fromEntries(Object.entries(MORSE_MAP).map(([k,v])=>[v,k]));

/**
 * Audio timing constants for Morse code playback.
 * These values control the rhythm and pacing of audio Morse code transmission.
 * Based on standard Morse code timing conventions but adjusted for audio clarity.
 * @type {Object<string, number>}
 */
const AUDIO_CONSTANTS = {
    INTRA_SYMBOL_GAP: 0.12,  // Gap between dots/dashes within a letter (in seconds)
    LETTER_GAP: 0.30,        // Gap between letters within a word (in seconds)
    WORD_GAP: 0.8            // Gap between words (in seconds)
};

/**
 * User interface strings for localization and consistency.
 * Contains labels, placeholders, and messages used throughout the UI.
 * Centralized here to facilitate future internationalization (i18n).
 * @type {Object<string, string>}
 */
const UI_STRINGS = {
    ENCODE_INPUT_LABEL: 'Input — Plain text',
    ENCODE_OUTPUT_LABEL: 'Output — TUNG SAHUR code',
    ENCODE_PLACEHOLDER: 'Start typing...',
    DECODE_INPUT_LABEL: 'Input — TUNG SAHUR code',
    DECODE_OUTPUT_LABEL: 'Output — Decoded text',
    DECODE_PLACEHOLDER: 'e.g. TUNG SAHUR · TUNG TUNG / SAHUR SAHUR SAHUR',
    EMPTY_OUTPUT: 'Output will appear as you type...',
    DOWNLOAD_FILENAME: 'tung-sahur.wav',
    SHARE_TITLE: 'TTTS Encryptor audio'
};

/* ── STATE ─────────────────────────────────────────── */
/**
 * Current application mode.
 * Either 'encode' (text to TUNG SAHUR) or 'decode' (TUNG SAHUR to text).
 * @type {string}
 */
let currentMode = 'encode'; // 'encode' | 'decode'

/* ── AUDIO MANAGER ─────────────────────────────────── */
/**
 * Manages audio playback for TUNG SAHUR Morse code.
 * Handles audio buffer creation, WAV encoding, and playback controls.
 * Caches rendered audio to avoid recomputation and improve performance.
 *
 * Key responsibilities:
 * - Load and decode audio samples for TUNG and SAHUR sounds
 * - Combine individual audio samples into complete Morse code sequences
 * - Encode combined audio as WAV files for download/sharing
 * - Manage HTML5 audio element for playback with seek/volume controls
 * - Implement caching to reuse rendered audio for repeated inputs
 *
 * Audio workflow:
 * 1. Parse encoded TUNG SAHUR string into tokens
 * 2. Load corresponding audio buffers (random selection for variety)
 * 3. Render combined buffer with proper timing gaps
 * 4. Encode as WAV blob for download/playback
 */
class AudioManager {
    /**
     * Initializes the AudioManager with default state.
     */
    constructor() {
        this.audioCtx = null;
        this.combinedBuffer = null;
        this.playBlob = null;
        this.audioURL = null;
        this.lastEncodedOutput = '';
        this.audioPlayer = null;
        this.audioPlayerInitialized = false;
    }

    /**
     * Initializes the Web Audio API context if not already created.
     * @async
     */
    async initializeContext() {
        if (!this.audioCtx) {
            this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    /**
     * Selects a random item from an array.
     * Used to provide audio variety by randomly selecting from multiple
     * recordings of the same sound (TUNG or SAHUR).
     * @param {Array} arr - The array to pick from (must not be empty).
     * @returns {*} A random element from the array.
     * @throws {Error} If array is empty (though this shouldn't occur in normal use).
     */
    pickRandom(arr) {
        if (arr.length === 0) {
            throw new Error('Cannot pick from empty array');
        }
        return arr[Math.floor(Math.random() * arr.length)];
    }

    /**
     * Fetches and decodes an audio file into an AudioBuffer.
     * Loads audio files from the server and decodes them using the Web Audio API.
     * This is an async operation that may take time for network requests.
     * @async
     * @param {string} file - Path to the audio file (relative to site root).
     * @returns {Promise<AudioBuffer>} The decoded audio buffer ready for playback.
     * @throws {Error} If the file cannot be fetched or decoded.
     */
    async fetchAudioBuffer(file) {
        // Uses Fetch API to load audio file from server
        const response = await fetch(file);
        if (!response.ok) {
            throw new Error(`Failed to fetch audio file: ${response.status}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        // Decode using Web Audio API into AudioBuffer format
        return await this.audioCtx.decodeAudioData(arrayBuffer.slice(0));
    }

    /**
     * Converts a multi-channel audio buffer to mono.
     * Ensures consistent mono output regardless of source audio format.
     * Mixes all channels together by averaging their samples.
     * @param {AudioBuffer} buffer - The input audio buffer (may be multi-channel).
     * @returns {AudioBuffer} Mono version of the buffer (single channel).
     */
    convertToMono(buffer) {
        if (buffer.numberOfChannels === 1) return buffer;
        const offlineCtx = new OfflineAudioContext(1, buffer.length, buffer.sampleRate);
        const mono = offlineCtx.createBuffer(1, buffer.length, buffer.sampleRate);
        const out = mono.getChannelData(0);
        for (let c = 0; c < buffer.numberOfChannels; c++) {
            const ch = buffer.getChannelData(c);
            for (let i = 0; i < ch.length; i++) out[i] = (out[i] || 0) + ch[i] / buffer.numberOfChannels;
        }
        return mono;
    }

    /**
     * Calculates total duration of audio items including gaps.
     * Sums up the duration of all audio buffers plus the gaps between them.
     * Essential for creating the OfflineAudioContext with correct total length.
     * @param {Array<Object>} items - Array of audio items with type, buffer, and nextToken.
     * @returns {number} Total duration in seconds.
     */
    calculateTotalDuration(items) {
        let totalDuration = 0;
        for (const item of items) {
            if (item.type === 'audio') {
                totalDuration += item.buffer.duration + this.getGapDuration(item.nextToken);
            } else {
                totalDuration += item.duration;
            }
        }
        return totalDuration;
    }

    /**
     * Determines gap duration based on the next token type.
     * Implements Morse code timing rules:
     * - After a symbol within a letter: intra-symbol gap
     * - After a letter (·): letter gap
     * - After a word (/): word gap
     * @param {string} nextToken - The next token ('·', '/', or other).
     * @returns {number} Gap duration in seconds.
     */
    getGapDuration(nextToken) {
        if (nextToken === '·') return AUDIO_CONSTANTS.LETTER_GAP;
        if (nextToken === '/') return AUDIO_CONSTANTS.WORD_GAP;
        return AUDIO_CONSTANTS.INTRA_SYMBOL_GAP;
    }

    /**
     * Builds an array of audio items from encoded TUNG SAHUR string.
     * Parses the encoded string and creates a sequence of audio buffers with timing.
     * Only processes TUNG and SAHUR tokens; ignores separators (· and /).
     * Uses random audio file selection for natural sound variation.
     * @async
     * @param {string} encoded - The encoded TUNG SAHUR string (e.g., "TUNG SAHUR · TUNG").
     * @returns {Promise<Array<Object>>} Array of audio items with type, buffer, and nextToken.
     * @throws {Error} If audio file loading fails (falls back to silence).
     */
    async buildAudioItems(encoded) {
        if (!encoded) return [];
        await this.initializeContext();
        const tokens = encoded.split(/\s+/).filter(Boolean);
        const items = [];
        // Process only TUNG or SAHUR tokens, skip separators like '·' and '/'
        for (const token of tokens) {
            const upperToken = token.toUpperCase();
            if (upperToken === 'TUNG' || upperToken === 'SAHUR') {
                const list = upperToken === 'TUNG' ? window.AUDIO_TUNG : window.AUDIO_SAHUR;
                const file = this.pickRandom(list);
                try {
                    const buffer = await this.fetchAudioBuffer(file);
                    // Store audio buffer with next token for gap calculation
                    items.push({type:'audio', buffer: this.convertToMono(buffer), nextToken: tokens[tokens.indexOf(token) + 1]});
                } catch (e) {
                    // Fallback to silence if audio file fails to load
                    items.push({type:'silence', duration: AUDIO_CONSTANTS.INTRA_SYMBOL_GAP});
                }
            }
        }
        return items;
    }

    /**
     * Renders multiple audio buffers into a single combined buffer with proper timing.
     * Uses OfflineAudioContext to mix all audio items into one continuous buffer.
     * Schedules each audio buffer at the correct offset with appropriate gaps.
     * This is the core audio synthesis function that creates the final Morse code audio.
     * @async
     * @param {Array<Object>} items - Array of audio items to render.
     * @returns {Promise<AudioBuffer>} The combined audio buffer ready for WAV encoding.
     */
    async renderAudioBuffer(items) {
        const totalDuration = this.calculateTotalDuration(items);
        const sampleRate = this.audioCtx.sampleRate;
        const totalFrames = Math.ceil(totalDuration * sampleRate);
        const offlineCtx = new OfflineAudioContext(1, totalFrames, sampleRate);
        let offset = 0;
        for (const item of items) {
            if (item.type === 'audio') {
                const src = offlineCtx.createBufferSource();
                src.buffer = item.buffer;
                src.connect(offlineCtx.destination);
                // Schedule audio playback at current offset
                src.start(offset);
                // Advance offset by audio duration plus gap to next item
                offset += item.buffer.duration + this.getGapDuration(item.nextToken);
            } else {
                // For silence items, just advance the offset
                offset += item.duration;
            }
        }
        return await offlineCtx.startRendering();
    }

    /**
     * Encodes an AudioBuffer to WAV format Blob.
     * Creates a WAV file from the rendered audio buffer for download/sharing.
     * Implements the WAV file format specification with proper headers and data.
     * @param {AudioBuffer} audioBuffer - The audio buffer to encode.
     * @returns {Blob} WAV file as a Blob with MIME type 'audio/wav'.
     */
    encodeWAV(audioBuffer) {
        const numChannels = audioBuffer.numberOfChannels;
        const sampleRate = audioBuffer.sampleRate;
        const length = audioBuffer.length * numChannels * 2 + 44;
        const buffer = new ArrayBuffer(length);
        const view = new DataView(buffer);

        this.writeWAVHeader(view, audioBuffer);
        this.writeWAVData(view, audioBuffer, 44);

        return new Blob([view], {type:'audio/wav'});
    }

    /**
     * Writes WAV file header to DataView.
     * Implements the RIFF WAV header format with all required chunks:
     * - RIFF chunk descriptor
     * - Format chunk (PCM, mono/stereo, 16-bit)
     * - Data chunk header
     * @param {DataView} view - The DataView to write to.
     * @param {AudioBuffer} audioBuffer - Source audio buffer for metadata.
     */
    writeWAVHeader(view, audioBuffer) {
        const numChannels = audioBuffer.numberOfChannels;
        const sampleRate = audioBuffer.sampleRate;
        let offset = 0;

        const writeString = (str, off) => {
            for (let i = 0; i < str.length; i++) {
                view.setUint8(off + i, str.charCodeAt(i));
            }
        };

        // RIFF chunk descriptor
        writeString('RIFF', offset); offset += 4;
        view.setUint32(offset, 36 + audioBuffer.length * numChannels * 2, true); offset += 4; // File size
        writeString('WAVE', offset); offset += 4;

        // Format chunk
        writeString('fmt ', offset); offset += 4;
        view.setUint32(offset, 16, true); offset += 4; // Chunk size
        view.setUint16(offset, 1, true); offset += 2; // Audio format (PCM)
        view.setUint16(offset, numChannels, true); offset += 2;
        view.setUint32(offset, sampleRate, true); offset += 4;
        view.setUint32(offset, sampleRate * numChannels * 2, true); offset += 4; // Byte rate
        view.setUint16(offset, numChannels * 2, true); offset += 2; // Block align
        view.setUint16(offset, 16, true); offset += 2; // Bits per sample

        // Data chunk
        writeString('data', offset); offset += 4;
        view.setUint32(offset, audioBuffer.length * numChannels * 2, true); // Data size
    }

    /**
     * Writes audio data to WAV DataView.
     * Converts floating-point audio samples to 16-bit PCM format.
     * Handles multi-channel audio by interleaving channels.
     * Applies proper scaling and clamping for 16-bit range.
     * @param {DataView} view - The DataView to write to.
     * @param {AudioBuffer} audioBuffer - Source audio buffer.
     * @param {number} offset - Starting offset in the DataView.
     */
    writeWAVData(view, audioBuffer, offset) {
        const numChannels = audioBuffer.numberOfChannels;
        const channels = [];
        for (let i = 0; i < numChannels; i++) channels.push(audioBuffer.getChannelData(i));

        let pos = offset;
        for (let i = 0; i < audioBuffer.length; i++) {
            let sample = 0;
            // Mix channels if multi-channel
            for (let ch = 0; ch < numChannels; ch++) sample += channels[ch][i];
            sample = sample / numChannels;
            // Clamp and convert to 16-bit PCM
            const s = Math.max(-1, Math.min(1, sample));
            view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
            pos += 2;
        }
    }

    /**
     * Checks if cached audio is available for the given encoded string.
     * @param {string} encoded - The encoded TUNG SAHUR string.
     * @returns {Object|null} Cached audio data or null.
     */
    getCachedAudio(encoded) {
        if (encoded === this.lastEncodedOutput && this.playBlob) {
            return {buffer: this.combinedBuffer, blob: this.playBlob};
        }
        return null;
    }

    /**
     * Prepares combined audio from encoded string, with caching.
     * @async
     * @param {string} encoded - The encoded TUNG SAHUR string.
     * @returns {Promise<Object|null>} Object with buffer and blob, or null.
     */
    async prepareCombinedAudio(encoded) {
        if (!encoded) return null;
        const cached = this.getCachedAudio(encoded);
        if (cached) return cached;
        const items = await this.buildAudioItems(encoded);
        if (items.length === 0) return null;
        const rendered = await this.renderAudioBuffer(items);
        this.combinedBuffer = rendered;
        this.playBlob = this.encodeWAV(rendered);
        this.lastEncodedOutput = encoded;
        return {buffer: this.combinedBuffer, blob: this.playBlob};
    }

    /**
     * Sets up audio player with encoded string, caching URLs.
     * @async
     * @param {string} encoded - The encoded TUNG SAHUR string.
     * @returns {Promise<string|null>} Object URL for the audio, or null.
     */
    async setAudioFromEncoded(encoded) {
        if (!encoded) return null;
        if (encoded === this.lastEncodedOutput && this.audioURL) return this.audioURL;
        const res = await this.prepareCombinedAudio(encoded);
        if (!res) return null;
        this.revokeAudioURL();
        this.audioURL = URL.createObjectURL(this.playBlob);
        this.initializeAudioPlayer();
        this.audioPlayer.src = this.audioURL;
        this.audioPlayer.load();
        return this.audioURL;
    }

    /**
     * Revokes the current audio URL to free memory.
     */
    revokeAudioURL() {
        if (this.audioURL) {
            try { URL.revokeObjectURL(this.audioURL); } catch (e) {}
            this.audioURL = null;
        }
    }

    /**
     * Initializes the HTML audio player element reference.
     */
    initializeAudioPlayer() {
        if (!this.audioPlayer) {
            this.audioPlayer = document.getElementById('audioPlayer');
        }
    }

    /**
     * Plays the full audio for the encoded string.
     * @async
     * @param {string} encoded - The encoded TUNG SAHUR string.
     */
    async playFullAudio(encoded) {
        if (!encoded) return;
        await this.setAudioFromEncoded(encoded);
        if (!this.audioPlayerInitialized) this.initAudioControls();
        try { await this.audioPlayer.play(); } catch (e) {
            console.warn('Audio playback failed:', e);
        }
    }

    /**
     * Pauses the current audio playback.
     */
    pauseAudio() {
        if (!this.audioPlayer) return;
        this.audioPlayer.pause();
    }

    /**
     * Formats seconds into MM:SS time string.
     * @param {number} sec - Time in seconds.
     * @returns {string} Formatted time string.
     */
    formatTime(sec) {
        const s = Math.floor(sec % 60).toString().padStart(2, '0');
        const m = Math.floor(sec / 60);
        return `${m}:${s}`;
    }

    /**
     * Initializes audio control event listeners.
     */
    initAudioControls() {
        if (this.audioPlayerInitialized) return;
        this.initializeAudioPlayer();
        const seekBar = document.getElementById('seekBar');
        const volumeSlider = document.getElementById('volumeSlider');
        const timeLabel = document.getElementById('timeLabel');

        this.setupTimeUpdateListener(seekBar, timeLabel);
        this.setupLoadedMetadataListener(seekBar, timeLabel);
        this.setupEndedListener(seekBar, timeLabel);
        this.setupSeekBarListener(seekBar);
        this.setupVolumeListener(volumeSlider);

        this.audioPlayerInitialized = true;
    }

    /**
     * Sets up time update listener for seek bar and time label.
     * @param {HTMLElement} seekBar - The seek bar element.
     * @param {HTMLElement} timeLabel - The time display element.
     */
    setupTimeUpdateListener(seekBar, timeLabel) {
        this.audioPlayer.addEventListener('timeupdate', () => {
            if (!seekBar || !isFinite(this.audioPlayer.duration)) return;
            seekBar.value = this.audioPlayer.currentTime;
            const pct = Math.min(100, Math.max(0, (this.audioPlayer.currentTime / this.audioPlayer.duration) * 100));
            this.updateSeekBarFill(seekBar, pct);
            timeLabel.textContent = this.formatTime(this.audioPlayer.currentTime) + ' / ' + (isFinite(this.audioPlayer.duration) ? this.formatTime(this.audioPlayer.duration) : '0:00');
        });
    }

    /**
     * Sets up loaded metadata listener for seek bar max value.
     * @param {HTMLElement} seekBar - The seek bar element.
     * @param {HTMLElement} timeLabel - The time display element.
     */
    setupLoadedMetadataListener(seekBar, timeLabel) {
        this.audioPlayer.addEventListener('loadedmetadata', () => {
            if (!seekBar) return;
            seekBar.max = this.audioPlayer.duration;
            seekBar.value = 0;
            this.updateSeekBarFill(seekBar, 0);
            timeLabel.textContent = this.formatTime(0) + ' / ' + this.formatTime(this.audioPlayer.duration);
        });
    }

    /**
     * Sets up ended listener to finalize seek bar and time display.
     * @param {HTMLElement} seekBar - The seek bar element.
     * @param {HTMLElement} timeLabel - The time display element.
     */
    setupEndedListener(seekBar, timeLabel) {
        this.audioPlayer.addEventListener('ended', () => {
            if (!seekBar || !timeLabel || !isFinite(this.audioPlayer.duration)) return;
            seekBar.value = this.audioPlayer.duration;
            this.updateSeekBarFill(seekBar, 100);
            timeLabel.textContent = this.formatTime(this.audioPlayer.duration) + ' / ' + this.formatTime(this.audioPlayer.duration);
        });
    }

    /**
     * Sets up seek bar input listener for seeking.
     * @param {HTMLElement} seekBar - The seek bar element.
     */
    setupSeekBarListener(seekBar) {
        if (seekBar) seekBar.addEventListener('input', () => {
            if (!this.audioPlayer || isNaN(this.audioPlayer.duration)) return;
            const value = parseFloat(seekBar.value);
            const pct = seekBar.max > 0 ? Math.min(100, Math.max(0, (value / seekBar.max) * 100)) : 0;
            this.updateSeekBarFill(seekBar, pct);
            this.audioPlayer.currentTime = value;
        });
    }

    /**
     * Updates the seek bar fill gradient with a clamped percentage.
     * @param {HTMLElement} seekBar - The seek bar element.
     * @param {number} pct - Percentage of the track to fill.
     */
    updateSeekBarFill(seekBar, pct) {
        if (!seekBar) return;
        const clampedPct = Math.min(100, Math.max(0, pct));
        seekBar.style.backgroundSize = `${clampedPct}% 100%`;
    }

    /**
     * Sets up volume slider listener.
     * @param {HTMLElement} volumeSlider - The volume slider element.
     */
    setupVolumeListener(volumeSlider) {
        if (volumeSlider) volumeSlider.addEventListener('input', () => {
            if (!this.audioPlayer) return;
            this.audioPlayer.volume = parseFloat(volumeSlider.value);
        });
    }

    /**
     * Downloads the audio as a WAV file.
     * @async
     * @param {string} encoded - The encoded TUNG SAHUR string.
     */
    async downloadAudio(encoded) {
        if (!encoded) return;
        const res = await this.prepareCombinedAudio(encoded);
        if (!res) return;
        const url = URL.createObjectURL(this.playBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = UI_STRINGS.DOWNLOAD_FILENAME;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }

    /**
     * Shares the audio file using Web Share API.
     * @async
     * @param {string} encoded - The encoded TUNG SAHUR string.
     */
    async shareAudio(encoded) {
        // Check for Web Share API support
        if (!navigator.canShare) {
            alert('Sharing not supported in this browser.');
            return;
        }
        if (!encoded) return;
        const res = await this.prepareCombinedAudio(encoded);
        if (!res) return;
        const file = new File([this.playBlob], UI_STRINGS.DOWNLOAD_FILENAME, {type:'audio/wav'});
        try {
            // Use Web Share API to share the audio file
            await navigator.share({files: [file], title: UI_STRINGS.SHARE_TITLE});
        } catch (e) {
            console.warn('Share failed', e);
        }
    }

    /**
     * Resets the audio manager state and cleans up resources.
     */
    reset() {
        try {
            if (this.audioPlayer) {
                this.audioPlayer.pause();
                this.audioPlayer.src = '';
            }
            this.revokeAudioURL();
        } catch (e) {}
        this.combinedBuffer = null;
        this.playBlob = null;
        this.lastEncodedOutput = '';
    }
}

/* ── MORSE CODEC ───────────────────────────────────── */
/**
 * Handles encoding and decoding between text and TUNG SAHUR Morse code.
 * Provides static methods for bidirectional conversion with input validation.
 * TUNG SAHUR format uses "TUNG" for dots and "SAHUR" for dashes.
 * Maintains case-insensitive encoding and proper word/letter separation.
 */
class MorseCodec {
    /**
     * Converts standard Morse code to TUNG SAHUR format.
     * Replaces dots (.) with "TUNG" and dashes (-) with "SAHUR".
     * Preserves other characters (spaces, separators) unchanged.
     * @param {string} morse - Morse code string with dots and dashes.
     * @returns {string} TUNG SAHUR formatted string.
     */
    static morseToTS(morse) {
        return morse.split('').map(c => {
            if (c === '.') return 'TUNG';
            if (c === '-') return 'SAHUR';
            return c;
        }).join(' ');
    }

    /**
     * Encodes plain text to TUNG SAHUR Morse code.
     * Converts each character to Morse, then to TUNG SAHUR format.
     * Handles word separation with "/" and letter separation with "·".
     * Ignores unsupported characters and preserves word boundaries.
     * @param {string} text - Plain text to encode (case-insensitive).
     * @returns {string} Encoded TUNG SAHUR string, or empty string if input is empty.
     * @throws {TypeError} If input is not a string.
     */
    static encode(text) {
        if (typeof text !== 'string') {
            throw new TypeError('Input must be a string');
        }
        if (!text.trim()) return '';
        const words = text.toUpperCase().split(' ');
        return words
            .map(word =>
                word.split('')
                    .map(ch => MORSE_MAP[ch] ? this.morseToTS(MORSE_MAP[ch]) : null)
                    .filter(Boolean)
                    .join(' · ')
            )
            .filter(w => w.length > 0)
            .join(' / ');
    }

    /**
     * Decodes TUNG SAHUR Morse code back to plain text.
     * Converts TUNG SAHUR to Morse, then to characters using reverse lookup.
     * Handles word separation (/) and letter separation (·).
     * Uses "?" for unrecognized Morse sequences.
     * @param {string} input - TUNG SAHUR encoded string (case-insensitive).
     * @returns {string} Decoded plain text, or empty string if input is empty.
     * @throws {TypeError} If input is not a string.
     */
    static decode(input) {
        if (typeof input !== 'string') {
            throw new TypeError('Input must be a string');
        }
        if (!input.trim()) return '';
        return input
            .split('/')
            .map(wordGroup =>
                wordGroup.trim()
                    .split('·')
                    .map(token => {
                        const ts = token.trim();
                        if (!ts) return '';
                        // Convert TUNG/SAHUR back to Morse dots/dashes
                        const morse = ts
                            .replace(/\bSAHUR\b/gi, '-')
                            .replace(/\bTUNG\b/gi,  '.')
                            .replace(/\s+/g, '');
                        // Look up character in reverse map, use '?' for unknown
                        return REVERSE_MORSE_MAP[morse] || '?';
                    })
                    .join('')
            )
            .join(' ')
            .trim();
    }
}

/* ── UI MANAGER ────────────────────────────────────── */
/**
 * Manages user interface interactions and DOM updates.
 * Handles input/output display, mode switching, and user actions.
 * Coordinates between user input, text processing, and audio playback.
 * Maintains UI state consistency and provides user feedback.
 */
class UIManager {
    /**
     * Initializes the UIManager with an AudioManager instance.
     * Caches frequently used DOM elements to avoid repeated queries.
     * @param {AudioManager} audioManager - The audio manager for playback.
     */
    constructor(audioManager) {
        this.audioManager = audioManager;

        // Cache DOM elements used throughout the UIManager.
        this.inputArea = document.getElementById('inputArea');
        this.outputArea = document.getElementById('outputArea');
        this.charCount = document.getElementById('charCount');
        this.inputLabel = document.getElementById('inputLabel');
        this.outputLabel = document.getElementById('outputLabel');
        this.modeTextBtn = document.getElementById('modeTextBtn');
        this.modeMorseBtn = document.getElementById('modeMorseBtn');
        this.copyToast = document.getElementById('copyToast');
        this.playBtn = document.getElementById('playBtn');
        this.pauseBtn = document.getElementById('pauseBtn');
        this.downloadBtn = document.getElementById('downloadBtn');
        this.shareBtn = document.getElementById('shareBtn');
        this.audioDashboard = document.getElementById('audioDashboard');
    }

    /**
     * Checks if the output area is empty or contains placeholder text.
     * @returns {boolean} True if output is empty.
     */
    isOutputEmpty() {
        const text = this.outputArea.textContent;
        return !text || text === UI_STRINGS.EMPTY_OUTPUT || text === '—' || this.outputArea.classList.contains('empty');
    }

    /**
     * Gets the current encoded output, checking for validity.
     * @returns {string|null} The encoded output or null if invalid.
     */
    getValidOutput() {
        if (this.isOutputEmpty()) return null;
        return this.outputArea.textContent;
    }

    /**
     * Updates the state of audio control buttons based on output content.
     * @param {string} result - The current output result.
     */
    updateControlsState(result) {
        // Audio controls are enabled only in encode mode with valid output
        const hasAudio = currentMode === 'encode' && result && result.trim() && result !== '—';

        if (this.playBtn) this.playBtn.disabled = !hasAudio;
        if (this.pauseBtn) this.pauseBtn.disabled = !hasAudio;
        if (this.downloadBtn) this.downloadBtn.disabled = !hasAudio;
        if (this.shareBtn) this.shareBtn.disabled = !hasAudio;

        if (this.audioDashboard) {
            if (hasAudio) this.audioDashboard.classList.remove('hidden');
            else this.audioDashboard.classList.add('hidden');
        }

        if (!hasAudio) {
            this.audioManager.reset();
        }
    }

    /**
     * Handles input changes and updates the output display.
     */
    onInput() {
        const raw = this.inputArea.value;
        this.charCount.textContent = raw.length;
        this.updateOutput(raw);
    }

    /**
     * Updates the output area based on current input and mode.
     * @param {string} raw - The raw input text.
     */
    updateOutput(raw) {
        if (!raw.trim()) {
            this.outputArea.textContent = UI_STRINGS.EMPTY_OUTPUT;
            this.outputArea.classList.add('empty');
            this.updateControlsState('');
            return;
        }
        const result = currentMode === 'encode' ? MorseCodec.encode(raw) : MorseCodec.decode(raw);
        this.outputArea.textContent = result || '—';
        this.outputArea.classList.remove('empty');
        this.updateControlsState(result);
    }

    /**
     * Sets the application mode (encode/decode) and updates UI.
     * @param {string} newMode - Either 'encode' or 'decode'.
     */
    setMode(newMode) {
        currentMode = newMode;

        this.modeTextBtn.classList.toggle('active', currentMode === 'encode');
        this.modeMorseBtn.classList.toggle('active', currentMode === 'decode');

        const isEncode = currentMode === 'encode';
        this.inputLabel.textContent  = isEncode ? UI_STRINGS.ENCODE_INPUT_LABEL : UI_STRINGS.DECODE_INPUT_LABEL;
        this.outputLabel.textContent = isEncode ? UI_STRINGS.ENCODE_OUTPUT_LABEL : UI_STRINGS.DECODE_OUTPUT_LABEL;
        this.inputArea.placeholder   = isEncode ? UI_STRINGS.ENCODE_PLACEHOLDER : UI_STRINGS.DECODE_PLACEHOLDER;

        this.clearAll();
    }

    /**
     * Swaps between encode and decode modes, preserving output if possible.
     */
    swapMode() {
        const currentOutput = this.outputArea.textContent;
        // Only preserve output if it's not empty/placeholder
        const isEmptyOutput = !currentOutput || currentOutput === UI_STRINGS.EMPTY_OUTPUT || currentOutput === '—';

        this.setMode(currentMode === 'encode' ? 'decode' : 'encode');

        if (!isEmptyOutput) {
            // Move current output to input for the new mode
            this.inputArea.value = currentOutput;
            this.onInput();
        }
    }

    /**
     * Clears all input and output fields and resets state.
     */
    clearAll() {
        this.inputArea.value = '';
        this.charCount.textContent = '0';
        this.outputArea.textContent = UI_STRINGS.EMPTY_OUTPUT;
        this.outputArea.classList.add('empty');
        this.audioManager.reset();
    }

    /**
     * Copies the output text to clipboard and shows toast notification.
     */
    copyOutput() {
        const text = this.getValidOutput();
        if (!text) return;
        // Use Clipboard API to copy text to clipboard
        navigator.clipboard.writeText(text).then(() => {
            this.copyToast.classList.add('visible');
            setTimeout(() => this.copyToast.classList.remove('visible'), 2200);
        });
    }

    /**
     * Plays the full audio for the current output.
     * @async
     */
    async playFullAudio() {
        const encoded = this.getValidOutput();
        if (!encoded) return;
        await this.audioManager.playFullAudio(encoded);
    }

    /**
     * Pauses the current audio playback.
     */
    pauseAudio() {
        this.audioManager.pauseAudio();
    }

    /**
     * Downloads the audio file for the current output.
     * @async
     */
    async downloadAudio() {
        const encoded = this.getValidOutput();
        if (!encoded) return;
        await this.audioManager.downloadAudio(encoded);
    }

    /**
     * Shares the audio file for the current output.
     * @async
     */
    async shareAudio() {
        const encoded = this.getValidOutput();
        if (!encoded) return;
        await this.audioManager.shareAudio(encoded);
    }

    /**
     * Toggles the visibility of the reference table.
     */
    toggleRef() {
        const refOpen = document.getElementById('refBody').classList.toggle('open');
        document.getElementById('refArrow').classList.toggle('open', refOpen);
    }

    /**
     * Builds the reference table with Morse code mappings.
     */
    buildRef() {
        const grid = document.getElementById('refGrid');
        Object.entries(MORSE_MAP).forEach(([char, morse]) => {
            const cell = document.createElement('div');
            cell.className = 'ref-cell';
            cell.innerHTML = `
                <span class="ref-char">${char}</span>
                <span class="ref-code">${MorseCodec.morseToTS(morse)}</span>
            `;
            grid.appendChild(cell);
        });
    }
}

/* ── INITIALIZATION ────────────────────────────────── */
/**
 * Global AudioManager instance for handling audio playback.
 * @type {AudioManager}
 */
const audioManager = new AudioManager();

/**
 * Global UIManager instance for handling UI interactions.
 * @type {UIManager}
 */
let uiManager; // Will be initialized after DOM loads

// Define global functions as no-ops initially
window.onInput = () => {};
window.setMode = () => {};
window.swapMode = () => {};
window.clearAll = () => {};
window.copyOutput = () => {};
window.playFullAudio = () => {};
window.pauseAudio = () => {};
window.downloadAudio = () => {};
window.shareAudio = () => {};
window.toggleRef = () => {};

document.addEventListener('DOMContentLoaded', () => {
    uiManager = new UIManager(audioManager);
    // Re-bind global functions for HTML event handlers
    window.onInput = () => uiManager.onInput();
    window.setMode = (mode) => uiManager.setMode(mode);
    window.swapMode = () => uiManager.swapMode();
    window.clearAll = () => uiManager.clearAll();
    window.copyOutput = () => uiManager.copyOutput();
    window.playFullAudio = () => uiManager.playFullAudio();
    window.pauseAudio = () => uiManager.pauseAudio();
    window.downloadAudio = () => uiManager.downloadAudio();
    window.shareAudio = () => uiManager.shareAudio();
    window.toggleRef = () => uiManager.toggleRef();
    uiManager.buildRef();
    uiManager.updateControlsState('');
});

// Register service worker for PWA functionality
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then((reg) => console.log('Service Worker registered:', reg))
            .catch((err) => console.warn('Service Worker registration failed:', err));
    });
}
