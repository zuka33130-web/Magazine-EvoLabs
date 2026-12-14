/* Real Chromium checks for epistemic hardware surfaces, protocols, local discovery and simulators. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import JSZip from 'jszip';

const root = resolve(new URL('..', import.meta.url).pathname);
const dir = mkdtempSync(join(tmpdir(), 'evo-hardware-browser-'));
const executablePath = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : existsSync('/tmp/chromium') ? '/tmp/chromium' : chromium.executablePath());
const distIndex = readFileSync(join(root, 'dist/index.html'), 'utf8');
const cssHref = distIndex.match(/href="([^"]+index-[^"]+\.css)"/)?.[1];
assert.ok(cssHref && existsSync(join(root, 'dist', cssHref)), 'Build dist with npm run build first');
const entry = join(dir, 'entry.tsx');
writeFileSync(entry, `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { EvoUltimateSandbox } from ${JSON.stringify(join(root, 'src/components/world/labs/ultimateSandbox/EvoUltimateSandbox.tsx'))};
import { EvoSingleTruthSurface } from ${JSON.stringify(join(root, 'src/components/world/labs/ultimateSandbox/EvoSingleTruthSurface.tsx'))};
import { Sector02HardwareHotSwap } from ${JSON.stringify(join(root, 'src/components/world/labs/sector02/Sector02HardwareHotSwap.tsx'))};
import { EvoThermalHistoryModal } from ${JSON.stringify(join(root, 'src/components/world/labs/ultimateSandbox/EvoThermalHistoryModal.tsx'))};
import { WindowsBootExperienceLab } from ${JSON.stringify(join(root, 'src/components/world/labs/windowsMatrix/boot/WindowsBootExperienceLab.tsx'))};
import { EvoLiveMachineBusDiagram } from ${JSON.stringify(join(root, 'src/components/evoLabCore/components/EvoLiveMachineBusDiagram.tsx'))};
import { EvoLabCoreOptimizationView } from ${JSON.stringify(join(root, 'src/components/evoLabCore/views/EvoLabCoreOptimizationView.tsx'))};
import { EvoLabCoreBuildView } from ${JSON.stringify(join(root, 'src/components/evoLabCore/views/EvoLabCoreBuildView.tsx'))};
import { EvoHardwareDiscoveryModal } from ${JSON.stringify(join(root, 'src/components/evoLabCore/components/EvoHardwareDiscoveryModal.tsx'))};
import { EvoLiveBenchSuite } from ${JSON.stringify(join(root, 'src/components/world/EvoLiveBenchSuite.tsx'))};
import { EvoMachineFirstWorkflow } from ${JSON.stringify(join(root, 'src/components/evoLabCore/components/EvoMachineFirstWorkflow.tsx'))};
import { EvoTechnicianReportModal } from ${JSON.stringify(join(root, 'src/components/evoLabCore/components/EvoTechnicianReportModal.tsx'))};
import { MachineAdapter } from ${JSON.stringify(join(root, 'src/components/evoLabCore/services/machineAdapter.ts'))};
import { runDeterministicDigitalTwinSession } from ${JSON.stringify(join(root, 'src/evoLab/simulationEngine.ts'))};
function CopilotDiagram() { const m=MachineAdapter.createBlankMachine('COPILOT TEST'); m.psu={...m.psu,wattageW:750,provenance:'USER_ENTERED'}; const frames=runDeterministicDigitalTwinSession({machine:m,stack:{primary:null,secondaries:[],backgrounds:[],isSyntheticCombined:false},durationSeconds:3,seed:'COPILOT-TEST',sessionId:'COPILOT-TEST',startAtUtc:'2026-12-12T12:00:00.000Z'}).frames.map(f=>({...f,cpu:{...f.cpu,temperatureC:96}})); return <EvoLiveMachineBusDiagram machine={m} frame={frames.at(-1)} framesHistory={frames} selectedComponent="PSU"/>; }
function Thermal() { const [open,setOpen]=useState(true); const [optimized,setOptimized]=useState(false); return <div><button onClick={()=>setOpen(true)}>ABRIR MODAL</button><EvoThermalHistoryModal isOpen={open} isOptimized={optimized} onToggleOptimization={()=>setOptimized(v=>!v)} onClose={()=>setOpen(false)} /></div>; }
function protocolMachine() { const m=MachineAdapter.createBlankMachine('PROTOCOL HOST'); m.id='MCH-WIN-0123456789abcdef'; m.overallProvenance='SYSTEM_REPORTED'; m.ram={...m.ram,provenance:'SYSTEM_REPORTED',sizeGb:32,configuredSpeedMts:4800,spdSpeedMts:6000,type:'DDR5',channels:null}; m.storage={...m.storage,model:'NVMe protocol',type:'NVMe M.2',capacityGb:1000,provenance:'SYSTEM_REPORTED'}; return m; }
function Optimization(){ return <EvoLabCoreOptimizationView machine={protocolMachine()} onNavigateHome={()=>{}}/>; }
function Build(){ return <EvoLabCoreBuildView machine={MachineAdapter.createBlankMachine('BUILD BROWSER')} onNavigateHome={()=>{}} onSaveMachine={()=>{}}/>; }
function Discovery(){ return <EvoHardwareDiscoveryModal isOpen={true} onClose={()=>{}}/>; }
function Workflow(){ const m=protocolMachine(); m.isDetected=true; m.psu={...m.psu,wattageW:750,provenance:'USER_ENTERED'}; return <EvoMachineFirstWorkflow machine={m} onImportThisPc={()=>{}} onBuildOrLoadPc={()=>{}} onCompleteUnknownRequested={()=>{}} onSelectAction={()=>{}}/>; }
function TechReport(){ const evoCase={id:'CASE-BROWSER-001',createdAt:'2026-12-12T12:00:00.000Z',updatedAt:'2026-12-12T12:00:00.000Z',caseType:'REPAIR',title:'Título administrativo, no síntoma',machine:MachineAdapter.createBlankMachine('REPORT MACHINE'),isClosed:false}; return <EvoTechnicianReportModal isOpen={true} onClose={()=>{}} evoCase={evoCase}/>; }
const lab=new URLSearchParams(location.search).get('lab') || 'truth';
createRoot(document.getElementById('root')!).render(lab==='truth'?<EvoSingleTruthSurface/>:lab==='hotswap'?<Sector02HardwareHotSwap/>:lab==='thermal'?<Thermal/>:lab==='sandbox'?<EvoUltimateSandbox initialStep="gaming"/>:lab==='copilot'?<CopilotDiagram/>:lab==='optimization'?<Optimization/>:lab==='build'?<Build/>:lab==='discovery'?<Discovery/>:lab==='livebench'?<EvoLiveBenchSuite passport={null}/>:lab==='workflow'?<Workflow/>:lab==='techreport'?<TechReport/>:<WindowsBootExperienceLab/>);
`);
const bundle = await build({
  metafile:true,
  entryPoints:[entry], bundle:true, nodePaths:[join(root,'node_modules')], outfile:join(dir,'app.js'), format:'esm', platform:'browser', jsx:'automatic', minify:false, sourcemap:false,
  loader:{'.png':'file','.jpg':'file','.jpeg':'file','.svg':'dataurl','.webp':'file'}, logLevel:'error',
  plugins:[{ name:'test-only-no-firebase-side-effects', setup(b) {
    b.onResolve({ filter:/services\/firebase$/ },()=>({path:'firebase-offline-fixture',namespace:'evo-test-offline'}));
    b.onLoad({ filter:/.*/, namespace:'evo-test-offline' },()=>({contents:`
      export const OperationType={CREATE:'create',UPDATE:'update',DELETE:'delete',LIST:'list',GET:'get',WRITE:'write'};
      export const firebaseApp=null; export const auth={currentUser:null}; export const db=null;
      export const buildFirestoreErrorInfo=(error,operationType,path)=>({error:String(error),operationType,path,authInfo:{userId:undefined}});
      export const handleFirestoreError=(error)=>{ throw error instanceof Error?error:new Error(String(error)); };
    `,loader:'js'}));
  } }],
});
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${cssHref}"><style>body{margin:0;background:#080b10;color:white}#root{padding:16px}</style></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`;
const files = new Map([['/app.js', join(dir,'app.js')], [cssHref, join(root,'dist',cssHref)], ...readdirSync(join(root,'dist','assets')).filter(f=>/\.(woff2?|ttf)$/i.test(f)).map(f=>[`/assets/${f}`,join(root,'dist','assets',f)])]);
for (const outputPath of Object.keys(bundle.metafile?.outputs || {})) {
  if (/\.(png|jpe?g|webp|svg)$/i.test(outputPath)) {
    const absolute = resolve(root, outputPath);
    files.set(`/${outputPath.replaceAll('\\','/').replace(/^\.\//,'')}`, absolute);
    files.set(`/${relative(dir, absolute).replaceAll('\\','/')}`, absolute);
  }
}
function publicFile(relativePath) {
  const candidate = resolve(root, 'public', `.${relativePath}`);
  const publicRoot = resolve(root, 'public');
  return candidate.startsWith(`${publicRoot}/`) && existsSync(candidate) && statSync(candidate).isFile() ? candidate : null;
}
const server = createServer((req,res)=>{ if(req.url?.startsWith('/lab')){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);return;} const p=decodeURIComponent(new URL(req.url||'/', 'http://x').pathname); const f=files.get(p) || publicFile(p); if(!f){res.writeHead(404);res.end();return;} res.writeHead(200,{'content-type':p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':p.endsWith('.svg')?'image/svg+xml':p.endsWith('.woff2')?'font/woff2':p.endsWith('.woff')?'font/woff':'application/octet-stream'});res.end(readFileSync(f)); });
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port;
const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const errors=[];
const sha=s=>createHash('sha256').update(Buffer.from(s,'utf8')).digest('hex');
async function open(lab, viewport={width:1440,height:1000}) { const context=await browser.newContext({viewport,acceptDownloads:true}); await context.route('https://**/*',route=>route.abort()); const page=await context.newPage(); page.on('pageerror',e=>errors.push(`${lab}: ${e.message}`)); page.on('console',m=>{if(m.type()==='error')errors.push(`${lab}: ${m.text()} @ ${m.location().url}`)}); await page.addInitScript(()=>{localStorage.clear();sessionStorage.clear();}); await page.goto(`http://127.0.0.1:${port}/lab?lab=${lab}`); await page.waitForSelector('#root *'); await page.waitForSelector('#root button'); return {context,page}; }
async function noOverflow(page,label){const d=await page.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,offenders:[...document.querySelectorAll('body *')].map(el=>{const r=el.getBoundingClientRect();return {tag:el.tagName,cls:String(el.className).slice(0,180),text:(el.textContent||'').trim().slice(0,90),left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width)}}).filter(x=>x.right>document.documentElement.clientWidth+2&&x.width>0).slice(0,12)}));assert.ok(d.sw<=d.cw+1,`${label}: overflow ${JSON.stringify(d)}`);}
async function download(page,button){const [d]=await Promise.all([page.waitForEvent('download'),button.click()]);return {name:d.suggestedFilename(),body:readFileSync(await d.path())};}

