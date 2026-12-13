import {useState,useRef} from 'react'
import {getCurrentUser} from '../../api/api'
import {actions,names,features,compatible,restore,predict,Capture} from './personal.mjs'
import {classify,Gate} from './gesture.mjs'

function storageKey(){
  try{return 'cookwave:pose:v1:'+(getCurrentUser()?.user_id??'guest')}catch{return null}
}
export function usePersonal(){
  const [key]=useState(storageKey)
  const [profile,setProfile]=useState(()=>{
    try{return key?restore(localStorage.getItem(key)):null}catch{return null}
  })
  const [draft,setDraft]=useState(null)
  const [note,tell]=useState('')
  const session=useRef({})
  function reset(){
    const gate=new Gate()
    gate.locked=true
    session.current={gate,feedback:'준비 중',capture:null}
  }
  function edit(next,msg=''){
    reset()
    setDraft(next)
    tell(msg)
  }
  function save(next){
    try{
      if(!key)throw Error()
      if(next)localStorage.setItem(key,JSON.stringify(next))
      else localStorage.removeItem(key)
    }catch{
      edit(null,'저장소에 접근할 수 없어 이번 조리 중에만 변경됩니다.')
      setProfile(next)
      return
    }
    setProfile(next)
    edit(null,next?.active?'내 손동작을 적용했어요.':'기본 손동작을 사용합니다.')
  }
  function record(){
    reset()
    session.current.capture=new Capture()
    tell('')
    setDraft({...draft,recording:true})
  }
  function frame(p,world,aspect,t,command){
    const state=session.current
    const gate=state.gate??=new Gate()
    const v=features(p,aspect)
    if(draft && draft.groups.length<3){
      const cap=state.capture
      if(!cap)return [0,'등록할 손 모양을 정하고 시작하세요.']
      const rows=cap.add(v,t)
      if(rows){
        if(!compatible(draft.groups,rows)){
          edit({...draft,recording:false},'앞선 손 모양과 다르게, 움직이지 않고 다시 등록하세요.')
        }else{
          const groups=[...draft.groups,rows]
          edit({groups,seen:[]},groups.length===3?'세 동작을 각각 시험해 주세요.':'등록 완료! 다른 손 모양을 골라 주세요.')
        }
      }
      return [cap.progress,v?'손 모양을 유지하세요.':'손 전체를 가까이 보여 주세요.']
    }
    const groups=draft?.groups??(profile?.active?profile.groups:null)
    const pose=groups?predict(groups,v):classify(p,world,aspect)
    const result=gate.update(pose,t)
    if(result){
      if(draft){
        state.feedback=names[result]+' 확인'
        if(!draft.seen.includes(result))setDraft({...draft,seen:[...draft.seen,result]})
      }else state.feedback=command(result)
    }
    return [gate.progress,gate.locked?state.feedback+' · 손을 잠시 내려 주세요':
      gate.key?names[gate.key]+' · 그대로 유지하세요':v?'손동작을 보여 주세요':'한 손을 가까이 보여 주세요']
  }
  function reconnect(){
    reset()
    if(draft?.recording)setDraft({...draft,recording:false})
  }
  return {draft,note,profile,edit,record,save,frame,reconnect,actions,names}
}
