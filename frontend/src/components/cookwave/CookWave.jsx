import { useCookingTools } from './useCookingTools';
import Coach from './Coach';
import { useImperativeHandle, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Hand, Timer as TimerIcon, X } from 'lucide-react';
import { classify, Gate, Timer } from './gesture.mjs';

const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const modelAssetPath = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const pad = n => String(n).padStart(2, '0');

function Camera({ onCommand, video: sharedVideo, enabled, enable, device, select }) {
  const video = useRef(null);
  useImperativeHandle(sharedVideo, () => video.current, []);
  const meter = useRef(null);
  const [rear, setRear] = useState(false);
  const [devices, list] = useState([]);
  const [message, status] = useState('');
  const command = useEffectEvent(onCommand);

  useEffect(() => {
    if (!enabled) return;
    const view = video.current;
    const gate = new Gate();
    const labels = {1:'다음 단계', '-1':'이전 단계', 2:'타이머'};
    let feedback = '';
    let disposed = false, stream, model, frame, last = -1;
    function release() {
      disposed = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach(t => t.stop());
      if (view.srcObject === stream) view.srcObject = null;
      model?.close();
      model = null;
    }
    function fail(text) {
      if (disposed) return;
      release();
      enable(false);
      select('');
      list([]);
      status(text);
    }
    function loop() {
      if (disposed) return;
      try {
        if (view.readyState >= 2 && last !== view.currentTime) {
          last = view.currentTime;
          const t = performance.now();
          const result = model.detectForVideo(view, t);
          const pose = classify(result.landmarks[0], result.worldLandmarks?.[0], view.videoWidth / view.videoHeight);
          const action = gate.update(pose, t);
          if (action) feedback = command(action);
          meter.current.style.width = Math.round(gate.progress * 100) + '%';
          status(gate.locked ? feedback + ' · 손을 잠시 내려 주세요'
            : gate.key ? labels[gate.key] + ' · 그대로 유지하세요'
            : result.landmarks[0] ? '손동작을 보여 주세요' : '카메라에 한 손을 보여 주세요');
        }
        frame = requestAnimationFrame(loop);
      } catch { fail('손동작을 읽지 못했어요. 카메라를 다시 켜 주세요.'); }
    }
    async function start() {
      let error = '카메라 권한과 연결을 확인해 주세요.';
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
          width: 640, height: 480, frameRate: { ideal: 24 },
          ...(['user','environment'].includes(device) ? { facingMode: { exact: device } } :
            device ? { deviceId: { exact: device } } : {})
        }});
        if (disposed) return release();
        const track = stream.getVideoTracks()[0];
        const facing = track.getSettings?.().facingMode;
        setRear(facing ? facing === 'environment' : device === 'environment');
        track.onended = () => fail('카메라 연결이 끊겼어요.');
        view.srcObject = stream;
        await view.play();
        if (disposed) return;
        const inputs = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (disposed) return;
        list(inputs.filter(d => d.kind === 'videoinput' && d.deviceId));
        error = '손동작 모델을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
        status('손동작 인식을 준비하고 있어요');
        const url = base + '/vision_bundle.mjs';
        const { FilesetResolver, HandLandmarker } = await import(/* @vite-ignore */ url);
        if (disposed) return;
        const files = await FilesetResolver.forVisionTasks(base + '/wasm');
        if (disposed) return;
        model = await HandLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath }, runningMode: 'VIDEO', numHands: 1
        });
        if (disposed) return release();
        loop();
      } catch { fail(error); }
    }
    start();
    return release;
  }, [enabled, device, enable, select]);

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button className="btn btn-secondary" onClick={() => {
        status(enabled ? '' : '카메라 연결 중'); enable(!enabled);
      }}>{enabled ? '카메라 끄기' : '카메라 켜기'}</button>
      {enabled && <button className="btn btn-secondary md:hidden" onClick={() => {
        select(rear ? 'user' : 'environment'); status('카메라 전환 중');
      }}>{rear ? '전면으로 전환' : '후면으로 전환'}</button>}
      {enabled && <select aria-label="카메라 선택" className="hidden md:block max-w-[55%] rounded-xl border border-line bg-paper p-2" value={device}
        onChange={e => { select(e.target.value); status('카메라 연결 중'); }}>
        <option value="">기본 카메라</option>
        <option value="user">전면 카메라</option>
        <option value="environment">후면 카메라</option>
        {devices.map((d,i) => <option key={d.deviceId} value={d.deviceId}>{d.label || '카메라 '+(i+1)}</option>)}
      </select>}
    </div>
    <video ref={video} hidden={!enabled} muted playsInline autoPlay style={{transform: rear ? 'none' : 'scaleX(-1)'}} className="max-h-44 md:max-h-60 w-full rounded-2xl bg-espresso object-contain" />
    {enabled && <div className="h-1.5 overflow-hidden rounded-full bg-cream-deep" aria-hidden="true"><div ref={meter} className="h-full w-0 rounded-full bg-caramel transition-[width] duration-75" /></div>}
    <p className="text-sm text-muted">{message || '카메라를 켜면 손짓으로 조리할 수 있어요.'}</p>
    <div className="rounded-xl bg-cream p-4 text-sm leading-7">
      <p>👌 다음 · 엄지와 검지 끝을 맞대세요.</p>
      <p>👉 이전 · 엄지와 검지만 펴세요.</p>
      <p>🤙 타이머 · 엄지와 새끼손가락만 펴세요.</p>
      <p className="text-muted">막대가 찰 때까지 유지한 뒤 손을 잠시 내려 주세요.</p>
    </div>
  </div>;
}