try {
  const {context,page}=await open('truth');
  await page.waitForTimeout(300);
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('evo_telemetry_snapshot',{detail:{cpuModel:'TEST CPU 8-Core',cpuCores:8,cpuThreads:16,ramSizeGb:32,ramSpeedMhz:3200,ramChannels:2,gpuModel:'TEST GPU',gpuVramGb:8}})));
  await page.getByText(/TEST CPU 8-Core/i).first().waitFor({timeout:5000}).catch(async e=>{console.log((await page.locator('body').innerText()).slice(0,5000));throw e;});
  assert.ok((await page.locator('body').innerText()).includes('USER_ENTERED'));
  const json=await download(page,page.getByRole('button',{name:/DESCARGAR JSON/i}));
  const parsed=JSON.parse(json.body.toString('utf8'));
  assert.equal(parsed.schemaVersion,'EVO_SINGLE_TRUTH_RECORD_V1');
  assert.equal(parsed.activeRecord.cpu.model,'TEST CPU 8-Core');
  assert.equal(parsed.activeRecord.cpu.provenance,'USER_ENTERED');
  assert.equal(parsed.activeRecord.kernel.dpcLatencyMs.value,null);
  assert.equal(parsed.safety.operatingSystemModified,false);
  assert.equal(parsed.activeRecord.memory.effectiveBandwidthGbps.theoreticalGBps,51.2);
  assert.equal(parsed.activeRecord.memory.effectiveBandwidthGbps.value,null);
  const txt=await download(page,page.getByRole('button',{name:/INFORME DESCRIPTIVO/i}));
  assert.match(txt.body.toString('utf8'),/UNKNOWN/); assert.doesNotMatch(txt.body.toString('utf8'),/powershell|reg add|bcdedit/i);
  const zip=await download(page,page.getByRole('button',{name:/CHECKLIST \+ USER_RECORD/i}));
  const archive=await JSZip.loadAsync(zip.body);
  const names=Object.keys(archive.files).filter(n=>!archive.files[n].dir);
  assert.ok(names.some(n=>n.endsWith('SHA256SUMS.txt'))); assert.ok(names.some(n=>n.endsWith('LEEME.txt')));
  const manifest=await archive.file(names.find(n=>n.endsWith('SHA256SUMS.txt'))).async('string');
  for(const line of manifest.trim().split(/\r?\n/).filter(l=>!l.startsWith('#'))){const [digest,name]=line.trim().split(/\s+/);assert.equal(sha(await archive.file(name).async('string')),digest);}
  await noOverflow(page,'truth desktop');
  await page.setViewportSize({width:390,height:844}); await noOverflow(page,'truth mobile');
  console.log('PASS 1/12 Single Truth: USER_ENTERED, UNKNOWN, JSON/TXT/ZIP y SHA-256 reales'); await context.close();

  const hs=await open('hotswap'); const hp=hs.page;
  const speed=hp.getByRole('slider',{name:/Frecuencia RAM del escenario/i}); const cl=hp.getByRole('slider',{name:/CAS latency tCL/i});
  await speed.fill('3200'); await cl.fill('16');
  assert.ok((await hp.locator('body').innerText()).includes('10,00 ns'));
  await speed.fill('6000'); await cl.fill('31');
  assert.ok((await hp.locator('body').innerText()).includes('10,33 ns'));
  const report=await download(hp,hp.getByRole('button',{name:/DESCARGAR REPORTE/i}));
  const reportText=report.body.toString('utf8');
  assert.match(reportText,/SIMULATED/); assert.match(reportText,/SHA-256 DEL CUERPO UTF-8/i);
  const marker='================================================================================\n        DIGEST SHA-256';
  assert.ok(reportText.includes(marker));
  const body=reportText.split(marker)[0];
  const expected=reportText.match(/^DIGEST SHA-256\s*:\s*([0-9a-f]{64})$/m)?.[1]; assert.ok(expected);
  assert.equal(sha(body),expected);
  await noOverflow(hp,'hotswap desktop'); await hp.setViewportSize({width:390,height:844}); await noOverflow(hp,'hotswap mobile');
  console.log('PASS 2/12 HotSwap: 3200/6000 MT/s exactos, CL impar y reporte firmado'); await hs.context.close();

  const th=await open('thermal'); const tp=th.page;
  await tp.getByText(/SIMULATED/).first().waitFor();
  await tp.getByRole('button',{name:/Ver escenario alternativo/i}).click();
  await tp.getByRole('button',{name:/Volver al escenario base/i}).waitFor();
  assert.match(await tp.locator('body').innerText(),/120 s/); assert.doesNotMatch(await tp.locator('body').innerText(),/sensores HWiNFO/i);
  await tp.getByRole('button',{name:/Cerrar escenario/i}).first().click();
  await tp.getByRole('button',{name:'ABRIR MODAL'}).click(); await noOverflow(tp,'thermal desktop');
  await tp.setViewportSize({width:390,height:844}); await noOverflow(tp,'thermal mobile');
  console.log('PASS 3/12 Modal térmico: serie SIMULATED, apertura/cierre y responsive'); await th.context.close();

  const bt=await open('boot'); const bp=bt.page;
  const next=bp.getByRole('button',{name:/SIGUIENTE/i});
  for(let i=0;i<31;i++){ if(await next.isDisabled()) break; await next.click(); }
  assert.match(await bp.locator('body').innerText(),/PASO 31 DE 31/);
  assert.equal(await next.isDisabled(),true);
  await bp.locator('select').first().selectOption({index:1});
  await bp.getByText(/FALLA INYECTADA/i).first().waitFor();
  await bp.getByRole('button',{name:'CERRAR',exact:true}).click();
  await bp.getByRole('button',{name:/REVERTIR/i}).click();
  assert.match(await bp.locator('body').innerText(),/PASO 1 DE 31/);
  await bp.getByRole('button',{name:/REPRODUCIR/i}).click(); await bp.getByRole('button',{name:/PAUSAR/i}).click();
  await noOverflow(bp,'boot desktop'); await bp.setViewportSize({width:390,height:844}); await noOverflow(bp,'boot mobile');
  console.log('PASS 4/12 Boot: 31 etapas, inyección/cierre de falla, revertir y play/pausa'); await bt.context.close();
  const sb=await open('sandbox'); const sp=sb.page;
  await sp.getByText(/SUMA CATÁLOGO/).waitFor();
  const cooling=sp.getByRole('slider',{name:/Penalización didáctica de refrigeración/i});
  await cooling.fill('100');
  assert.ok((await sp.locator('body').innerText()).includes('100 / 100 · SIMULATED'));
  assert.match(await sp.locator('body').innerText(),/Estado físico de pasta[\s\S]*?UNKNOWN/i);
  await sp.getByRole('button',{name:/Restablecer escenario base/i}).click();
  await sp.getByText(/No se limpió, repastó ni midió/).waitFor();
  await sp.getByRole('button',{name:/Titán 4K/i}).click();
  await sp.getByRole('button',{name:/1\. EL ENSAMBLADOR/i}).click();
  await sp.getByRole('button',{name:/400 Watts/i}).click();
  await sp.getByText(/SIMULATED: SUMA NOMINAL SUPERA EL PRESET PSU/i).waitFor();
  await sp.getByRole('button',{name:/3\. SIMULADOR DE JUEGOS/i}).click();
  await sp.getByText(/OSD SIMULATED · NO SON SENSORES/).waitFor();
  assert.doesNotMatch(await sp.locator('body').innerText(),/OPP CRASH|APAGÓN POR FUENTE/);
  await noOverflow(sp,'sandbox desktop'); await sp.setViewportSize({width:390,height:844}); await noOverflow(sp,'sandbox mobile');
  console.log('PASS 5/12 UltimateSandbox: presupuesto sin blackout OPP, refrigeración paramétrica y OSD SIMULATED'); await sb.context.close();
  const cd=await open('copilot'); const cp=cd.page;
  await cp.getByText(/MARGEN DC: UNKNOWN/).waitFor();
  await cp.getByText(/UNKNOWN · sin muestras numéricas válidas/).waitFor();
  const copilotText=await cp.locator('body').innerText();
  assert.doesNotMatch(copilotText,/CARGA: IDLE|VRM MOSFETS|DMI 4\.0 x8|I\/O balanceado|null%/);
  assert.equal(await cp.locator('g').filter({hasText:'VRM MOSFETS'}).count(),0);
  await noOverflow(cp,'copilot desktop'); await cp.setViewportSize({width:390,height:844}); await noOverflow(cp,'copilot mobile');
  console.log('PASS 6/12 Copilot Diagram: PSU/margen/serie UNKNOWN, sin VRM CPU+3 ni ceros sustitutos'); await cd.context.close();
  const opt=await open('optimization'); const op=opt.page;
  await op.getByRole('button',{name:/PREPARAR PROTOCOLO \(SÓLO UI\)/i}).first().click();
  await op.getByText(/PROTOCOLO PREPARADO · SÓLO UI/i).first().waitFor();
  const optText=await op.locator('body').innerText();
  assert.match(optText,/INCONCLUSIVE|INCONCLUSO/i); assert.match(optText,/Sin resultado A\/B/i);
  assert.doesNotMatch(optText,/MEJORA COMPROBADA|\+35%|1250 MB\/s|380 MB\/s/);
  await op.getByRole('button',{name:/LIMPIAR CHECKLIST UI/i}).first().click();
  await op.getByRole('button',{name:/PREPARAR PROTOCOLO \(SÓLO UI\)/i}).first().waitFor();
  await noOverflow(op,'optimization desktop'); await op.setViewportSize({width:390,height:844}); await noOverflow(op,'optimization mobile');
  console.log('PASS 7/12 Optimization: protocolo UI, AFTER ausente, veredicto INCONCLUSIVE y reset'); await opt.context.close();

  const buildLab=await open('build'); const bld=buildLab.page;
  await bld.getByRole('button',{name:'PRESET AM5',exact:true}).click();
  await bld.getByText(/PERMITIDO · NO CERTIFICA ENCENDIDO FÍSICO/i).waitFor();
  const buildText=await bld.locator('body').innerText();
  assert.match(buildText,/NO HEADROOM/i); assert.match(buildText,/Precio UNKNOWN/i); assert.doesNotMatch(buildText,/\$undefined|HABILITADO PARA ENCENDIDO|margen seguro/i);
  await bld.getByRole('button',{name:/¿PARA QUÉ LA QUERÉS\?/i}).click();
  const cs2Card=bld.getByRole('button',{name:/Counter-Strike 2 \(CS2\).*Meta de Salida/i}); if((await cs2Card.getAttribute('aria-pressed'))!=='true') await cs2Card.click();
  await bld.getByText(/REFERENCIAS DECLARADAS · RENDIMIENTO REAL NO MEDIDO/i).waitFor();
  const workloadText=await bld.locator('body').innerText();
  assert.match(workloadText,/Rendimiento UNKNOWN/i); assert.match(workloadText,/cobertura \d+%/i);
  assert.doesNotMatch(workloadText,/ULTRA SMOOTH|OPTIMAL \(/i);
  await noOverflow(bld,'build desktop'); await bld.setViewportSize({width:390,height:844}); await noOverflow(bld,'build mobile');
  console.log('PASS 8/12 Build + Workload: encendido físico no certificado, PSU/BIOS tri-estado y FPS UNKNOWN'); await buildLab.context.close();

  const disc=await open('discovery'); const dp=disc.page;
  const networkAfterSearch=[]; dp.on('request',r=>networkAfterSearch.push(r.url()));
  await dp.getByPlaceholder(/ESCRIBÍ MARCA, MODELO O PART NUMBER/i).fill('CT1000T700SSD3');
  await dp.getByRole('button',{name:/BUSCAR EN CATÁLOGO LOCAL/i}).click();
  await dp.getByText(/SNAPSHOT LOCAL \/\/ REVALIDACIÓN EN VIVO NO EJECUTADA/i).waitFor();
  assert.deepEqual(networkAfterSearch,[],'lookup no hace red');
  const discoveryText=await dp.locator('body').innerText();
  assert.match(discoveryText,/NO ES CERTEZA ACTUAL/i); assert.doesNotMatch(discoveryText,/BUSCAR MODELO EN INTERNET|CONFIANZA 100%|2026-09-24/);
  await dp.getByPlaceholder(/ESCRIBÍ MARCA, MODELO O PART NUMBER/i).fill('Placa manual sin coincidencia B650M');
  await dp.getByRole('button',{name:/BUSCAR EN CATÁLOGO LOCAL/i}).click();
  await dp.getByRole('heading',{name:/SIN COINCIDENCIA COMPLETA/i}).waitFor();
  await dp.getByLabel('Categoría de búsqueda').selectOption('motherboard');
  await dp.getByRole('button',{name:/CREAR FICHA MANUAL USER_ENTERED/i}).click();
  await dp.getByText(/BORRADOR MANUAL USER_ENTERED/i).waitFor();
  assert.match(await dp.locator('body').innerText(),/Sin URL primaria estructurada/i);
  await dp.getByRole('button',{name:/GUARDAR FICHA USER_ENTERED/i}).click();
  await dp.getByText(/REGISTRO USER_ENTERED GUARDADO/i).waitFor();
  await noOverflow(dp,'discovery desktop'); await dp.setViewportSize({width:390,height:844}); await noOverflow(dp,'discovery mobile');
  console.log('PASS 9/12 Discovery: cero requests, snapshot fechado y ficha manual UNKNOWN/USER_ENTERED'); await disc.context.close();

  const bench=await open('livebench'); const lp=bench.page;
  await lp.getByRole('slider',{name:/Tasa RAM del escenario/i}).fill('3200');
  await lp.getByRole('slider',{name:/CAS latency tCL/i}).fill('16');
  assert.match(await lp.locator('body').innerText(),/10\.00 ns/);
  assert.match(await lp.locator('body').innerText(),/51\.2 GB\/s/);
  await lp.getByLabel('CANALES EXPLÍCITOS:').selectOption('');
  await lp.getByText('PHY TEÓRICO (64 bits/canal):').waitFor();
  assert.match(await lp.locator('body').innerText(),/PHY TEÓRICO \(64 bits\/canal\):\s*UNKNOWN/i);
  const benchText=await lp.locator('body').innerText();
  assert.match(benchText,/RPM REALES:\s*UNKNOWN/i); assert.match(benchText,/LIMITANTE A 1440P:\s*UNKNOWN/i);
  assert.doesNotMatch(benchText,/EQUILIBRIO PERFECTO|dBA \(CONFORT\)|ANCHO DE BANDA DUAL-CHANNEL/);
  await noOverflow(lp,'livebench desktop'); await lp.setViewportSize({width:390,height:844}); await noOverflow(lp,'livebench mobile');
  console.log('PASS 10/12 LiveBench: tCL/PHY explícitos, canales UNKNOWN y sin RPM/dBA/bottleneck inventados'); await bench.context.close();

  const wf=await open('workflow'); const wp=wf.page;
  const wfInitial=await wp.locator('body').innerText();
  assert.match(wfInitial,/CAPTURA DE INVENTARIO · NO ENCIENDE HARDWARE/);
  assert.match(wfInitial,/Certificación UNKNOWN/);
  assert.doesNotMatch(wfInitial,/80\+ Certified|DICTAMEN GENERAL DE SILICIO|MIDIENDO EN BANCO/);
  const started=Date.now();
  await wp.getByRole('button',{name:/CAPTURAR BASELINE DE INVENTARIO/i}).click();
  await wp.getByText(/ALCANCE DEL INVENTARIO BASE/i).waitFor({timeout:1500});
  assert.ok(Date.now()-started<1500,'captura de inventario no simula timer de banco');
  const wfText=await wp.locator('body').innerText();
  assert.match(wfText,/carga\/margen UNKNOWN/i);
  assert.doesNotMatch(wfText,/>\s*READY\s*</);
  assert.doesNotMatch(wfText,/DICTAMEN GENERAL DE SILICIO|EMITIR DICTAMEN/);
  await noOverflow(wp,'workflow desktop'); await wp.setViewportSize({width:390,height:844}); await noOverflow(wp,'workflow mobile');
  console.log('PASS 11/12 Machine Workflow: inventario síncrono, PSU sin certificación inventada y sin dictamen físico'); await wf.context.close();

  const tr=await open('techreport'); const trPage=tr.page;
  const trText=await trPage.locator('body').innerText();
  assert.equal(await trPage.getByLabel(/REFERENCIA LOCAL/i).inputValue(),'BORRADOR-CASE-BROWSER-001');
  assert.match(trText,/Observación declarada:\s*UNKNOWN/);
  assert.match(await trPage.getByRole('textbox',{name:/Intervención efectivamente realizada/i}).getAttribute('placeholder'),/Sin intervención precargada/);
  assert.match(trText,/Diagnóstico causal concluyente: NO ACREDITADO/);
  assert.doesNotMatch(trText,/ORD-\d|PRUEBAS ESTRES:|VALIDADO \[OK\]/i);
  await trPage.getByLabel(/CLIENTE \/ TITULAR/i).fill('CLIENTE TEST');
  await trPage.getByLabel(/REFERENCIA LOCAL/i).fill('ORDEN-REAL-TEST');
  await trPage.getByRole('textbox',{name:/Intervención efectivamente realizada/i}).fill('Sin intervención física.');
  assert.equal(await trPage.getByLabel(/CLIENTE \/ TITULAR/i).inputValue(),'CLIENTE TEST');
  assert.equal(await trPage.getByLabel(/REFERENCIA LOCAL/i).inputValue(),'ORDEN-REAL-TEST');
  assert.equal(await trPage.getByRole('textbox',{name:/Intervención efectivamente realizada/i}).inputValue(),'Sin intervención física.');
  assert.equal(await trPage.getByRole('button',{name:/IMPRIMIR BORRADOR \/ PDF/i}).isVisible(),true);
  await noOverflow(trPage,'techreport desktop'); await trPage.setViewportSize({width:390,height:844}); await noOverflow(trPage,'techreport mobile');
  console.log('PASS 12/12 Technician Report: borrador editable, síntoma UNKNOWN y sin intervención/validación precargada'); await tr.context.close();

  assert.deepEqual(errors,[],'Console/page errors');
  console.log('HARDWARE_BROWSER_PASS');
} finally { await browser.close(); await new Promise(r=>server.close(r)); rmSync(dir,{recursive:true,force:true}); }
