import {useLayoutEffect,useRef} from 'react'
import {useTour} from '../scene'
import {chapter,skies} from './timeline'

// Same camera, sampled on the desktop renderer. Keep the last decoded frame
// while seeking, including when the user changes direction over a slow link.
export function PrintedFrames(){
 const surface=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const panel=surface.current!
  let target=''
  function sync(){
   const {progress,hour}=useTour.getState()
   const t=chapter(progress)
   const frame=reduce.matches?(t<.7?0:32):Math.round(32*t)
   const sky=frame<=[32,20,24][hour]?skies[hour]:skies[0]
   const key=sky+frame
   if(target===key)return
   target=key
   const image=new Image()
   image.onload=()=>{
    if(target===key){
     panel.style.backgroundImage='url("'+image.src+'")'
     panel.dataset.frame=key
    }
   }
   image.src='/daybreak/frames/'+key+'.webp'
  }
  const unsubscribe=useTour.subscribe(sync)
  reduce.addEventListener('change',sync)
  sync()
  return ()=>{target='';unsubscribe();reduce.removeEventListener('change',sync)}
 },[])
 return <div className="still print-still" ref={surface} aria-hidden/>
}
