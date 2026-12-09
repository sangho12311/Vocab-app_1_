// Phone's built-in English voice. Returns false when this device has none.
const SLOW = 0.7;
let voice = null;
const pickVoice = () => {
  const vs = window.speechSynthesis?.getVoices() ?? [];
  voice = vs.find((v) => v.lang === 'en-US' && v.localService) || vs.find((v) => v.lang?.startsWith('en')) || null;
};
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

export function speak(text, { slow = false } = {}) {
  if (!window.speechSynthesis) return false;
  if (!voice) pickVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  if (voice) u.voice = voice;
  u.rate = slow ? SLOW : 1;
  speechSynthesis.speak(u);
  return true;
}

export const hasVoice = () => !!window.speechSynthesis;
