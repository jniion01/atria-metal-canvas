// Finds the main object of a photo with U²-Net (small). Runs in a worker, entirely in the browser.
import * as ort from 'onnxruntime-web/wasm';
ort.env.wasm.numThreads=1;let session;
onmessage=async({data:{id,url,input}})=>{
 try{session??=ort.InferenceSession.create(url,{executionProviders:['wasm']});const s=await session,out=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',input,[1,3,320,320])}),p=Float32Array.from(out[s.outputNames[0]].data);postMessage({id,p},[p.buffer])}
 catch(e){session=undefined;postMessage({id,error:String(e)})}
};
