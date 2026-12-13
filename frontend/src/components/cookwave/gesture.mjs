// 1 next, -1 previous, 2 timer, 0 neutral. World coordinates for joint angles.
export function classify(p,world,aspect=4/3){
 if(!p||p.length!==21)return 0
 const screen=p.map(({x,y})=>[x*aspect,y,0])
 const pts=world?.length===21?world.map(({x,y,z})=>[x,y,z]):screen
 const vec=(a,b)=>pts[a].map((x,j)=>x-pts[b][j])
 const len=v=>Math.hypot(...v)
 const dist=(a,b)=>len(vec(a,b))
 const gap=(a,b)=>Math.hypot(screen[a][0]-screen[b][0],screen[a][1]-screen[b][1])
 const scale=(gap(0,9)+gap(5,17))/2
 if(scale<.055)return 0
 const palm=(dist(0,9)+dist(5,17))/2
 function straight(a,b,c,threshold=.68){
  const u=vec(a,b),v=vec(c,b)
  return u.reduce((s,x,j)=>s+x*v[j],0)/(len(u)*len(v))< -threshold
 }
 const open=k=>straight(k-3,k-2,k)&&dist(k,0)>dist(k-2,0)+.10*palm
 const folded=k=>!open(k)&&dist(k,0)<dist(k-2,0)+.12*palm
 const rest=[12,16,20]
 // A curved ring finger or pinky can still be extended during a pinch.
 const raised=k=>straight(k-3,k-2,k,.40)&&dist(k,0)>dist(k-2,0)+.04*palm
 if(gap(4,8)<.38*scale&&dist(4,8)<.52*palm&&rest.every(raised)&&rest.filter(open).length>=2)return 1
 if(open(20)&&[8,12,16].every(folded)&&straight(2,3,4)&&dist(4,5)>.54*palm&&dist(4,20)>1.1*palm)return 2
 if(!rest.every(folded)||!straight(2,3,4)||dist(4,5)<.54*palm)return 0
 if(open(8)&&gap(4,8)>.48*scale)return -1
 return 0
}
export class Timer{
 start(seconds,now){
  if(this.end!=null||!Number.isInteger(seconds)||seconds<1||seconds>5999)return false
  this.end=now+seconds*1000
  return true
 }
 tick(now){
  if(this.end==null)return null
  if(now<this.end)return Math.ceil((this.end-now)/1000)
  this.returnAt??=now+3000
  if(now<this.returnAt)return 0
  this.clear()
  return null
 }
 clear(){this.end=this.returnAt=null}
}
// Keep a short history so isolated tracking errors do not restart a hold.
// Require 75% support and an actual match on the triggering frame.
export class Gate {
 constructor(){
  this.history=[]
  this.locked=false
  this.progress=0
  this.key=0
  this.last=-Infinity
 }
 update(pose,t){
  if(t-this.last>300){
   this.history=[]
   this.neutral=null
  }
  this.last=t
  if(this.locked){
   if(pose)this.neutral=null
   else this.neutral??=t
   if(this.neutral!=null && t-this.neutral>=350){
    this.locked=false
    this.key=0
    this.progress=0
   }
   return 0
  }
  this.history=this.history.filter(f=>t-f.t<=950)
  this.history.push({pose,t})
  const recent=this.history.filter(f=>t-f.t<=170 && f.pose)
  this.key=0
  this.progress=0
  if(!recent.length)return 0
  const key=recent.at(-1).pose
  const hold=key===2?650:530
  // Backtrack only to the most recent uninterrupted cluster of matches.
  let count=0, total=0, earliest=t, next=t
  for(let i=this.history.length-1;i>=0;i--){
   const f=this.history[i]
   if(f.pose!==key)continue
   if(next-f.t>250)break
   next=earliest=f.t
   count++
   total=this.history.length-i
   if(t-earliest>=hold)break
  }
  this.key=key
  this.progress=Math.min(1,(t-earliest)/hold,count/4,count/(.75*total))
  if(this.progress===1 && pose===key){
   this.locked=true
   this.neutral=null
   this.history=[]
   return key
  }
  return 0
 }
}
