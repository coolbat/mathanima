import { TEMPLATES, PALETTES, TEMPLATE_BY_ID, PALETTE_BY_ID, defaultParams, colorBand } from './templates.js';
import { createReferenceRenderer } from './reference-renderer.js';
import { createRenderer3D } from './renderer3d.js';
import { SAFE_AREA, usesSafeArea, artRadius as radius } from './layout.js';
import { STORIES, storyFrame } from './story.js';
import { SANS, SERIF_TITLE, SERIF_MATH, canvasText } from './canvas-text.js';
import { drawStory } from './story-draw.js';
import { createNeonRenderer } from './renderer-neon.js';

const W=720, H=1280;
const MAX_POINTS=15_000;
const frac=n=>n-Math.floor(n);
const U=new Float64Array(MAX_POINTS);
const V=new Float64Array(MAX_POINTS);
const Z=new Float64Array(MAX_POINTS);
for(let i=0;i<MAX_POINTS;i++){
  U[i]=frac((i+.5)*.61803398875);
  V[i]=frac((i+.5)*.41421356237);
  Z[i]=frac((i+.5)*.75487766625);
}

export function createRenderer(canvas){
  const ctx=canvas.getContext('2d');
  const reference=createReferenceRenderer(canvas,ctx);
  const spatial=createRenderer3D(canvas,ctx);
  const point=[0,0,0];
  let identity='', backdrop, previousTime, viewMode, neon, style;
  function reset(){ identity=''; previousTime=undefined; reference.reset(); spatial.reset(); neon?.reset(); }

  function draw(project,time,options={}){
    const nextStyle=project.style==='classic'?'classic':'neon';
    if(style!==nextStyle){ reset(); style=nextStyle; }
    if(nextStyle==='neon'){ neon??=createNeonRenderer(canvas); return neon.draw(project,time,options); }
    return drawClassic(project,time,options);
  }

  function drawClassic(project,time,{exporting=false,elapsed=time}={}){
    const nextMode=project.viewMode==='3d'?'3d':'2d';
    if(viewMode!==nextMode){ reset(); viewMode=nextMode; }
    if(nextMode==='3d') return spatial.draw(project,time,{exporting,elapsed});
    const template=TEMPLATE_BY_ID.get(project.templateId) ?? TEMPLATES[0];
    const palette=PALETTE_BY_ID.get(project.paletteId) ?? PALETTES[0];
    if(template.reference || template.indexed){
      identity=''; previousTime=undefined;
      return reference.draw(template,palette,project,time,{exporting,elapsed});
    }
    reference.reset();
    let params=project.params ?? defaultParams(template);
    const story=project.story?STORIES[template.id]:undefined;
    let frame;
    if(story){
      // Story timing follows the real clock of the video, not the playback speed.
      const duration=project.duration===12?12:8;
      frame=storyFrame(story,(Math.max(0,elapsed)%duration)/duration,params);
      params=frame.params;
    }
    const safe=usesSafeArea(project);
    const tiny=canvas.width<400;
    const key=template.id+'/'+palette.id+'/'+canvas.width+'/'+canvas.height;
    const first=key!==identity || previousTime===undefined || time<previousTime;
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';

    if(first){
      identity=key;
      backdrop=ctx.createRadialGradient(360,598,70,360,598,630);
      backdrop.addColorStop(0,palette.background);
      backdrop.addColorStop(1,'#080710');
    }
    ctx.globalAlpha=!project.trails||first?1:.38;
    ctx.fillStyle=backdrop;
    ctx.fillRect(0,0,W,H);
    ctx.globalAlpha=1;
    previousTime=time;

    if(template.category==='cosmos'){
      const specks=new Path2D();
      for(let i=0;i<78;i++)specks.rect(30+660*U[i+4],174+850*V[i+53],i%11===0?1.8:1,i%11===0?1.8:1);
      ctx.fillStyle='#a4adc5'; ctx.globalAlpha=.22; ctx.fill(specks);
    }
    const colors=palette.colors;
    const paths=colors.map(()=>new Path2D());
    const budget=tiny?Math.min(2400,Math.round(canvas.width*11)):exporting?MAX_POINTS:9400;
    const art=template.point;
    const r=radius(template.id,params)*(story?.zoom?.(frame)??1);
    const cy=story||project.showFormula||project.title?626:640;
    const dotScale=tiny?1.65:1;
    for(let i=0;i<budget;i++){
      art(U[i],V[i],Z[i],time,params,point);
      const x=point[0], y=point[1];
      if(!Number.isFinite(x)||!Number.isFinite(y))continue;
      const band=colorBand(point[2],colors.length);
      const dot=dotScale*(i%31===0?2.7:i%9===0?1.8:.94);
      paths[band].rect(360+x*r-dot*.5,cy+y*r-dot*.5,dot,dot);
    }
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=tiny?.78:exporting?.57:.7;
    for(let i=0;i<paths.length;i++){
      ctx.fillStyle=colors[i];ctx.fill(paths[i]);
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';

    if(story){ drawStory(ctx,story,frame,project,colors,r,cy,time); return; }

    // Safe layout moves text below the platform tabs and above captions/buttons.
    const textLeft=safe?SAFE_AREA.left+6:42, textWidth=safe?SAFE_AREA.right-SAFE_AREA.left-12:W-84;
    if(project.showFormula){
      const formulas=template.formula(params);
      const shift=safe?120:0;
      ctx.textAlign='left';
      ctx.textBaseline='alphabetic';
      ctx.fillStyle='#090811e8';
      ctx.fillRect(0,0,W,safe?104+shift+(formulas.length-1)*27+26:204);
      ctx.fillStyle=colors[0];
      ctx.fillRect(textLeft,54+shift,28,2);
      ctx.font='500 15px '+SANS;
      ctx.letterSpacing='3px';
      ctx.fillText('核心公式  /  CORE EQUATIONS',textLeft+40,61+shift);
      ctx.letterSpacing='0px';
      let remaining=exporting&&project.intro?Math.max(0,Math.floor((elapsed-.13)*60)):Infinity;
      for(const [i,line] of formulas.entries()){
        ctx.fillStyle=colors[(i+1)%colors.length];
        const part=line.slice(0,remaining);
        remaining-=part.length;
        canvasText(ctx,part,textLeft,104+shift+i*27,SERIF_MATH,15,23,textWidth);
      }
    }
    if(project.title){
      const baseline=safe?1062:1178, panelTop=safe?baseline-178:H-240;
      const panel=ctx.createLinearGradient(0,panelTop,0,H);
      panel.addColorStop(0,'#08071000'); panel.addColorStop(safe?.4:1,'#080710f4');
      if(safe)panel.addColorStop(1,'#080710f4');
      ctx.fillStyle=panel;ctx.fillRect(0,panelTop,W,H-panelTop);
      ctx.textAlign='center';
      ctx.textBaseline='alphabetic';
      ctx.fillStyle='#f3eaf4';
      canvasText(ctx,project.title,W/2,baseline,SERIF_TITLE,23,52,safe?560:W-92);
      ctx.fillStyle=colors[2];
      ctx.fillRect(W/2-12,baseline+36,24,1.5);
      ctx.textAlign='left';
    }
  }

  return { draw, reset };
}
