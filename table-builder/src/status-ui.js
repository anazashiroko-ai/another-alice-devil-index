'use strict';
function setupStatus({prefix,title,stats,labels,el,button,option,numberBox,refresh,invalidate,busy}){
 const $=id=>document.getElementById(id);
 const dp=$(prefix?'enemyDP':'dp'),level=$(prefix+'level'),note=$(prefix+'levelNote');
 const status=$(prefix+'importStatus'),box=$(prefix+'import'),text=$(prefix+'paste'),file=$(prefix+'photo');
 const draft=$(prefix+'draft'),message=$(prefix+'readMessage');
 const parse=$(prefix+'parse'),pasteLabel=text.closest('label');
 function showPaste(visible){
  pasteLabel.hidden=!visible;
  parse.hidden=!visible||!text.value.trim();
 }
 const kinds={red:'赤・装備',yellow:'黄・アシスト',cyan:'水色・魔女アシスト',green:'緑・強化アバター'};
 let sequence=0,automatic=false,reading=false;
 function setCap(){
  const cap=StatusImport.dpForLevel(level.value);
  if(cap!==null||automatic)dp.value=cap??'';
  automatic=cap!==null;
  updateNote();
 }
 function updateNote(){
  const cap=StatusImport.dpForLevel(level.value);
  note.textContent=!level.value?'Lv入力で上限DPを自動設定。手動で変更できます。':
   cap===null?'自動計算はLv1〜300に対応。上限DPを手入力してください。':
   'Lv'+level.value+' の上限は '+cap+' DP'+(String(cap)===dp.value?'':'（現在は手動設定）');
 }
 level.addEventListener('input',setCap);
 dp.addEventListener('input',()=>{automatic=false;updateNote()});
 function clear(){
  sequence++;reading=false;draft.replaceChildren();message.textContent='';status.textContent='';file.value='';text.value='';showPaste(true);
 }
 function report(text,warn=false){
  message.className=warn?'hint warn':'hint';
  message.textContent=text;
 }
 function preview(data){
  draft.replaceChildren();
  const missing=labels.filter((_,i)=>!data.rows[i]);
  if(missing.length){
   report(missing.join('・')+'を判別できませんでした。下の画像と照合し、空欄の数値を補ってください。',true);
  }else if(data.enemy){
   report('敵アナザー形式を読み取りました。Lv・素の値・補正を確認してください。');
  }else{
   const guessed=data.rows.some(row=>row.terms.some(x=>x.guessed));
   report(guessed?'色のない補正は並び順から仮置きしています。各項目をゲーム画面の色と照合してください。':'読み取った数値と色を確認してください。',guessed);
  }
  if(data.samples){
   if(data.block.some(row=>row.h<15))report(message.textContent+' 文字が小さいので、各行の元画像と数字を照合してください。',true);
   if(!data.level)el(draft,'p','Lvは未検出です。必要に応じてレベルを入力してください。','hint warn');
  }
  const head=el(draft,'div',undefined,'between gap');
  el(head,'strong','読み取り結果');
  const cap=el(head,'span',undefined,'pill');
  const lv=numberBox(el(draft,'label','レベル'),prefix+'previewLevel',title+'の読み取りレベル',1);
  lv.value=data.level??'';
  lv.placeholder='未検出・手入力可';
  const showCap=()=>{
   const n=StatusImport.dpForLevel(lv.value);
   cap.textContent=n===null?'DP自動設定なし':n+' DP';
  };
  showCap();lv.oninput=showCap;
  if(data.enemy){
   el(draft,'p','緑の数値はすべて装備補正です。アシストは空欄になります。分かる場合は反映後に別途入力してください。','hint');
  }else el(draft,'p','赤・緑は装備等、黄・水色はアシストに合算します。','hint');
  const readers=data.rows.map((row,i)=>{
   const part=el(draft,'div',undefined,'import-stat');
   const name=labels[i],header=el(part,'div',undefined,'between');
   el(header,'strong',name);
   const sum=el(header,'span',undefined,'hint');
   if(data.samples){
    const sample=data.samples[i];
    sample.className='status-sample';sample.setAttribute('aria-label',name+'の元画像');
    part.append(sample);
   }
   const manual=!row;
   if(manual){
    el(part,'p','要入力　素の値と、表示されている補正を入力してください。','hint warn');
    row=data.enemy?{base:'',equipment:''}:{base:'',terms:Object.keys(kinds).map(kind=>({kind,value:''}))};
   }
   const field=(label,value,min)=>{
    const line=el(part,'div',undefined,'term');
    const key=el(line,'label');
    const input=numberBox(line,'',title+'の'+name+'の'+label,min);
    input.value=value;
    if(manual)input.placeholder=label==='素の値'?'必須':'なし';
    return {input,key};
   };
   const {input:base,key}=field('素の値',row.base,i===2?1:0);
   key.textContent='素の値';base.id=prefix+'basePreview'+i;key.htmlFor=base.id;
   if(data.enemy){
    const equip=field('装備補正',row.equipment);
    equip.key.textContent='装備補正';
    equip.input.id=prefix+'equipmentPreview'+i;equip.key.htmlFor=equip.input.id;
    const readEnemy=()=>{
     if(!base.value||(!manual&&!equip.input.value)||[base,equip.input].some(f=>!f.validity.valid||Math.abs(+f.value)>999999999))
      throw Error(name+'の数値を確認してください。');
     const r=StatusImport.totals({base:+base.value,equipment:+equip.input.value});
     if(r.total<(i===2?1:0))throw Error(name+'の合計を確認してください。');
     return r;
    };
    part.oninput=()=>{
     try{sum.textContent='計 '+readEnemy().total.toLocaleString('ja-JP')}
     catch{sum.textContent='数値を確認'}
    };
    part.oninput();
    return readEnemy;
   }
   const extras=row.terms.map((term,j)=>{
    const {input,key}=field('補正'+(j+1),term.value);
    const select=el(key,'select');
    select.setAttribute('aria-label',name+'の補正'+(j+1)+'の種類');
    if(term.guessed)option(select,term.kind==='red'||term.kind==='green'?'装備等（仮）':'アシスト（仮）','guess');
    for(const [id,label] of Object.entries(kinds))option(select,label,id);
    select.value=term.guessed?'guess':term.kind;
    const paint=()=>{select.dataset.kind=select.value};
    paint();select.onchange=paint;
    return {input,select,term};
   });
   function read(){
    for(const f of [base,...extras.map(e=>e.input)]){
     if((!f.value&&(f===base||!manual))||!f.validity.valid||!Number.isSafeInteger(+f.value)||Math.abs(+f.value)>999999999)throw Error(name+'の数値を確認してください。');
    }
    const result=StatusImport.totals({base:+base.value,terms:extras.map(e=>({kind:e.select.value==='guess'?e.term.kind:e.select.value,value:+e.input.value}))});
    if(result.assist<0||result.total<(i===2?1:0))throw Error(name+'の補正を確認してください。');
    return result;
   }
   function redraw(){
    try{
     const r=read();
     sum.textContent='装備等 '+r.equipment+'　支援 '+r.assist+'　計 '+r.total.toLocaleString('ja-JP');
    }catch{sum.textContent='数値を確認'}
   }
   part.oninput=redraw;redraw();
   return read;
  });
  const error=el(draft,'p','','hint warn');error.setAttribute('role','alert');
  const hasTotal=$(prefix+'assistTotal').value!=='';
  if(hasTotal)el(draft,'p','反映時にアシスト合計の指定を解除します。4種すべて入力すると自動で合計します。','hint');
  const actions=el(draft,'div',undefined,'bar gap');
  button(actions,'入力欄に反映',()=>{
   if(busy())return;
   try{
    if(lv.validity.badInput||lv.value&&(!lv.validity.valid||!Number.isSafeInteger(+lv.value)))throw Error('レベルは1以上の整数で入力してください。');
    const rows=readers.map(read=>read());
    stats.forEach((k,i)=>{
     $(prefix+k).value=rows[i].base;
     $(prefix+k+'Assist').value=rows[i].assist;
     $(prefix+k+'Plus').value=rows[i].equipment;
    });
    $(prefix+'assistTotal').value='';
    if(lv.value){level.value=lv.value;setCap()}
    refresh();invalidate();
    const changed=lv.value?'レベル・4能力を反映しました。':'4能力を反映しました。レベルとDPは変更していません。';
    clear();box.open=false;status.textContent=changed+(data.enemy?' 緑の数値は装備等に反映し、アシストは空欄にしました。':'');
    if(box.getBoundingClientRect().top<0)box.scrollIntoView({block:'start'});
   }catch(e){error.textContent=e.message}
  },'primary');
  button(actions,'取り消す',clear,'link');
 }
 async function photo(f){
  if(!f||busy())return;
  clear();reading=true;showPaste(false);const id=sequence;
  report('画像を読み取っています…');
  try{
   const data=await StatusImage.fromFile(f);
   if(id===sequence)preview(data);
  }catch(e){if(id===sequence){showPaste(true);report(e.message,true)}}
  finally{if(id===sequence)reading=false}
 }
 file.onchange=()=>photo(file.files[0]);
 $(prefix+'choose').onclick=()=>file.click();
 text.onpaste=e=>{
  const f=Array.from(e.clipboardData?.files||[]).find(file=>file.type.startsWith('image/'));
  if(f){e.preventDefault();photo(f)}
 };
 text.oninput=()=>{
  if(pasteLabel.hidden)return;
  sequence++;reading=false;draft.replaceChildren();status.textContent='';report('');showPaste(true);
 };
 parse.onclick=()=>{
  // An image is parsed on selection. A stray text action must never clear its preview.
  if(reading||pasteLabel.hidden||!text.value.trim())return;
  sequence++;reading=false;draft.replaceChildren();status.textContent='';
  try{preview(StatusImport.parseText(text.value))}catch(e){report(e.message,true)}
 };
 showPaste(true);updateNote();
 return {reset(){clear();automatic=false;updateNote()},pending:()=>reading||draft.childElementCount>0,
  releaseCap(){if(automatic){dp.value='';automatic=false;updateNote()}},
  restoreCap(){if(!dp.value&&level.value)setCap()}};
}
