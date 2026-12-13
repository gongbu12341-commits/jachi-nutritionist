import { useEffect, useRef, useState } from 'react';

export function useCookingTools(index, step, remaining) {
  const [awake, setAwake] = useState(false);
  const [voice, setVoice] = useState(false);
  const [sound, setSound] = useState(true);
  const audio = useRef(null);
  const canSpeak = !!window.speechSynthesis && !!window.SpeechSynthesisUtterance;

  useEffect(() => {
    let disposed = false, lock, pending = false;
    async function request() {
      if (disposed || pending || document.hidden || !navigator.wakeLock || (lock && !lock.released)) return;
      pending = true;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (disposed || document.hidden) { await lock.release(); return; }
        setAwake(true);
        lock.addEventListener('release', () => { if (!disposed) setAwake(false); });
      } catch { if (!disposed) setAwake(false); }
      finally { pending = false; }
    }
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', request);
      lock?.release().catch(() => {});
    };
  }, []);

  function prepare() {
    if (!window.AudioContext) return;
    try {
      audio.current ??= new window.AudioContext();
      if (audio.current.state === 'suspended') audio.current.resume().catch(() => {});
    } catch { setSound(false); }
  }
  useEffect(() => () => {
    audio.current?.close().catch(() => {});
    audio.current = null;
  }, []);
  useEffect(() => {
    const ctx = audio.current;
    if (remaining !== 0 || !sound || !ctx) return;
    for (const [i,hz] of [660,880,990].entries()) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      const start = ctx.currentTime + i * 0.27;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.15, start+.02);
      gain.gain.exponentialRampToValueAtTime(.001, start+.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start); osc.stop(start+.25);
    }
  }, [remaining, sound]);

  useEffect(() => {
    if (!voice) return;
    speak(index+1+'단계. '+step);
    const cancel = () => window.speechSynthesis.cancel();
    document.addEventListener('visibilitychange', cancel);
    return () => { document.removeEventListener('visibilitychange', cancel); cancel(); };
  }, [voice, index, step]);
  return { awake, voice, setVoice, sound, setSound, prepare, canSpeak };
}

export function speak(text) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance || document.hidden) return;
  const line = new window.SpeechSynthesisUtterance(text);
  line.lang = 'ko-KR';
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(line);
}
