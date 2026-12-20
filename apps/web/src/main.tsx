import {lazy,Suspense,useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {QueryClient,QueryClientProvider} from '@tanstack/react-query'
import './base.css'
import Landing from './Landing'
import {applyPalette} from './palette'
applyPalette()
const Ops=lazy(()=>import('./ops/Ops'))
const client=new QueryClient({defaultOptions:{queries:{retry:false}}})
function App(){
 const [app,set]=useState(location.hash.startsWith('#/')||location.pathname.startsWith('/admin'))
 useEffect(()=>{function change(){const next=location.hash.startsWith('#/')||location.pathname.startsWith('/admin');if(next!==app){scrollTo(0,0);set(next)}}window.addEventListener('hashchange',change);window.addEventListener('popstate',change);return ()=>{window.removeEventListener('hashchange',change);window.removeEventListener('popstate',change)}},[app])
 return app?<Suspense fallback={<p role="status" style={{padding:32}}>Opening FirstGear…</p>}><Ops/></Suspense>:<Landing/>
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><App/></QueryClientProvider>)
