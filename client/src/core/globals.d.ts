// Google Identity Services, loaded at runtime from accounts.google.com/gsi/client.
declare const google: any;
interface Window { google?: any }
// Older Safari exposes the Web Audio constructor only under this prefixed name.
interface Window { webkitAudioContext?: typeof AudioContext }
// Safari only (iOS 17 and later): what the page's sound is for. 'playback' is heard with the phone on silent.
interface Navigator { audioSession?: { type: 'auto' | 'playback' | 'ambient' | 'transient' | 'transient-solo' | 'play-and-record' } }
declare module '*.mp3' { const url: string; export default url }
