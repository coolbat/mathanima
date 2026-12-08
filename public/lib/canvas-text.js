// Canvas text helpers shared by the classic and neon renderers.
import { SAFE_AREA } from './layout.js';

export const SANS='"SF Pro Text", "PingFang SC", sans-serif';
export const SERIF_TITLE='"Songti SC", "Noto Serif CJK SC", "STSong", Georgia, serif';
export const SERIF_MATH='"Times New Roman", "Songti SC", serif';

export function canvasText(ctx,text,x,y,font,minSize,maxSize,width){
  let size=maxSize;
  ctx.font=size+'px '+font;
  const measured=ctx.measureText(text).width;
  if(measured>width){
    size=Math.max(minSize,Math.floor(size*width/measured));
    ctx.font=size+'px '+font;
  }
  ctx.fillText(text,x,y,width);
}

// Break CJK text between characters and Latin text between words.
const tokens=text=>text.match(/[\u2e80-\u9fff\uff00-\uffef，。：；！？、「」（）]|[^\s\u2e80-\u9fff\uff00-\uffef，。：；！？、「」（）]+|\s+/gu)??[];
function wrapLines(ctx,text,width){
  const lines=[];let line='';
  for(const token of tokens(text)){
    const next=line+token;
    if(line.trim()&&ctx.measureText(next).width>width){lines.push(line.trim());line=token.trimStart();}
    else line=next;
  }
  if(line.trim())lines.push(line.trim());
  return lines;
}
/** Centered, wrapped text that shrinks until it fits in `maxLines`. Returns the next baseline. */
export function paragraph(ctx,text,x,y,{size,min=size*.7,weight='',family=SANS,width=SAFE_AREA.right-SAFE_AREA.left-40,maxLines=2,leading=1.32}){
  const font=s=>{ctx.font=weight+' '+s+'px '+family;};
  // A line that only just overflows reads better slightly smaller than wrapped.
  font(size);
  const single=ctx.measureText(text).width;
  if(single>width&&single*.84<=width){size=Math.floor(size*width/single);font(size);}
  let lines;
  for(;;){
    font(size);
    const total=ctx.measureText(text).width, count=Math.ceil(total/width);
    // Balanced wrapping avoids a lone character on the last line.
    lines=wrapLines(ctx,text,count>1?Math.min(width,total/count*1.08):width);
    if(lines.length<=maxLines||size<=min)break;
    size=Math.max(min,size-2);
  }
  for(const line of lines.slice(0,maxLines)){ctx.fillText(line,x,y,width);y+=size*leading;}
  return y;
}

