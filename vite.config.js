import {defineConfig} from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
export default defineConfig(({command})=>({base:'./',plugins:command==='serve'?[basicSsl()]:[],server:{host:true,https:true}}));
