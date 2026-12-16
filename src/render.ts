import type{Project}from'./db';
export type RenderOptions={fps:24|30|60;width:number;height:number;onProgress:(p:number)=>void};
export async function renderWebM(project:Project,opts:RenderOptions):Promise<Blob>{
 if(!project.audio)throw new Error('Import an audio file before exporting.');
 if(!('MediaRecorder'in window)||!HTMLCanvasElement.prototype.captureStream)throw new Error('This browser does not support canvas video recording. Try the latest Chrome or Android WebView.');
 const audio=new Audio();const url=URL.createObjectURL(project.audio);audio.src=url;audio.preload='auto';
 await new Promise<void>((res,rej)=>{audio.oncanplaythrough=()=>res();audio.onerror=()=>rej(new Error('The selected audio could not be decoded for export.'));audio.load();});
 const canvas=document.createElement('canvas');canvas.width=opts.width;canvas.height=opts.height;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas rendering is unavailable.');
 const stream=canvas.captureStream(opts.fps);const AudioCtx=window.AudioContext;const ac=new AudioCtx();const source=ac.createMediaElementSource(audio);const dest=ac.createMediaStreamDestination();source.connect(dest);source.connect(ac.destination);dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
 const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!mime)throw new Error('No supported WebM recording format was found.');
 const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:Math.min(12_000_000,opts.width*opts.height*opts.fps*.12)});const chunks:BlobPart[]=[];
 const finished=new Promise<Blob>((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=()=>reject(new Error('Video recording failed.'));recorder.onstop=()=>resolve(new Blob(chunks,{type:mime}));});
 const duration=audio.duration||project.duration||1;let raf=0;let stopped=false;
 const draw=()=>{if(stopped)return;const t=audio.currentTime;ctx.fillStyle=project.background;ctx.fillRect(0,0,canvas.width,canvas.height);const grad=ctx.createRadialGradient(canvas.width*.5,canvas.height*.45,10,canvas.width*.5,canvas.height*.45,canvas.width*.65);grad.addColorStop(0,'#28203f');grad.addColorStop(1,project.background);ctx.fillStyle=grad;ctx.fillRect(0,0,canvas.width,canvas.height);
 const word=project.words.find(w=>t>=w.start&&t<=w.end);const line=word?.text||'';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`600 ${Math.round(canvas.width*.075)}px Arial`;ctx.shadowColor=project.accent;ctx.shadowBlur=22;ctx.fillStyle='#f4f3fa';ctx.fillText(line,canvas.width/2,canvas.height*.52,canvas.width*.82);ctx.shadowBlur=0;ctx.fillStyle=project.accent;ctx.fillRect(canvas.width*.08,canvas.height*.88,canvas.width*.84,Math.max(2,canvas.height*.002));ctx.fillStyle='#a5a2b5';ctx.font=`${Math.round(canvas.width*.016)}px Arial`;ctx.fillText('LYRICA',canvas.width/2,canvas.height*.93);opts.onProgress(Math.min(99,Math.round(t/duration*100)));if(t>=duration||audio.ended){stopped=true;recorder.stop();}else raf=requestAnimationFrame(draw);};
 try{await ac.resume();recorder.start(500);await audio.play();draw();const blob=await finished;opts.onProgress(100);return blob;}finally{stopped=true;cancelAnimationFrame(raf);audio.pause();URL.revokeObjectURL(url);stream.getTracks().forEach(t=>t.stop());await ac.close();}
}
