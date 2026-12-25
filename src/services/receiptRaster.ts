import { LocalizedError } from "../i18n/messages";
import type { PSM } from "tesseract.js";

export type Raster = {
  width: number;
  height: number;
  draw: (context: CanvasRenderingContext2D, top: number, height: number) => void;
};
export type Recognize = (source: HTMLCanvasElement, mode?: PSM, digits?: boolean) => Promise<string>;

export function fromImage(source: ImageBitmap | HTMLImageElement | HTMLCanvasElement): Raster {
  const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  return {
    width, height,
    draw: (ctx, top, rows) => ctx.drawImage(source, 0, top, width, rows, 0, 0, width, rows),
  };
}

export function fromPdfPixels(image: {width: number; height: number; data?: Uint8Array | Uint8ClampedArray; bitmap?: ImageBitmap}): Raster | undefined {
  if (image.bitmap) return fromImage(image.bitmap);
  const {width, height, data} = image;
  if (!data) return;
  const channels = data.length / (width * height);
  if (channels !== 3 && channels !== 4) return;
  return {
    width, height,
    draw: (ctx, top, rows) => {
      const result = new ImageData(width, rows);
      let offset = top * width * channels;
      for (let i = 0; i < result.data.length; i += 4, offset += channels) {
        result.data[i] = data[offset]; result.data[i+1] = data[offset+1];
        result.data[i+2] = data[offset+2]; result.data[i+3] = channels === 4 ? data[offset+3] : 255;
      }
      ctx.putImageData(result,0,0);
    },
  };
}

export function sliceRaster(raster: Raster, start: number, end: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = raster.width;
  canvas.height = Math.max(1, Math.min(raster.height, end) - start);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new LocalizedError({key:"Não foi possível preparar a imagem."});
  ctx.fillStyle = "#fff"; ctx.fillRect(0,0,canvas.width,canvas.height);
  raster.draw(ctx, start, canvas.height);
  return canvas;
}

function isRule(r: number,g: number,b: number) {
  return Math.max(r,g,b)-Math.min(r,g,b)<12 && Math.min(r,g,b)>155 && Math.max(r,g,b)<238;
}

export function longestTableRun(lines: number[], width: number): number[] {
  let best: number[] = [], current: number[] = [];
  for (const y of lines) {
    const gap = y - (current.at(-1) ?? -Infinity);
    if (gap < width*0.10 || gap > width*0.39) {
      if (current.length > best.length) best=current;
      current=[y];
    } else current.push(y);
  }
  if (current.length > best.length) best=current;
  return best.length >= 5 ? best : [];
}

export function scanTableRules(raster: Raster): number[] {
  const lines: number[] = [];
  let last = -10;
  for (let start=0;start<raster.height;start+=1200) {
    const canvas=sliceRaster(raster,start,start+1200);
    const {data}=canvas.getContext("2d")!.getImageData(0,0,canvas.width,canvas.height);
    for(let y=0;y<canvas.height;y++) {
      let count=0, samples=0;
      for(let x=0;x<canvas.width;x+=4) {
        const p=(y*canvas.width+x)*4;
        if(isRule(data[p],data[p+1],data[p+2])) count++;
        samples++;
      }
      if(count/samples>.75) {
        if(start+y-last>4) lines.push(start+y);
        last=start+y;
      }
    }
    canvas.width=canvas.height=1;
  }
  return longestTableRun(lines,raster.width);
}

