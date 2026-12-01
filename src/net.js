// Conexión P2P sin servidor: WebRTC con señalización por QR/código (sirve sin internet, en un mismo WiFi o hotspot).
import jsQR from 'jsqr';
import QRCode from 'qrcode';

const b64=u8=>btoa(String.fromCharCode(...u8)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
// Código binario mínimo (~70 bytes): ufrag, pwd, huella DTLS y candidatos IPv4/mDNS. El resto del SDP se reconstruye al recibirlo.
// Menos bytes = QR con menos módulos = lo lee hasta una webcam borrosa.
const enc=new TextEncoder(),dec=new TextDecoder();
const g1=(sdp,re)=>(sdp.match(re)||[])[1];
const CAND=/a=candidate:\S+ \d+ udp \d+ (\S+) (\d+) typ host/g,V4=/^\d+\.\d+\.\d+\.\d+$/;
async function packDesc(d){
  const sdp=d.sdp,u=enc.encode(g1(sdp,/a=ice-ufrag:(\S+)/)),p=enc.encode(g1(sdp,/a=ice-pwd:(\S+)/));
  const fp=Uint8Array.from(g1(sdp,/a=fingerprint:sha-256 (\S+)/).split(':').map(x=>parseInt(x,16)));
  const all=[...sdp.matchAll(CAND)].map(m=>[m[1],+m[2]]);
  let c=all.filter(x=>V4.test(x[0])||!x[0].includes(':'));if(!c.length)c=all;
  const o=[d.type==='offer'?1:2,u.length,...u,p.length,...p,...fp,c.length];
  for(const[ip,port]of c){
    if(V4.test(ip))o.push(4,...ip.split('.').map(Number),port>>8,port&255);
    else{const h=enc.encode(ip);o.push(0,h.length,...h,port>>8,port&255);}
  }
  return b64(Uint8Array.from(o));
}
async function unpackDesc(code){
  const b=unb64(code.trim());let i=0;const offer=b[i++]===1;
  const ul=b[i++],u=dec.decode(b.slice(i,i+=ul)),pl=b[i++],p=dec.decode(b.slice(i,i+=pl));
  const fp=[...b.slice(i,i+=32)].map(x=>x.toString(16).padStart(2,'0').toUpperCase()).join(':');
  const n=b[i++],cand=[];
  for(let k=0;k<n;k++){
    const t=b[i++];let ip;
    if(t===4)ip=[...b.slice(i,i+=4)].join('.');else{const l=b[i++];ip=dec.decode(b.slice(i,i+=l));}
    const port=(b[i++]<<8)|b[i++];
    cand.push(`a=candidate:${k+1} 1 udp ${2122260223-k} ${ip} ${port} typ host generation 0`);
  }
  const sdp=['v=0','o=- 1 2 IN IP4 127.0.0.1','s=-','t=0 0','a=group:BUNDLE 0','a=msid-semantic: WMS','m=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0',...cand,
    'a=ice-ufrag:'+u,'a=ice-pwd:'+p,'a=ice-options:trickle','a=fingerprint:sha-256 '+fp,'a=setup:'+(offer?'actpass':'active'),'a=mid:0','a=sctp-port:5000','a=max-message-size:262144',''].join('\r\n');
  return{type:offer?'offer':'answer',sdp};
}

function gathered(pc){
  return new Promise(res=>{
    if(pc.iceGatheringState==='complete')return res();
    const t=setTimeout(res,3000);
    pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);res();}});
  });
}
function wrap(dc,pc){
  const t={send:o=>dc.readyState==='open'&&dc.send(JSON.stringify(o)),onmessage:null,onclose:null,onopen:null,close:()=>pc.close()};
  dc.onmessage=e=>t.onmessage&&t.onmessage(JSON.parse(e.data));
  dc.onopen=()=>t.onopen&&t.onopen();
  pc.onconnectionstatechange=()=>{if(['failed','disconnected','closed'].includes(pc.connectionState))t.onclose&&t.onclose();};
  return t;
}
const newPC=()=>new RTCPeerConnection({iceServers:[]});
// Chrome oculta la IP local (la cambia por un nombre .local) hasta que hay permiso de cámara; sin IP real los teléfonos no se encuentran.
async function unmask(){try{const s=await navigator.mediaDevices.getUserMedia({video:true});s.getTracks().forEach(t=>t.stop());}catch{}}
const ipsOf=sdp=>[...new Set([...sdp.matchAll(/a=candidate:\S+ \d+ udp \d+ (\S+) \d+ typ host/g)].map(m=>m[1]))];
export const watch=(pc,cb)=>{const f=()=>cb(`ice: ${pc.iceConnectionState} · conexión: ${pc.connectionState}`);pc.addEventListener('iceconnectionstatechange',f);pc.addEventListener('connectionstatechange',f);f();};

export async function hostStart(){
  await unmask();
  const pc=newPC(),dc=pc.createDataChannel('duelo');
  await pc.setLocalDescription(await pc.createOffer());await gathered(pc);
  const code=await packDesc(pc.localDescription);
  const transport=wrap(dc,pc);
  return{code,transport,pc,ips:ipsOf(pc.localDescription.sdp),accept:async ans=>pc.setRemoteDescription(await unpackDesc(ans))};
}
export async function guestJoin(offerCode){
  await unmask();
  const pc=newPC();
  const opened=new Promise(r=>{pc.ondatachannel=e=>{const t=wrap(e.channel,pc);
    if(e.channel.readyState==='open')r(t);else e.channel.addEventListener('open',()=>r(t));};});
  await pc.setRemoteDescription(await unpackDesc(offerCode));
  await pc.setLocalDescription(await pc.createAnswer());await gathered(pc);
  return{code:await packDesc(pc.localDescription),opened,pc,ips:ipsOf(pc.localDescription.sdp)};
}

export const qrToCanvas=(canvas,text)=>QRCode.toCanvas(canvas,text,{errorCorrectionLevel:'L',margin:4,width:Math.min(Math.max(innerWidth-40,280),640)});

export function scanQR(video){
  let stop=()=>{};
  const result=new Promise(async(res,rej)=>{
    let stream,alive=true;
    stop=()=>{alive=false;stream&&stream.getTracks().forEach(t=>t.stop());};
    try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}}});}
    catch(e){return rej(e);}
    const track=stream.getVideoTracks()[0];
    const focus=m=>track.applyConstraints({advanced:[{focusMode:m}]}).catch(()=>{});
    focus('continuous');
    video.onclick=()=>{focus('single-shot');setTimeout(()=>focus('continuous'),1200);};
    video.srcObject=stream;await video.play();
    const det='BarcodeDetector' in window?new BarcodeDetector({formats:['qr_code']}):null;
    const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
    const tick=async()=>{
      if(!alive)return;
      if(video.videoWidth){
        if(det){try{const r=await det.detect(video);if(r[0]&&r[0].rawValue){stop();return res(r[0].rawValue);}}catch{}}
        const k=Math.min(1,1280/video.videoWidth);
        cv.width=Math.round(video.videoWidth*k);cv.height=Math.round(video.videoHeight*k);cx.drawImage(video,0,0,cv.width,cv.height);
        const q=jsQR(cx.getImageData(0,0,cv.width,cv.height).data,cv.width,cv.height,{inversionAttempts:'attemptBoth'});
        if(q&&q.data){stop();return res(q.data);}
      }
      if(alive)setTimeout(tick,120);
    };tick();
  });
  return{result,stop:()=>stop()};
}
