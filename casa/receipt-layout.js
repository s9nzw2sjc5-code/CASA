/* Reconstruye filas conservando geometría, texto y confianza de cada lectura. */
(function(root){
  'use strict';
  const median=values=>{const a=values.slice().sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:0};
  // El papel de Lidl es fino y se transparenta lo impreso detrás: entre el nombre y el importe
  // aparecen letras al revés, que el lector da con poca confianza. Solo se limpia en sus tiques.
  function lidlClean(rows){
    const money=/\d[.,]\d{2}\s*[A-E]?$/,texts=rows.map(r=>r.words.map(w=>w.text).join(' '));
    if(!texts.some(t=>/\blidl\s+supermercados\b/i.test(t))||!texts.some(t=>/^total\b.*\d[.,]\d{2}/i.test(t)))return rows;
    const from=texts.findIndex(t=>/^eur$/i.test(t.trim())),to=texts.findIndex((t,i)=>i>from&&/^total\b/i.test(t));
    if(from<0||to<0)return rows;
    const items=rows.slice(from+1,to+1),named=items.filter(r=>r.words.length>1&&money.test(r.words.at(-1).text)&&!/^desc/i.test(r.words[0].text)),upper=named.filter(r=>!/[a-záéíóúñ]/.test(r.words[0].text)).length>=named.length*.7;
    const left=median(named.map(r=>r.words[0].x));
    for(const r of items){
      // Letras sueltas en mitad del papel, sin importe: no son un artículo
      if(!r.words.some(w=>/\d/.test(w.text))&&r.words[0].x>left+.07){r.words=[];continue}
      const last=r.words.at(-1),glued=last.confidence<.75&&r.words.length>1&&last.text.match(/\D.*(\d[.,]\d{2}\s*[A-E]?)$/);
      if(glued)r.words[r.words.length-1]={...last,text:glued[1]};
      r.words=r.words.filter(w=>w.confidence>=.75||money.test(w.text)||w===r.words[0]&&r.words.length>1);
      const name=r.words[0];
      if(name&&upper&&!/^(?:desc|dto|\d)/i.test(name.text)&&!money.test(name.text)){const cut=name.text.match(/^([^a-záéíóúñ]*?[A-ZÁÉÍÓÚÑ]{3}[^a-záéíóúñ]*?)\s*\S?(?:[a-záéíóúñ][^a-záéíóúñ]*){3,}$/);if(cut)r.words[0]={...name,text:cut[1].trim()}}
    }
    return rows.filter(r=>r.words.length);
  }
  function compose(words){
    const boxes=words.filter(w=>w.text.trim()).map(w=>{
      const left=(w.box[0][0]+w.box[3][0])/2,right=(w.box[1][0]+w.box[2][0])/2,top=(w.box[0][1]+w.box[1][1])/2,bottom=(w.box[2][1]+w.box[3][1])/2;
      return {...w,x:Math.min(...w.box.map(p=>p[0])),cx:(left+right)/2,rawY:(top+bottom)/2,h:Math.max(.001,bottom-top),width:right-left,angle:right>left?((w.box[1][1]+w.box[2][1]-w.box[0][1]-w.box[3][1])/2)/(right-left):0};
    }),long=boxes.filter(w=>(w.text.match(/[A-Za-zÁÉÍÓÚÑáéíóúñ]/g)||[]).length>=3&&w.width>.08&&Math.abs(w.angle)<.25);
    // Comparar centros Y sin compensar la inclinación cruza las columnas:
    // un importe puede acabar junto al nombre de la fila anterior.
    const moneyBoxes=boxes.filter(w=>/^-?\d+[.,]\d{2}$/.test(w.text)),medianAngle=median(long.map(w=>w.angle)),trustAngle=moneyBoxes.length<3||Math.abs(median(moneyBoxes.map(w=>w.angle))-medianAngle)<.02;
    const tilt=long.length>=3&&trustAngle?medianAngle:0,rows=[];
    const description=boxes.find(w=>/^descripci[oó]n\b/i.test(w.text)),heading=description&&boxes.filter(w=>/^imp(?:orte|[.\s(])/i.test(w.text)&&w.cx>description.cx&&Math.abs(w.rawY-description.rawY)<.06).sort((a,b)=>Math.abs(a.rawY-description.rawY)-Math.abs(b.rawY-description.rawY))[0];
    const total=description&&boxes.filter(w=>/^total(?:\s+a\s+pagar)?[\s()€e∈.]*$/i.test(w.text)&&w.rawY>description.rawY+.1).sort((a,b)=>a.rawY-b.rawY)[0],totalPrice=total&&moneyBoxes.filter(w=>w.cx>total.cx+.04&&Math.abs(w.rawY-total.rawY)<Math.max(w.h,total.h)*.75).sort((a,b)=>Math.abs(a.rawY-total.rawY)-Math.abs(b.rawY-total.rawY))[0];
    const headerTilt=heading?(heading.rawY-description.rawY)/(heading.cx-description.cx):NaN,footerTilt=totalPrice?(totalPrice.rawY-total.rawY)/(totalPrice.cx-total.cx):NaN;
    // El papel puede curvarse: las pendientes de los recuadros del texto no
    // siempre coinciden con la línea que une descripción e importe. Las dos
    // cabeceras de la tabla y el total proporcionan referencias de ancho completo.
    const adaptive=heading&&totalPrice&&Math.abs(headerTilt)<.2&&Math.abs(footerTilt)<.2;
    for(const word of boxes){const f=adaptive?Math.max(0,Math.min(1,(word.rawY-description.rawY)/(total.rawY-description.rawY))):0,angle=adaptive?headerTilt+(footerTilt-headerTilt)*f:tilt;word.y=word.rawY-angle*(word.cx-.5)}
    for(const word of boxes.sort((a,b)=>a.y-b.y)){
      const candidates=rows.filter(r=>Math.abs(r.y-word.y)<Math.min(r.h,word.h)*.55).sort((a,b)=>Math.abs(a.y-word.y)-Math.abs(b.y-word.y));
      let row=candidates[0];if(!row){row={y:word.y,h:word.h,words:[]};rows.push(row)}
      row.y=(row.y*row.words.length+word.y)/(row.words.length+1);row.h=Math.min(row.h,word.h);row.words.push(word);
    }
    rows.sort((a,b)=>a.y-b.y);rows.forEach(r=>r.words.sort((a,b)=>a.x-b.x));
    rows.splice(0,rows.length,...lidlClean(rows));
    const anchors=rows.filter(r=>/^\d{1,2}(?:$|\s+[A-Za-zÁÉÍÓÚÑáéíóúñ])/.test(r.words[0].text)&&r.words.some(w=>/[A-Za-z]/.test(w.text))&&/\d[.,]\d{2}/.test(r.words.at(-1).text)).map(r=>r.words[0]);
    const mx=anchors.reduce((n,w)=>n+w.x,0)/Math.max(anchors.length,1),my=anchors.reduce((n,w)=>n+w.y,0)/Math.max(anchors.length,1);
    const variance=anchors.reduce((n,w)=>n+(w.y-my)**2,0),slope=variance>1e-5?Math.max(-.3,Math.min(.3,anchors.reduce((n,w)=>n+(w.x-mx)*(w.y-my),0)/variance)):0;
    const column=y=>mx+slope*(y-my),tolerance=median(boxes.map(w=>w.h))*.65;
    const amounts=rows.filter(r=>/\d{1,2}\s*[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(r.words[0].text)&&/^-?\d+[.,]\d{2}$/.test(r.words.at(-1).text)).map(r=>r.words.at(-1));
    const amountX=median(amounts.map(w=>w.cx)),amountTolerance=median(amounts.map(w=>w.width))*.6;
    const lines=rows.map(row=>{
      const rawText=row.words.map(w=>w.text).join(' '),first=row.words[0],last=row.words.at(-1);let text=rawText,moneyNormalized=false;
      const tokens=first.tokens||[],gaps=tokens.slice(2).map((t,i)=>t.step-tokens[i+1].step),gap=tokens.length>1?tokens[1].step-tokens[0].step:0;
      const spaced=!tokens.length||gap>=median(gaps)*1.4,inQuantityColumn=anchors.length>=2&&Math.abs(first.x-column(first.y))<tolerance;
      if(inQuantityColumn&&spaced&&/^\d{1,2}[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(first.text))text=text.replace(/^(\d{1,2})(?=[A-Za-zÁÉÍÓÚÑáéíóúñ])/,'$1 ');
      if(inQuantityColumn&&tokens.length>2&&spaced&&/^\d\d\s*[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(first.text))text=text.replace(/^(\d)(?=\d)/,'$1 ');
      // Un ':' o ';' aislado en la columna de importes de un artículo puede
      // ser una coma. Nunca se modifica una hora en la cabecera.
      if(amounts.length>=3&&/^\d{1,2}\s+[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(text)&&/^\d+[:;]\d{2}$/.test(last.text)&&Math.abs(last.cx-amountX)<amountTolerance){text=text.slice(0,-last.text.length)+last.text.replace(/[:;]/,',');moneyNormalized=true}
      return {text,rawText,...(moneyNormalized?{moneyNormalized:true}:{}),confidence:Math.min(...row.words.map(w=>w.confidence)),box:[Math.min(...row.words.map(w=>w.x)),Math.min(...row.words.flatMap(w=>w.box.map(p=>p[1]))),Math.max(...row.words.flatMap(w=>w.box.map(p=>p[0]))),Math.max(...row.words.flatMap(w=>w.box.map(p=>p[1])))],words:row.words};
    });
    const confidence=words.length?100*words.reduce((n,w)=>n+w.confidence,0)/words.length:0;
    return {text:lines.map(l=>l.text).join('\n'),confidence,lines};
  }
  // Localiza la orientación del papel antes de reunir las columnas. La red ya
  // reconoce las palabras verticales; no hace falta volver a ejecutar OCR.
  function composeTicket(words,width,height){
    const normal=compose(words),usable=words.filter(w=>/[A-Za-zÁÉÍÓÚÑáéíóúñ]{3}/.test(w.text)&&w.box?.length===4);
    const vertical=usable.filter(w=>{const xs=w.box.map(p=>p[0]),ys=w.box.map(p=>p[1]);return (Math.max(...ys)-Math.min(...ys))*height>1.3*(Math.max(...xs)-Math.min(...xs))*width});
    const assess=result=>{const rows=result.lines.map(l=>l.text),total=rows.findIndex(l=>/^total\b[^0-9]{0,20}\d+[.,]\d{2}/i.test(l)),merchant=rows.findIndex(l=>/\b(?:mercadona|lidl|carrefour|aldi|eroski|coviran)\b/i.test(l)),head=rows.findIndex(l=>/^descripci/i.test(l)),articles=rows.filter(l=>/^\d{1,2}\s*[A-Za-zÁÉÍÓÚÑáéíóúñ].*\d+[.,]\d{2}$/.test(l)).length;return (total>=0?6:0)+(merchant>=0&&merchant<4?3:0)+(head>=0&&total>head?4:0)+(merchant>=0&&total>merchant?3:0)+Math.min(articles,20)};
    if(usable.length<4||vertical.length/usable.length<.6)return normal;
    const transform=(p,turn)=>turn===1?[1-p[1],p[0]]:[p[1],1-p[0]];
    const order=points=>{const sorted=points.slice().sort((a,b)=>a[0]-b[0]),left=sorted.slice(0,2).sort((a,b)=>a[1]-b[1]),right=sorted.slice(2).sort((a,b)=>a[1]-b[1]);return [left[0],right[0],right[1],left[1]]};
    let best=normal,bestScore=assess(normal);
    for(const turn of [1,-1]){const rotated=compose(words.map(w=>({...w,box:order(w.box.map(p=>transform(p,turn)))}))),score=assess(rotated);if(score<=bestScore+2)continue;bestScore=score;best={...rotated,rotation:turn*90,lines:rotated.lines.map(l=>{const [x0,y0,x1,y1]=l.box,original=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(p=>transform(p,-turn));return {...l,imageBox:[Math.min(...original.map(p=>p[0])),Math.min(...original.map(p=>p[1])),Math.max(...original.map(p=>p[0])),Math.max(...original.map(p=>p[1]))]}})}}
    return best;
  }
  const api={compose,composeTicket};root.CasaReceiptLayout=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
