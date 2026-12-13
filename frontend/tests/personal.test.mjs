import assert from 'node:assert/strict'
import {features,compatible,predict,restore,Capture} from '../src/components/cookwave/personal.mjs'
function hand(type){
 const p=Array.from({length:21},()=>({x:.5,y:.8}))
 for(let j=0;j<4;j++){
  const x=.35+j*.1,k=5+4*j
  const open=type==='ok'?j>0:type==='prev'?j===0:['timer','pinky'].includes(type)?j===3:type==='palm'
  ;[.48,.35,open?.25:.44,open?.15:.55].forEach((y,i)=>p[k+i]={x,y})
 }
 const thumb=type==='thumb'?[[.3,.52],[.3,.35],[.3,.18]]:[[.38,.64],[.25,.61],[.12,.58]]
 thumb.forEach(([x,y],i)=>p[i+2]={x,y})
 if(type==='pinky')p[4]={x:.45,y:.50}
 if(type==='ok')p[4]={...p[8]}
 return p
}
const groups=[]
for(const type of ['palm','prev','fist']){
 const capture=new Capture()
 const v=features(hand(type),4/3)
 capture.add(v,0)
 capture.add(null,120)
 assert.equal(capture.progress,0)
 for(let i=0;i<19;i++)assert.equal(capture.add(v,i*150),undefined)
 const rows=capture.add(v,19*150)
 assert(compatible(groups,rows))
 groups.push(rows)
 assert(!compatible(groups,rows))
}
for(const [i,type] of ['palm','prev','fist'].entries()){
 const q=hand(type).map(({x,y})=>({x:1-x*.7,y:y*.7}))
 assert.equal(predict(groups,features(q,4/3)),[1,-1,2][i])
}
assert.equal(predict(groups,features(hand('ok'),4/3)),0)
assert.equal(predict(groups,null),0)
assert.equal(restore('bad'),null)
assert.equal(restore(JSON.stringify({active:true,groups:[groups[0],groups[0],groups[1]]})),null)
assert.deepEqual(restore(JSON.stringify({active:true,groups})),{active:true,groups})
console.log('personal tests passed')
