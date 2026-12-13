import { useCookingTools } from './useCookingTools';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Volume2, VolumeX, Bell, BellOff, SwitchCamera, Video, VideoOff, ChevronDown, Hand, Timer as TimerIcon, X } from 'lucide-react';
import { usePersonal } from './usePersonal';
import { Timer } from './gesture.mjs';

const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const modelAssetPath = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const pad = n => String(n).padStart(2, '0');

function Camera({ onCommand }) {
  const video = useRef(null);
  const [enabled, enable] = useState(false);
  const [device, select] = useState('');
  const meter = useRef(null);
  const [rear, setRear] = useState(false);
  const [devices, list] = useState([]);
  const [message, status] = useState('');
  const { frame: handlePose, reconnect, ...personal } = usePersonal();
  const [ready, setReady] = useState(false);
  const processPose = useEffectEvent((...args) => handlePose(...args, onCommand));
  const interrupted = useEffectEvent(() => { reconnect(); setReady(false); });

  useEffect(() => {
    if (!enabled) return;
    const view = video.current;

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
      interrupted();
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
          const [progress, text] = processPose(result.landmarks[0], result.worldLandmarks?.[0], view.videoWidth / view.videoHeight, t);
          meter.current.style.width = Math.round(progress * 100) + '%';
          status(text);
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
        setReady(true);
        loop();
      } catch { fail(error); }
    }
    start();
    return release;
  }, [enabled, device, enable, select]);

  return <div className="space-y-2">
    <div className={enabled ? 'grid grid-cols-[36%_1fr] items-center gap-3 md:block md:space-y-3' : ''}>
      <video ref={video} hidden={!enabled} muted playsInline autoPlay
        style={{transform:rear?'none':'scaleX(-1)'}}
        className="h-[clamp(128px,19dvh,164px)] w-full rounded-2xl bg-espresso object-contain md:h-56" />
      <div className="min-w-0 space-y-2">
        {enabled && <>
          <div className="flex items-center gap-2 text-sm font-bold"><Hand size={16} className="text-caramel"/>손동작 인식</div>
          <p className="break-keep text-sm leading-snug text-muted">{message}</p>
          <div className="h-1 overflow-hidden rounded-full bg-cream-deep" aria-hidden="true"><div ref={meter} className="h-full w-0 rounded-full bg-caramel transition-[width] duration-75" /></div>
        </>}
        <div className="flex items-center gap-2">
          <button aria-label={enabled?'카메라 끄기':'카메라 켜기'} className={'btn min-h-11 '+(enabled?'btn-secondary flex-1 px-2':'btn-primary w-full')} onClick={() => {
            reconnect(); setReady(false); status(enabled ? '' : '카메라 연결 중'); enable(!enabled);
          }}>{enabled ? <><VideoOff size={17}/>끄기</> : <><Video size={18}/>카메라 켜기</>}</button>
          {enabled && <button aria-label={rear?'전면으로 전환':'후면으로 전환'} className="btn btn-secondary min-h-11 flex-1 px-2 md:hidden" onClick={() => {
            reconnect(); setReady(false); select(rear ? 'user' : 'environment'); status('카메라 전환 중');
          }}><SwitchCamera size={18}/>{rear?'전면':'후면'}</button>}
          {enabled && <select aria-label="카메라 선택" className="hidden max-w-[60%] rounded-xl border border-line bg-paper p-2 md:block" value={device}
            onChange={e => { reconnect(); setReady(false); select(e.target.value); status('카메라 연결 중'); }}>
            <option value="">기본 카메라</option>
            <option value="user">전면 카메라</option>
            <option value="environment">후면 카메라</option>
            {devices.map((d,i) => <option key={d.deviceId} value={d.deviceId}>{d.label || '카메라 '+(i+1)}</option>)}
          </select>}
        </div>
        {!enabled && <p className="text-center text-sm text-muted">{message || '카메라를 켜면 손짓으로 조리할 수 있어요.'}</p>}
      </div>
    </div>
    <PersonalPanel {...personal} ready={ready}/>
    {!personal.profile?.active && !personal.draft && <details className="group text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between border-t border-line font-bold">손동작 사용법<ChevronDown size={17} className="group-open:rotate-180"/></summary>
      <div className="rounded-xl bg-cream p-3 leading-7">
        <p>👌 다음 · 엄지와 검지 끝을 맞대세요.</p>
        <p>👉 이전 · 엄지와 검지만 펴세요.</p>
        <p>🤙 타이머 · 엄지와 새끼손가락만 펴세요.</p>
        <p className="text-muted">막대가 차면 손을 잠시 내려 주세요.</p>
      </div>
    </details>}
  </div>;
}

