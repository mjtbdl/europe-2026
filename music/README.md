# Music

Four tracks for the background, two calm and two for a war. Made with AI, elevenlabs.io, for this game only: please do not take them out for other use.
`music.js` plays them. They are not in the offline copy (`sw.js`): each one is fetched when its turn comes and then stays on the phone.
A new track: about -26 LUFS, even from start to end, most of it above 200 Hz (a phone plays nothing below), with a fade at both ends. Add it in `Music.LIST` and raise `Music.STORE`.
