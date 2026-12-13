export const actions = [1,-1,2]
export const names = {1:'다음 단계','-1':'이전 단계',2:'타이머'}
const count = 20
// Pairwise distances are invariant to translation, rotation and mirroring.
export function features(points,aspect=1){
  if(points?.length!==21 || !points.every(p=>p && Number.isFinite(p.x)&&Number.isFinite(p.y)))return null
  const gap=(i,j)=>Math.hypot((points[i].x-points[j].x)*aspect,points[i].y-points[j].y)
  const scale=(gap(0,9)+gap(5,17))/2
  if(!(scale>.055))return null
  const pairs=[]
  for(const tip of [4,8,12,16,20]){
    for(const base of [0,tip-3,9])pairs.push([tip,base])
    for(let other=4;other<tip;other+=4)pairs.push([tip,other])
  }
  const v=pairs.map(([i,j])=>Number((gap(i,j)/scale).toFixed(4)))
  return valid(v)?v:null
}
const valid=v=>Array.isArray(v)&&v.length===25&&v.every(x=>Number.isFinite(x)&&x>=0&&x<7)
const distance=(a,b)=>Math.sqrt(a.reduce((n,x,i)=>n+(x-b[i])**2,0)/25)
export function compatible(groups,samples){
  if(samples.length!==count||!samples.every(valid))return false
  const center=samples[0].map((_,i)=>samples.reduce((s,v)=>s+v[i],0)/count)
  return samples.every(v=>distance(v,center)<.16)&&
    groups.every(group=>group.every(v=>samples.every(w=>distance(v,w)>.215)))
}
export function restore(raw){
  try{
    const p=JSON.parse(raw)
    if(typeof p.active==='boolean' && p.groups.length===3 &&
      p.groups.every((g,i)=>compatible(p.groups.slice(0,i),g)))return p
  }catch{ /* Invalid or missing profile. */ }
  return null
}
export function predict(groups,v){
  if(!v||groups?.length!==3)return 0
  const sorted=groups.flatMap((g,i)=>g.map(w=>[distance(w,v),actions[i]])).sort((a,b)=>a[0]-b[0])
  const [d,k]=sorted[0]
  if(d>.17||sorted[4][0]>.205||sorted.slice(0,5).filter(x=>x[1]===k).length<4)return 0
  return sorted.find(x=>x[1]!==k)[0]-d>.055?k:0
}
export class Capture {
  constructor(){this.reset()}
  reset(){this.rows=[];this.last=-Infinity}
  add(v,t){
    if(!v||t-this.last>400)this.reset()
    if(!v||t-this.last<120)return
    if(this.rows.length && distance(this.rows[0],v)>.19)this.reset()
    this.rows.push(v)
    this.last=t
    if(this.rows.length===count)return this.rows
  }
  get progress(){return this.rows.length/count}
}
