import {net} from './sim.js'

export const budgets=[10000,50000,100000]
export function canResume(save){
 return !!save&&(save.cash>=500||save.bag.length>0)
}

// A missing value means this amount hasn't been played. Zero is a real break-even peak.
// The old global record did not store a starting amount, so never assign it to a tier.
const key=start=>'ppopgi-best-v1-'+start
export function readBest(storage,start){
 const value=storage.getItem(key(start))
 return value!==null&&Number.isSafeInteger(+value)&&+value>=0?+value:null
}
export function saveBest(storage,game){
 const best=Math.max(0,net(game))
 const previous=readBest(storage,game.start)
 if(previous===null||best>previous)storage.setItem(key(game.start),String(best))
 return Math.max(previous??0,best)
}