function Cooking({ title, steps, ingredients, close }) {
  const video = useRef(null);
  const [enabled, enable] = useState(false);
  const [device, select] = useState('');
  const dialog = useRef(null);
  const [index, move] = useState(0);
  const [minutes, setMinutes] = useState('5');
  const [seconds, setSeconds] = useState('0');
  const [remaining, display] = useState(null);
  const [error, warn] = useState('');
  const [origin, mark] = useState(0);
  const timer = useRef(new Timer());
  const running = remaining !== null;
  const tools = useCookingTools(index, steps[index], remaining);
  useEffect(() => {
    const panel = dialog.current;
    panel.showModal();
    return () => panel.close();
  }, []);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => display(timer.current.tick(performance.now())), 150);
    return () => clearInterval(id);
  }, [running]);
  function act(code) {
    if (code !== 2) {
      if (code === 1 && index === steps.length - 1) return '마지막 단계예요';
      if (code === -1 && !index) return '첫 단계예요';
      move(i => Math.max(0, Math.min(steps.length-1, i+code)));
      return code === 1 ? '다음 단계로 이동했어요' : '이전 단계로 이동했어요';
    }
    if (timer.current.end != null) return '타이머가 이미 실행 중이에요';
    const duration = Number(minutes)*60 + Number(seconds);
    if (![minutes, seconds].every(x => /^\d{1,2}$/.test(x)) || Number(seconds)>59 ||
        !timer.current.start(duration, performance.now())) {
      warn('1초부터 99분 59초까지 설정해 주세요.');
      return '시간을 확인해 주세요';
    }
    warn(''); mark(index+1); display(duration);
    return '타이머를 시작했어요';
  }
  return <dialog ref={dialog} onClickCapture={tools.prepare} aria-label="손짓 조리 모드" onCancel={e => { e.preventDefault(); close(); }}
    className="m-auto h-dvh max-h-dvh w-full max-w-5xl overflow-y-auto overscroll-contain bg-cream px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] text-ink shadow-xl backdrop:bg-black/50 md:h-auto md:max-h-[94dvh] md:w-[94vw] md:rounded-[28px] md:p-7">
    <div className="mb-3 flex items-center justify-between gap-4">
      <div><div className="text-sm font-bold text-caramel">CookWave · 손짓 조리</div>
      <h2 className="break-words text-xl md:text-2xl font-bold">{title}</h2></div>
      <button aria-label="조리 모드 닫기" className="btn btn-secondary shrink-0" onClick={close}><X size={20} /></button>
    </div>
    <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-bold">
      {tools.canSpeak && <button className="rounded-full border border-line bg-paper px-3 py-2.5" aria-pressed={tools.voice} onClick={()=>tools.setVoice(!tools.voice)}>음성 안내 {tools.voice?'켜짐':'꺼짐'}</button>}
      {!!window.AudioContext && <button className="rounded-full border border-line bg-paper px-3 py-2.5" aria-pressed={tools.sound} onClick={()=>tools.setSound(!tools.sound)}>종료음 {tools.sound?'켜짐':'꺼짐'}</button>}
      <span className="text-muted">{tools.awake?'화면 유지 중':'화면 유지 안 됨'}</span>
    </div>
    <div className="grid items-start gap-3 md:gap-5 md:grid-cols-[1.3fr_1fr]">
      <div className="contents md:block md:min-w-0 md:space-y-5">
        <div className="min-w-0 rounded-3xl bg-paper p-4 md:p-6">
        <div className="font-bold text-caramel">{index+1} / {steps.length} 단계</div>
        <progress aria-label="조리 진행률" className="my-2 md:my-4 h-2 w-full accent-caramel" value={index+1} max={steps.length}/>
        <p aria-live="polite" className="min-h-32 whitespace-pre-line break-words text-xl md:text-2xl font-bold leading-relaxed">{steps[index]}</p>
        <div className="my-3 md:my-5 flex justify-between">
          <button className="btn btn-secondary disabled:opacity-40" disabled={!index} onClick={() => act(-1)}>← 이전</button>
          {index+1===steps.length ? <button className="btn btn-primary" onClick={close}>조리 마치기</button> :
          <button className="btn btn-primary" onClick={() => act(1)}>다음 →</button>}
        </div>
        {!!ingredients.length && <details className="border-t border-line pt-4"><summary className="cursor-pointer font-bold">재료와 분량</summary>
          {ingredients.map((item,j) => <p className="mt-2" key={j}>{item.name} {item.amount}</p>)}</details>}
        </div>
        {enabled && <Coach voice={tools.voice} key={device} video={video} title={title} steps={steps} index={index}/>}
      </div>
      <div className="min-w-0 space-y-3 rounded-3xl bg-paper p-3 md:p-5">
        <div className="space-y-2 rounded-2xl bg-butter p-3 md:p-4 text-on-honey">
          <div className="flex items-center gap-2 font-bold"><TimerIcon size={18}/>{running ? origin+'단계 · ' : ''}조리 타이머</div>
          {running ? <div className="flex flex-wrap items-center justify-between gap-2">
            <strong role="timer" className="text-4xl tabular-nums">{remaining===0 ? '시간 종료' : pad(Math.floor(remaining/60))+':'+pad(remaining%60)}</strong>
            {remaining>0 && <button className="font-bold underline" onClick={() => {timer.current.clear();display(null);}}>취소</button>}
          </div> : <div className="flex flex-wrap items-center gap-2">
            <input aria-label="분" className="w-16 rounded-lg bg-white p-2" inputMode="numeric" type="number" min="0" max="99" value={minutes} onChange={e=>setMinutes(e.target.value)}/>분
            <input aria-label="초" className="w-16 rounded-lg bg-white p-2" inputMode="numeric" type="number" min="0" max="59" value={seconds} onChange={e=>setSeconds(e.target.value)}/>초
            <button className="btn btn-primary" onClick={()=>act(2)}>시작</button>
          </div>}
          {error && <p role="alert">{error}</p>}
          {running && <p className="text-xs">조리 모드를 닫으면 타이머도 종료돼요.</p>}
        </div>
        <Camera onCommand={act} video={video} enabled={enabled} enable={enable} device={device} select={select}/>
      </div>
    </div>
  </dialog>;
}

export default function CookWave(props) {
  const [open, setOpen] = useState(false);
  return <div className="mb-6">
    <button className="btn btn-primary" onClick={()=>setOpen(true)}><Hand size={18}/>CookWave 사용하기</button>
    {open && <Cooking {...props} close={()=>setOpen(false)}/>}
  </div>;
}
