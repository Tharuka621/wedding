// Vercel limits a request or response to 4.5 MB, and songs are uploaded and streamed in one piece.
export const MAX_MUSIC_BYTES = 4 * 1024 * 1024;
export const MUSIC_ACCEPT = 'audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,.mp3,.m4a,.ogg';
export const MUSIC_URL_PATTERN = /^\/api\/music\/[A-Za-z0-9]{8,40}$/;

/** Works out the audio format from the file's first bytes, so a renamed file can't pass as a song. */
export function detectAudioType(bytes) {
    const ascii = (start, length) => String.fromCharCode(...bytes.subarray(start, start + length));
    if (bytes.length < 12)
        return null;
    if (ascii(0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 0x06) !== 0))
        return 'audio/mpeg';
    if (ascii(4, 4) === 'ftyp')
        return 'audio/mp4';
    if (ascii(0, 4) === 'OggS')
        return 'audio/ogg';
    // Raw AAC (ADTS) has a sync word like MP3 but layer bits of zero.
    if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0)
        return 'audio/aac';
    return null;
}
