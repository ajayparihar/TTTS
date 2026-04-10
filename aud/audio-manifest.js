/**
 * Audio Manifest for TTTS Encryptor
 *
 * This file defines arrays of audio file paths for TUNG and SAHUR sounds.
 * Each array contains multiple variations of the same sound to provide
 * natural audio variety during Morse code playback.
 *
 * Audio files are organized as:
 * - TUNG: Represents dots (.) in Morse code
 * - SAHUR: Represents dashes (-) in Morse code
 *
 * Files are stored in OGG format for efficient web playback.
 * Random selection from arrays prevents monotonous repetition.
 */

// Array of audio file paths for "TUNG" sound (dot)
const AUDIO_TUNG = [
"aud/TUNG/t01.ogg",
"aud/TUNG/t02.ogg",
"aud/TUNG/t03.ogg",
"aud/TUNG/t04.ogg",
"aud/TUNG/t05.ogg",
"aud/TUNG/t06.ogg",
"aud/TUNG/t07.ogg",
"aud/TUNG/t08.ogg",
"aud/TUNG/t09.ogg",
"aud/TUNG/t10.ogg",
"aud/TUNG/t11.ogg",
"aud/TUNG/t12.ogg",
"aud/TUNG/t13.ogg",
"aud/TUNG/t14.ogg",
"aud/TUNG/t15.ogg",
"aud/TUNG/t16.ogg",
"aud/TUNG/t17.ogg",
"aud/TUNG/t18.ogg",
"aud/TUNG/t19.ogg",
"aud/TUNG/t20.ogg",
"aud/TUNG/t21.ogg",
"aud/TUNG/t22.ogg",
"aud/TUNG/t23.ogg",
"aud/TUNG/t24.ogg",
"aud/TUNG/t25.ogg",
"aud/TUNG/t26.ogg",
"aud/TUNG/t27.ogg",
"aud/TUNG/t28.ogg",
"aud/TUNG/t29.ogg",
"aud/TUNG/t30.ogg",
"aud/TUNG/t31.ogg",
"aud/TUNG/t32.ogg",
"aud/TUNG/t33.ogg",
"aud/TUNG/t34.ogg",
"aud/TUNG/t35.ogg",
"aud/TUNG/t36.ogg",
"aud/TUNG/t37.ogg",
"aud/TUNG/t38.ogg",
"aud/TUNG/t39.ogg",
"aud/TUNG/t40.ogg",
"aud/TUNG/t41.ogg",
"aud/TUNG/t42.ogg",
"aud/TUNG/t43.ogg"
];

// Array of audio file paths for "SAHUR" sound (dash)
const AUDIO_SAHUR = [
"aud/SAHUR/s01.ogg",
"aud/SAHUR/s02.ogg",
"aud/SAHUR/s03.ogg",
"aud/SAHUR/s04.ogg",
"aud/SAHUR/s05.ogg",
"aud/SAHUR/s06.ogg",
"aud/SAHUR/s07.ogg",
"aud/SAHUR/s08.ogg",
"aud/SAHUR/s09.ogg",
"aud/SAHUR/s010.ogg",
"aud/SAHUR/s011.ogg",
"aud/SAHUR/s12.ogg",
"aud/SAHUR/s13.ogg",
"aud/SAHUR/s14.ogg",
"aud/SAHUR/s15.ogg",
"aud/SAHUR/s16.ogg",
"aud/SAHUR/s17.ogg",
"aud/SAHUR/s18.ogg",
"aud/SAHUR/s19.ogg",
"aud/SAHUR/s20.ogg",
"aud/SAHUR/s21.ogg",
"aud/SAHUR/s22.ogg",
"aud/SAHUR/s23.ogg",
"aud/SAHUR/s24.ogg",
"aud/SAHUR/s25.ogg",
"aud/SAHUR/s26.ogg",
"aud/SAHUR/s27.ogg",
"aud/SAHUR/s28.ogg",
"aud/SAHUR/s29.ogg",
"aud/SAHUR/s30.ogg",
"aud/SAHUR/s31.ogg",
"aud/SAHUR/s32.ogg",
"aud/SAHUR/s33.ogg",
"aud/SAHUR/s34.ogg",
"aud/SAHUR/s35.ogg",
"aud/SAHUR/s36.ogg",
"aud/SAHUR/s37.ogg",
"aud/SAHUR/s38.ogg",
"aud/SAHUR/s39.ogg",
"aud/SAHUR/s40.ogg",
"aud/SAHUR/s41.ogg"
];

// Expose audio arrays globally for use by AudioManager
window.AUDIO_TUNG = AUDIO_TUNG;
window.AUDIO_SAHUR = AUDIO_SAHUR;