function cell(canvas: HTMLCanvasElement, x0:number, x1:number, threshold:number): HTMLCanvasElement | undefined {
  const c=canvas.getContext("2d")!, width=x1-x0;
  const img=c.getImageData(x0,0,width,canvas.height);
  let minX=width,maxX=-1,minY=canvas.height,maxY=-1;
  for(let y=0;y<canvas.height;y++) for(let x=0;x<width;x++) {
    const p=(y*width+x)*4;
    const dark=Math.max(img.data[p],img.data[p+1],img.data[p+2])<threshold;
    const v=dark?0:255;
    img.data[p]=img.data[p+1]=img.data[p+2]=v; img.data[p+3]=255;
    if(dark) {minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  }
  if(maxY-minY<10||maxX-minX<15) return;
  const mask=document.createElement("canvas");mask.width=width;mask.height=canvas.height;
  mask.getContext("2d")!.putImageData(img,0,0);
  const result=document.createElement("canvas");
  result.width=maxX-minX+13; result.height=maxY-minY+13;
  const ctx=result.getContext("2d")!;
  ctx.fillStyle="#fff";ctx.fillRect(0,0,result.width,result.height);
  ctx.drawImage(mask,minX,minY,maxX-minX+1,maxY-minY+1,6,6,maxX-minX+1,maxY-minY+1);
  return result;
}

function tableRows(raster:Raster, rules:number[]) {
  const output: HTMLCanvasElement[]=[];
  for(let i=1;i<rules.length-1;i++) {
    const row=sliceRaster(raster,rules[i]+4,rules[i+1]-3);
    const split=Math.round(raster.width*.70);
    const left=cell(row,Math.round(raster.width*.035),split-4,115);
    const right=cell(row,split+4,Math.round(raster.width*.95),160);
    if(!left||!right) continue;
    const result=document.createElement("canvas");result.width=raster.width;result.height=64;
    const ctx=result.getContext("2d")!;
    ctx.fillStyle="#fff";ctx.fillRect(0,0,result.width,result.height);
    ctx.drawImage(left,20,Math.max(0,(64-left.height)/2));
    ctx.drawImage(right,Math.round(raster.width*.78),Math.max(0,(64-right.height)/2));
    output.push(result);
    row.width=row.height=1;
  }
  return output;
}

// The CAIXA mobile purchase table draws a header followed by grey horizontal
// rules. Normalize each card to one text line, including the contest column.
export async function recognizeRaster(raster: Raster, ocr: Recognize): Promise<string> {
  if (raster.height/raster.width>3) {
    const rules=scanTableRules(raster);
    if (rules.length) {
      const header=sliceRaster(raster,rules[0],rules[1]);
      // CAIXA uses white lettering on a colored table-header background.
      const hctx=header.getContext("2d")!;
      const margin=Math.round(header.width*.17);
      const inset=8;
      const pixels=hctx.getImageData(margin,inset,Math.round(header.width*.74),header.height-inset*2);
      for(let p=0;p<pixels.data.length;p+=4) {
        const white=Math.min(pixels.data[p],pixels.data[p+1],pixels.data[p+2])>205;
        pixels.data[p]=pixels.data[p+1]=pixels.data[p+2]=white?0:255;
        pixels.data[p+3]=255;
      }
      const normalized=document.createElement("canvas");
      normalized.width=pixels.width;normalized.height=pixels.height;
      normalized.getContext("2d")!.putImageData(pixels,0,0);
      const title=await ocr(normalized,"6" as PSM);
      if (/mega[\s-]*sena|mega da virada|lotof[aá]cil|quina|lotomania|dupla\s*sena|timemania|dia de sorte|super sete|milion[aá]ria/i.test(title)) {
        const rows=tableRows(raster,rules);
        const lines:string[]=[];
        // Concatenating aligned rows retains their order and prevents duplicate
        // recognition at overlapping slices.
        for(let i=0;i<rows.length;i+=12) {
          const part=rows.slice(i,i+12);
          const sheet=document.createElement("canvas");sheet.width=raster.width;sheet.height=64*part.length;
          const ctx=sheet.getContext("2d")!;
          ctx.fillStyle="#fff";ctx.fillRect(0,0,sheet.width,sheet.height);
          part.forEach((row,j)=>ctx.drawImage(row,0,j*64));
          const result=await ocr(sheet,"6" as PSM,true);
          const found=result.split(/\r?\n/).filter(line=>line.trim());
          if(found.length===part.length) lines.push(...found);
          else for(const row of part) lines.push((await ocr(row,"7" as PSM,true)).trim());
          sheet.width=sheet.height=1;
        }
        const before=await ocr(sliceRaster(raster,Math.max(0,rules[0]-1100),rules[0]),"6" as PSM);
        const after=await ocr(sliceRaster(raster,rules.at(-1)!,Math.min(raster.height,rules.at(-1)!+650)),"6" as PSM);
        return [before,title,"Linhas da tabela: "+(rules.length-2),...lines,after].join("\n");
      }
    }
  }
  // For other long screenshots, preserve resolution and OCR in bounded tiles.
  const blocks:string[]=[];
  const span=Math.min(2000,Math.max(1200,raster.width*2));
  for(let start=0;start<raster.height;start+=span) {
    const canvas=sliceRaster(raster,start,start+span);
    blocks.push(await ocr(canvas,"6" as PSM));
    canvas.width=canvas.height=1;
  }
  return blocks.join("\n");
}
