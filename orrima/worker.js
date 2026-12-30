// Computes the sound of one part of a programme at a time, away from the page.
importScripts('country.js', 'words.js', 'scripts.js', 'speech.js', 'english.js', 'music.js', 'fax.js', 'stations.js', 'receiver.js');
OSpeech.setDictionary(OEnglish);
onmessage = e => { const { id, part, usb } = e.data, b = OReceiver.compute(part, usb); postMessage({ id, b }, b.map(x => x.buffer)); };
