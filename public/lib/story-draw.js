// The formula-story overlay: guide lines, the live rule and captions.
import { SAFE_AREA } from './layout.js';
import { storyText } from './story.js';
import { SANS, SERIF_TITLE, SERIF_MATH, canvasText, paragraph } from './canvas-text.js';

const W=720, H=1280;

/** `cx`, `cy` and `r` map normalized artwork coordinates to the 720 × 1280 frame. */
export function drawStory(ctx,story,frame,project,colors,r,cy,time,cx=360,fonts={}){
  const lang=project.captionLang==='en'?'en':'zh';
  // The neon style passes its own faces; the classic style keeps the original ones.
  const sans=fonts.sans??SANS, math=fonts.math??SERIF_MATH, titleFace=fonts.title??SERIF_TITLE;
  const copy=story.copy[lang], left=SAFE_AREA.left+6, top=SAFE_AREA.top;
  ctx.globalCompositeOperation='source-over';

  // Guide lines show the single step the rule repeats.
  const guides=story.guides?.({t:time,params:frame.params,count:frame.count,progress:frame.progress})??[];
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const guide of guides){
    if(!(guide.alpha>0))continue;
    ctx.globalAlpha=guide.alpha;ctx.strokeStyle='#ffffff';ctx.lineWidth=guide.width??2;
    ctx.beginPath();
    for(let i=0;i<guide.points.length;i+=2){
      const x=cx+guide.points[i]*r,y=cy+guide.points[i+1]*r;
      if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
    }
    ctx.stroke();
    if(guide.label){
      ctx.font='600 24px '+sans;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffffff';
      ctx.fillText(guide.label,cx+guide.at[0]*r,cy+guide.at[1]*r);
    }
  }
  ctx.globalAlpha=1;ctx.textBaseline='alphabetic';

  // Top: the rule, with live numbers.
  const scrim=ctx.createLinearGradient(0,0,0,top+190);
  // Opaque behind the live numbers so trails never leave ghosts of old values.
  scrim.addColorStop(0,'#000000');scrim.addColorStop(.74,'#000000');scrim.addColorStop(1,'#00000000');
  ctx.fillStyle=scrim;ctx.fillRect(0,0,W,top+190);
  ctx.textAlign='left';
  ctx.fillStyle=colors[0];ctx.fillRect(left,top+18,28,2);
  ctx.font='600 21px '+sans;ctx.letterSpacing='2px';
  ctx.fillText(copy.title,left+40,top+25,SAFE_AREA.right-left-40);
  ctx.letterSpacing='0px';
  const [law,detail]=story.law(frame.params,lang,frame);
  ctx.fillStyle='#f6f1ff';canvasText(ctx,law,left,top+84,math,28,46,SAFE_AREA.right-left);
  ctx.fillStyle='#b9c2d6';canvasText(ctx,detail,left,top+124,math,16,24,SAFE_AREA.right-left);

  // Bottom: what to notice, then where it comes from and a question.
  const bottom=ctx.createLinearGradient(0,880,0,H);
  bottom.addColorStop(0,'#00000000');bottom.addColorStop(.3,'#000000');bottom.addColorStop(1,'#000000');
  ctx.fillStyle=bottom;ctx.fillRect(0,880,W,H-880);
  ctx.textAlign='center';
  const {hook,sweep,end}=frame.captions;
  for(const [alpha,text] of [[hook,copy.hook],[sweep,copy.sweep]]){
    if(alpha<=0)continue;
    ctx.globalAlpha=alpha;ctx.fillStyle='#ffffff';
    paragraph(ctx,storyText(text,frame.base),W/2,1004,{size:34,weight:'600',family:sans});
  }
  if(end>0){
    ctx.globalAlpha=end;ctx.fillStyle='#c8cfdd';
    const y=paragraph(ctx,storyText(copy.origin,frame.base),W/2,968,{size:22,maxLines:2,family:sans});
    ctx.fillStyle=colors[2];
    paragraph(ctx,storyText(copy.question,frame.base),W/2,y+30,{size:38,weight:'700',family:titleFace});
  }
  ctx.globalAlpha=1;ctx.textAlign='left';
}