function Cooking({ title, steps, ingredients, close }) {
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
    <div className="mb-3 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm font-bold text-caramel">CookWave
          <span className="text-[11px] font-medium text-muted">{tools.awake?'화면 유지 중':'화면 유지 안 됨'}</span>
        </div>
        <h2 className="break-words text-xl font-bold leading-tight md:text-2xl">{title}</h2>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {tools.canSpeak && <button title="음성 안내" aria-label={'음성 안내 '+(tools.voice?'켜짐':'꺼짐')} className="btn btn-secondary size-11 p-0 aria-pressed:bg-butter aria-pressed:text-on-honey" aria-pressed={tools.voice} onClick={()=>tools.setVoice(!tools.voice)}>{tools.voice?<Volume2 size={19}/>:<VolumeX size={19}/>}</button>}
        {!!window.AudioContext && <button title="타이머 종료음" aria-label={'종료음 '+(tools.sound?'켜짐':'꺼짐')} className="btn btn-secondary size-11 p-0 aria-pressed:bg-butter aria-pressed:text-on-honey" aria-pressed={tools.sound} onClick={()=>tools.setSound(!tools.sound)}>{tools.sound?<Bell size={18}/>:<BellOff size={18}/>}</button>}
        <button aria-label="조리 모드 닫기" className="btn btn-ghost size-11 p-0" onClick={close}><X size={22} /></button>
      </div>
    </div>
    <div className="grid items-start gap-3 md:gap-5 md:grid-cols-[1.3fr_1fr]">
      <div className="contents md:block md:min-w-0 md:space-y-5">
        <div className="min-w-0 rounded-3xl bg-paper px-4 pt-4 pb-1 md:px-6 md:pt-6">
        <div className="flex items-center gap-4">
          <span className="shrink-0 text-sm font-bold text-caramel">{index+1} / {steps.length} 단계</span>
          <div role="progressbar" aria-label="조리 진행률" aria-valuenow={index+1} aria-valuemin={0} aria-valuemax={steps.length} className="flex flex-1 gap-1">
            {steps.map((_,j)=><span key={j} className={'h-1.5 flex-1 rounded-full '+(j<=index?'bg-caramel':'bg-cream-deep')}/>)}
          </div>
        </div>
        <p aria-live="polite" className="mt-3 whitespace-pre-line break-words break-keep text-[21px] font-bold leading-snug md:text-2xl">{steps[index]}</p>
        <div className="mt-4 grid grid-cols-[1fr_1.5fr] gap-3 [&>button]:min-h-11">
          <button className="btn btn-secondary disabled:opacity-40" disabled={!index} onClick={() => act(-1)}>← 이전</button>
          {index+1===steps.length ? <button className="btn btn-primary" onClick={close}>조리 마치기</button> :
          <button className="btn btn-primary" onClick={() => act(1)}>다음 →</button>}
        </div>
        {!!ingredients.length && <details className="group mt-3 border-t border-line"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold">재료와 분량<ChevronDown size={17} className="group-open:rotate-180"/></summary>
          {ingredients.map((item,j) => <p className="mt-2" key={j}>{item.name} {item.amount}</p>)}</details>}
        </div>
      </div>
      <div className="min-w-0 space-y-3 rounded-3xl bg-paper px-3 pt-3 pb-1 md:p-5">
        <div className="rounded-2xl bg-butter px-3 py-2 text-on-honey">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <div className="flex items-center gap-1 text-sm font-bold"><TimerIcon size={17}/>{running ? origin+'단계' : '타이머'}</div>
            {running ? <>
              <strong role="timer" className="text-3xl tabular-nums">{remaining===0 ? '시간 종료' : pad(Math.floor(remaining/60))+':'+pad(remaining%60)}</strong>
              {remaining>0 && <button className="min-h-11 px-2 text-sm font-bold underline" onClick={() => {timer.current.clear();display(null);}}>취소</button>}
            </> : <div className="flex items-center gap-1 text-sm">
              <input aria-label="분" className="h-11 w-11 rounded-xl bg-white text-center text-base" inputMode="numeric" type="number" min="0" max="99" value={minutes} onChange={e=>setMinutes(e.target.value)}/>분
              <input aria-label="초" className="h-11 w-11 rounded-xl bg-white text-center text-base" inputMode="numeric" type="number" min="0" max="59" value={seconds} onChange={e=>setSeconds(e.target.value)}/>초
              <button className="btn btn-primary ml-1 min-h-11 px-4" onClick={()=>act(2)}>시작</button>
            </div>}
          </div>
          {error && <p role="alert">{error}</p>}
          {running && <p className="text-xs">조리 모드를 닫으면 타이머도 종료돼요.</p>}
        </div>
        <Camera onCommand={act}/>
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

function PersonalPanel({draft,profile,edit,record,save,note,ready,actions,names}) {
  const btn='btn btn-secondary min-h-11 px-3 text-sm'
  const main='btn btn-primary min-h-11 px-3 text-sm disabled:opacity-50'
  const n=draft?.groups.length
  const active=profile?.active
  const [deleting,ask]=useState(false)
  return <section className="space-y-2 rounded-2xl border border-line bg-cream p-3 text-sm leading-relaxed">
    <strong className="block text-caramel">{draft ? n===3?'손동작 테스트':(n+1)+' / 3 · '+names[actions[n]] : active?'내 손동작 사용 중':'기본 손동작 사용 중'}</strong>
    {draft ? <>
      <p className="text-muted">등록과 테스트 중에는 손짓으로 조리 명령이 실행되지 않아요.</p>
      {n<3 ? <>
        <p>손가락을 펴거나 접어 서로 다른 모양을 만드세요. 시작 후 약 3초간 한 손을 유지하세요.</p>
        <p className="text-muted">예시 · 손바닥 / 브이 / 주먹</p>
        <div className="flex flex-wrap gap-2">
          {draft.recording?<button className={btn} onClick={()=>edit({...draft,recording:false})}>수집 중지</button>:
          <button className={main} disabled={!ready} onClick={record}>{ready?'등록 시작':'카메라 준비 필요'}</button>}
          {n>0&&<button className={btn} onClick={()=>edit({groups:draft.groups.slice(0,-1),seen:[]})}>한 단계 뒤로</button>}
        </div>
      </>:<>
        <p>세 동작을 한 번씩 보여 주고 매번 손을 내리세요. 표시된 명령이 맞는지 확인하세요.</p>
        <div className="flex flex-wrap gap-2 font-bold">{actions.map(k=><span key={k}>{draft.seen.includes(k)?'✓':'○'} {names[k]}</span>)}</div>
        <div className="flex flex-wrap gap-2">
          <button className={main} disabled={draft.seen.length!==3} onClick={()=>save({active:true,groups:draft.groups})}>저장하고 적용</button>
          <button className={btn} onClick={()=>edit({groups:[],seen:[]})}>다시 등록</button>
        </div>
      </>}
      <button className={btn} onClick={()=>edit(null)}>취소</button>
    </>:deleting?<><p>저장된 세 동작을 삭제할까요?</p>
      <button className={btn} onClick={()=>{ask(false);save(null)}}>삭제 확인</button>
      <button className={btn} onClick={()=>ask(false)}>취소</button></>:<>
      <div className="flex flex-wrap gap-2">
        <button className={main} disabled={!ready} onClick={()=>edit({groups:[],seen:[]})}>{profile?'다시 등록':'내 손동작 등록'}</button>
        {profile&&<><button className={btn} onClick={()=>save({...profile,active:!active})}>{active?'기본으로 전환':'내 손동작 사용'}</button>
        <button className={btn} onClick={()=>ask(true)}>삭제</button></>}
      </div>
      {!ready&&<p>카메라를 켜면 등록할 수 있어요.</p>}
    </>}
    <p className="text-xs text-muted">영상은 저장하지 않아요. 손 모양 특징값은 이 브라우저에 저장하며 비회원은 같은 설정을 공유해요.</p>
    <p role="status" className="text-caramel">{note}</p>
  </section>
}
