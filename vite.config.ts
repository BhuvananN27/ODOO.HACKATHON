import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
const apiUrl = process.env.FIRSTGEAR_API_URL || 'http://127.0.0.1:' + (process.env.PORT || '4100')
export default defineConfig({root:'apps/web',plugins:[react(),tailwind()],server:{host:'127.0.0.1',port:5174,strictPort:false,proxy:{'/api':apiUrl}},preview:{proxy:{'/api':apiUrl}}})
