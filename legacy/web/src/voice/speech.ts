export function speakLocal(
  text: string,
  synth: SpeechSynthesis,
  Utterance: typeof SpeechSynthesisUtterance,
  rate = 1,
  onError?: () => void,
): boolean {
  synth.cancel();
  const voice = synth
    .getVoices()
    .find((v) => v.localService && /^ru(?:-|$)/i.test(v.lang));
  if (!voice) return false;
  const utterance = new Utterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = rate;
  utterance.onerror = () => onError?.();
  synth.speak(utterance);
  return true;
}
