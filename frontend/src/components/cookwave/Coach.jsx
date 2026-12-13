import { speak } from './useCookingTools';
import { useEffectEvent, useEffect, useRef, useState } from 'react';
import { API_BASE, getCurrentUser } from '../../api/api';

function capture(video) {
  if (!video?.srcObject?.active || video.readyState < 2 || !video.videoWidth) {
    throw new Error('카메라 화면이 준비된 뒤 다시 눌러 주세요.');
  }
  const frame = document.createElement('canvas');
  const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
  frame.width = Math.round(video.videoWidth * scale);
  frame.height = Math.round(video.videoHeight * scale);
  frame.getContext('2d').drawImage(video, 0, 0, frame.width, frame.height);
  return frame.toDataURL('image/jpeg', 0.76).split(',')[1];
}

export default function Coach({ voice, video, title, steps, index }) {
  const read = useEffectEvent(text => { if (voice) speak(text); });
  const [mode, run] = useState('');
  const [report, setReport] = useState(null);
  const [status, show] = useState('');
  const lastSent = useRef(-Infinity);
  const active = useRef(null);
  const step = steps[index], next = steps[index+1] || '';
  function stop() {
    active.current?.abort();
    run('');
    show('');
  }
  useEffect(() => {
    if (!mode) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    let scheduled, timeout;
    function pause() {
      if (!document.hidden) return;
      controller.abort();
      run('');
      show('화면을 벗어나 분석을 멈췄어요.');
    }
    document.addEventListener('visibilitychange', pause);
    async function check() {
      if (signal.aborted) return;
      if (document.hidden) return pause();
      try {
        const token = getCurrentUser()?.token;
        if (!token) throw new Error('로그인 후 이용해 주세요.');
        const wait = lastSent.current + 10500 - performance.now();
        if (wait > 0) {
          show('다음 촬영을 기다리고 있어요.');
          scheduled = setTimeout(check, wait);
          return;
        }
        const before = capture(video.current);
        show('촬영 중 · 2초 동안 조리대를 비춰 주세요.');
        await new Promise(resolve => { scheduled = setTimeout(resolve, 2000); });
        if (signal.aborted || document.hidden) return;
        const after = capture(video.current);
        const time = new Date().toLocaleTimeString('ko-KR');
        show('두 장면을 비교하고 있어요.');
        lastSent.current = performance.now();
        timeout = setTimeout(() => controller.abort('timeout'), 35000);
        const response = await fetch(API_BASE + '/api/cookwave/check', {
          method:'POST', signal,
          headers: { 'Content-Type':'application/json', Authorization:'Bearer '+token },
          body: JSON.stringify({ title:title.slice(0,200), step:step.slice(0,1200), next_step:next.slice(0,500), before, after })
        });
        const result = await response.json().catch(()=>({}));
        if (!response.ok || !result.feedback) {
          throw new Error(response.status===404 ? '서버에 조리 피드백 API가 아직 없어요.' :
            typeof result.detail==='string' ? result.detail : '서버 연결과 로그인을 확인해 주세요.');
        }
        if (signal.aborted) return;
        setReport({ index, time, text:result.feedback });
        read(result.feedback);
        if (mode==='auto') {
          show('자동 확인 중');
          scheduled = setTimeout(check, Math.max(0, lastSent.current+13000-performance.now()));
        } else stop();
      } catch (err) {
        if (signal.aborted && signal.reason!=='timeout') return;
        run('');
        show(signal.aborted ? '응답이 늦어 분석을 멈췄어요.' : err.message);
      } finally { clearTimeout(timeout); }
    }
    scheduled = setTimeout(check, 0);
    return () => {
      controller.abort();
      clearTimeout(scheduled);
      clearTimeout(timeout);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [mode, video, index, step, next, title]);

  return <div className="order-last rounded-3xl bg-paper p-5 text-sm leading-relaxed">
    <strong className="text-base text-caramel">AI 조리 코치</strong>
    <p className="my-2">팬이나 도마만 비춰 주세요. 확인을 누르면 2초 간격의 사진 두 장과 레시피 정보가 서버를 거쳐 Google Gemini로 전송돼요. 자동 확인은 약 15초마다 반복돼요.</p>
    <div className="flex flex-wrap gap-2">
      {mode ? <button className="btn btn-secondary" onClick={stop}>분석 중지</button> : <>
        <button className="btn btn-primary" onClick={()=>{setReport(null);run('once');}}>한 번 확인</button>
        <button className="btn btn-secondary" onClick={()=>{setReport(null);run('auto');}}>자동 확인 시작</button>
      </>}
    </div>
    <div role="status" className="mt-2">{status}
      {report?.index===index && <div className="mt-2 rounded-xl bg-cream p-3">
        <small>{index+1}단계 · {report.time} 촬영</small><p className="mt-1 font-bold">{report.text}</p>
      </div>}
    </div>
    <p className="mt-2 text-xs text-muted">화면으로 보이는 변화만 참고하세요. 속까지 익었는지는 판단할 수 없어요.</p>
  </div>;
}
