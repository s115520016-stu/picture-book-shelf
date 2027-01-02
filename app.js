const GOODBUY_STORE_URL='https://famistore.famiport.com.tw/users/6344539';
const CATEGORIES=['情緒與自我成長','生活與成長故事','自然生態與動物','飲食教育','地理文化與知識','兒童新詩','節慶與想像故事','親情與人際關係'];
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));
const money=v=>`NT$${Number(v||0).toLocaleString('zh-TW')}`;
function safeHttpsUrl(v){try{const u=new URL(String(v||''));return u.protocol==='https:'?u.href:'';}catch(e){return '';}}
function safeGoodbuyUrl(v){const url=safeHttpsUrl(v);if(!url)return '';try{return new URL(url).hostname==='famistore.famiport.com.tw'?url:'';}catch(e){return '';}}
function safeImageUrl(v){const value=String(v||'').trim();if(/^assets\/[A-Za-z0-9._/-]+$/.test(value)&&!value.includes('..'))return value;return safeHttpsUrl(value);}
const PLACEHOLDER='assets/book-placeholder.svg';
const CART_KEY='xiaoshujia-selection-v1';
const DRAFT_KEY='xiaoshujia-seller-draft-v1';
const QUICK_ISBN_KEY='xiaoshujia-quick-isbn-v1';

let catalog=[];
let cart=new Set();
let activeCategory='';
let availableOnly=false;
let sellerMode=false;
let pendingCovers={}; // bookId -> {path, contentBase64, name}，發佈時一併上傳到 GitHub

function loadCatalog(){
  const base=Array.isArray(window.INITIAL_CATALOG)?window.INITIAL_CATALOG:[];
  try{
    const draft=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');
    if(Array.isArray(draft)&&draft.length)return draft;
  }catch(e){}
  return base.map(b=>({...b}));
}
function saveDraft(){try{localStorage.setItem(DRAFT_KEY,JSON.stringify(catalog));}catch(e){}}
function saveCart(){try{localStorage.setItem(CART_KEY,JSON.stringify([...cart]));}catch(e){}}

function dailyFeature(){
  if(!catalog.length)return null;
  const now=new Date();
  // 2026/12/12–12/25：五本聖誕書輪流登場
  if(now.getFullYear()===2026&&now.getMonth()===11&&now.getDate()>=12&&now.getDate()<=25){
    const xmas=['102','64','104','67','99'].map(id=>catalog.find(b=>String(b.id)===id)).filter(b=>b&&!b.sold);
    if(xmas.length)return xmas[(now.getDate()-12)%xmas.length];
  }
  // 2026/12/30–2027/1/4：跨年精選，避免聖誕書在聖誕後重複登場
  const newYear={'2026-12-30':'9','2026-12-31':'25','2027-1-1':'109','2027-1-2':'105','2027-1-3':'61','2027-1-4':'62'};
  const nyId=newYear[`${now.getFullYear()}-${now.getMonth()+1}-${now.getDate()}`];
  if(nyId){const b=catalog.find(x=>String(x.id)===nyId&&!x.sold);if(b)return b;}
  const seed=now.getFullYear()*372+(now.getMonth()+1)*31+now.getDate();
  let idx=seed%catalog.length;
  // 有明顯瑕疵的書不擔任首頁精選，往後順延一本
  for(let n=0;n<catalog.length&&(catalog[idx].sold||String(catalog[idx].condition||'').includes('明顯瑕疵'));n++)idx=(idx+1)%catalog.length;
  return catalog[idx];
}
function renderFeature(){
  const b=dailyFeature();if(!b)return;
  $('heroFeature').innerHTML=`
    <div class="feature-frame"><img src="${esc(safeImageUrl(b.image)||PLACEHOLDER)}" alt="${esc(b.title)}封面"></div>
    <figcaption>
      <p class="feature-label">今日精選・每日更換</p>
      <p class="feature-title">${esc(b.title)}</p>
      <p class="feature-sub">${esc(b.author||'')}　${esc(b.publisher||'')}　${esc(b.age||'')}</p>
      <p class="feature-quote">「${esc((b.summary||'').slice(0,42))}${(b.summary||'').length>42?'…':''}」</p>
      <button class="feature-link" type="button" data-detail="${esc(b.id)}">看看這本書</button>
    </figcaption>`;
}

function renderTabs(){
  const tabs=['',...CATEGORIES];
  $('categoryTabs').innerHTML=tabs.map(c=>
    `<button type="button" data-cat="${esc(c)}" class="${c===activeCategory?'active':''}">${c||'全部分類'}</button>`).join('');
}

function filtered(){
  const q=$('searchInput').value.trim().toLocaleLowerCase();
  return catalog.filter(b=>{
    const hay=`${b.title} ${b.author||''} ${b.publisher||''} ${b.isbn||''} ${b.id}`.toLocaleLowerCase();
    return (!q||hay.includes(q))&&(!activeCategory||b.category===activeCategory)&&(!availableOnly||!b.sold);
  });
}

function tagRow(b){
  const tags=[];
  if(b.age)tags.push(`<span class="tag">${esc(b.age)}</span>`);
  if(b.sold)tags.push(`<span class="tag sold-tag">已售出</span>`);
  if(b.condition)tags.push(`<span class="tag condition">書況｜${esc(b.condition)}</span>`);
  tags.push(`<span class="tag">${esc(b.category)}</span>`);
  return `<p class="tag-row">${tags.join('')}</p>`;
}

function render(){
  renderTabs();
  const items=filtered();
  $('resultCount').textContent=availableOnly?`剩餘 ${items.length} 本繪本`:`${items.length} 本繪本`;
  const availableCount=catalog.filter(b=>!b.sold).length;
  $('availableOnlyBtn').textContent=availableOnly?'顯示全部書籍':`只看剩餘書籍（${availableCount}）`;
  $('availableOnlyBtn').setAttribute('aria-pressed',String(availableOnly));
  $('emptyState').hidden=items.length>0;
  $('bookList').innerHTML=items.map(b=>`
    <article class="book-item ${b.sold?'is-sold':''}">
      <button class="cover-btn" type="button" data-detail="${esc(b.id)}" aria-label="查看 ${esc(b.title)} 詳情">
        <img src="${esc(safeImageUrl(b.image)||PLACEHOLDER)}" alt="${esc(b.title)}封面" loading="lazy">
      </button>
      <div>
        <p class="book-no num">NO. ${esc(b.id)}</p>
        <button class="book-title" type="button" data-detail="${esc(b.id)}">${esc(b.title)}</button>
        <p class="book-byline">${esc(b.author||'')}${b.publisher?`　・　${esc(b.publisher)}`:''}</p>
        <p class="book-summary">${esc(b.summary||'')}</p>
        ${tagRow(b)}
        <div class="book-actions">
          <span class="price num">${money(b.price)}<small>參考價</small></span>
          ${b.sold?'<span class="sold-note">已售出</span>':`<button class="add-btn ${cart.has(String(b.id))?'is-added':''}" type="button" data-add="${esc(b.id)}">${cart.has(String(b.id))?'已加入清單':'加入選書清單'}</button>`}
          ${sellerMode?`<button class="edit-btn" type="button" data-edit="${esc(b.id)}">編輯</button>`:''}
        </div>
      </div>
    </article>`).join('');
  renderFeature();
  renderCart();
}

function openDetail(id,editing=false){
  const b=catalog.find(x=>String(x.id)===String(id));if(!b)return;
  const added=cart.has(String(b.id));
  $('detailBody').innerHTML=`
    <div class="detail-layout">
      <img src="${esc(safeImageUrl(b.image)||PLACEHOLDER)}" alt="${esc(b.title)}封面">
      <div class="detail-copy">
        <p class="book-no num">NO. ${esc(b.id)}　${esc(b.category)}</p>
        <h2>${esc(b.title)}</h2>
        <p class="book-byline">${esc(b.author||'')}${b.publisher?`　・　${esc(b.publisher)}`:''}</p>
        ${tagRow(b)}
        <section class="detail-summary">
          <h3>共讀導讀</h3>
          <p>${esc(b.summary||'')}</p>
          ${b.isbn?`<p class="source-line num">ISBN｜${esc(b.isbn)}</p>`:''}
          ${safeHttpsUrl(b.summaryUrl)?`<p class="source-line">書目資料來源｜<a href="${esc(safeHttpsUrl(b.summaryUrl))}" target="_blank" rel="noopener noreferrer">${esc(b.summarySource||'出版社書目頁')} ↗</a></p>`:''}
        </section>
        <p class="detail-price num">${money(b.price)} <small style="color:var(--muted);font-size:13px">頁面參考價，庫存以好賣+為準</small></p>
        <div class="detail-actions">
          ${b.sold?'<span class="sold-note">已售出，謝謝喜歡這本書</span>':`<button class="add-btn ${added?'is-added':''}" type="button" data-add="${esc(b.id)}">${added?'已加入清單':'加入選書清單'}</button>`}
          <a class="goodbuy-link" href="${esc(safeGoodbuyUrl(b.goodbuyUrl)||GOODBUY_STORE_URL)}" target="_blank" rel="noopener noreferrer">開啟此書好賣+商品 ↗</a>
          ${sellerMode&&!editing?`<button class="edit-btn" type="button" data-edit="${esc(b.id)}">編輯這本</button>`:''}
        </div>
        ${sellerMode&&editing?editFormHtml(b):''}
      </div>
    </div>`;
  const dlg=$('detailDialog');
  if(!dlg.open)dlg.showModal();
  if(editing)bindEditForm(b);
}

function nextBookId(){
  const max=catalog.reduce((m,b)=>Math.max(m,Number(b.id)||0),0);
  return String(max+1);
}
function coverPathFor(id,ext='jpg'){
  return `assets/books/B${String(id).padStart(4,'0')}.${ext}`;
}
function openNewBook(){
  const b={id:nextBookId(),title:'',category:activeCategory||CATEGORIES[0],author:'',publisher:'',isbn:'',age:'',condition:'良好',price:150,image:'',goodbuyUrl:'',summary:''};
  $('detailBody').innerHTML=`
    <div class="detail-layout">
      <img id="coverPreview" src="${PLACEHOLDER}" alt="新書封面預覽">
      <div class="detail-copy">
        <p class="book-no num">新增書目</p>
        <h2>加入一本新書</h2>
        <p class="book-byline">填好資料後按「加入書目」，會立刻出現在書單裡；再按上方「一鍵發佈到網站」正式更新公開網站。</p>
        ${editFormHtml(b,true)}
      </div>
    </div>`;
  const dlg=$('detailDialog');
  if(!dlg.open)dlg.showModal();
  bindEditForm(b,true);
  const titleInput=document.querySelector('#editForm [name="title"]');
  if(titleInput)titleInput.focus();
}
function editFormHtml(b,isNew=false){
  const catOptions=CATEGORIES.map(c=>`<option value="${esc(c)}" ${c===b.category?'selected':''}>${esc(c)}</option>`).join('');
  return `
  <form class="edit-form" id="editForm">
    <label>編號<input name="id" value="${esc(b.id)}" inputmode="numeric" required></label>
    <label>書名<input name="title" value="${esc(b.title)}" required placeholder="請輸入書名"></label>
    <label>分類<select name="category">${catOptions}</select></label>
    <label>作者／創作者<input name="author" value="${esc(b.author||'')}"></label>
    <label>出版社<input name="publisher" value="${esc(b.publisher||'')}"></label>
    <label>ISBN<input name="isbn" value="${esc(quickDraft[b.id]||b.isbn||'')}" inputmode="numeric" autocomplete="off" placeholder="如 9789863385127"><span class="field-note">可輸入封底條碼的 10 或 13 碼，連字號會自動移除。</span><button class="scan-isbn-btn" type="button" data-scan-isbn>掃描 ISBN 條碼</button></label>
    <label>適讀年齡<input name="age" value="${esc(b.age||'')}" placeholder="如 3-6歲親子共讀"></label>
    <label>書況<input name="condition" value="${esc(b.condition||'')}"></label>
    <label>販售狀態<select name="sold"><option value="" ${b.sold?'':'selected'}>販售中</option><option value="1" ${b.sold?'selected':''}>已售出</option></select></label>
    <label>價格（NT$）<input name="price" type="number" min="0" value="${esc(b.price||150)}"></label>
    <label>好賣+商品連結<input name="goodbuyUrl" value="${esc(b.goodbuyUrl||'')}" placeholder="貼上這本書的好賣+商品頁連結"></label>
    <label class="wide">封面圖片路徑／網址<input name="image" value="${esc(b.image||'')}" placeholder="上傳封面後會自動填入，或貼上圖片網址"></label>
    <label class="wide">上傳封面圖片<input name="coverFile" type="file" accept="image/jpeg,image/png,image/webp"><span class="field-note">選好圖片會即時預覽；按「一鍵發佈到網站」時會一併上傳，請在關閉頁面前完成發佈。</span></label>
    <label class="wide">書籍介紹／共讀導讀<textarea name="summary">${esc(b.summary||'')}</textarea></label>
    <div class="edit-actions">
      <button class="primary-btn" type="submit" style="margin:0">${isNew?'加入書目':'儲存修改'}</button>
      <span class="saved-note" id="savedNote"></span>
    </div>
  </form>`;
}


let isbnScanner=null;
let isbnScanTarget=null;
let isbnScanQueue=[];
let isbnScanIndex=0;
let lastScannedIsbn='';
let lastScannedAt=0;
async function stopIsbnScanner(){
  if(!isbnScanner)return;
  const scanner=isbnScanner;isbnScanner=null;
  try{await scanner.stop();}catch(e){}
  try{scanner.clear();}catch(e){}
}
function updateScanCurrent(){
  const current=$('isbnScanCurrent'),skip=$('isbnScannerSkip');
  if(isbnScanQueue.length){
    const item=isbnScanQueue[isbnScanIndex];
    current.textContent=item?`正在掃 ${isbnScanIndex+1}／${isbnScanQueue.length}：NO. ${item.id}《${item.title}》`:'';
    skip.hidden=!item;
  }else{
    current.textContent='';
    skip.hidden=true;
  }
}
async function advanceIsbnQueue(message){
  isbnScanIndex++;
  if(isbnScanIndex<isbnScanQueue.length){
    isbnScanTarget=isbnScanQueue[isbnScanIndex].input;
    updateScanCurrent();
    $('isbnScanStatus').textContent=message||'請換下一本，將 ISBN 條碼放在畫面中央。';
    return;
  }
  await stopIsbnScanner();
  $('isbnScannerDialog').close();
  const quickStatus=$('isbnQuickStatus');
  if(quickStatus&&$('quickIsbnDialog').open)quickStatus.textContent='連續掃描完成，ISBN 已填入清單。確認後按下方「儲存全部 ISBN」。';
  isbnScanQueue=[];isbnScanIndex=0;updateScanCurrent();
}
async function openIsbnScanner(target,queue=null){
  isbnScanQueue=Array.isArray(queue)?queue:[];
  isbnScanIndex=0;
  isbnScanTarget=isbnScanQueue.length?isbnScanQueue[0].input:target;
  lastScannedIsbn='';lastScannedAt=0;
  const dlg=$('isbnScannerDialog'),status=$('isbnScanStatus');
  if(!dlg.open)dlg.showModal();
  updateScanCurrent();
  status.textContent='正在開啟相機…';
  $('isbnManualInput').value='';
  if(typeof Html5Qrcode==='undefined'){status.textContent='掃描工具載入失敗，請重新整理頁面後再試，或手動輸入 ISBN。';return;}
  await stopIsbnScanner();
  isbnScanner=new Html5Qrcode('isbnReader');
  const formats=(typeof Html5QrcodeSupportedFormats!=='undefined')?[Html5QrcodeSupportedFormats.EAN_13]:undefined;
  try{
    await isbnScanner.start({facingMode:'environment'},{fps:10,qrbox:{width:300,height:150},formatsToSupport:formats},async(decodedText)=>{
      const isbn=String(decodedText||'').replace(/[\s-]/g,'');
      if(!/^97[89]\d{10}$/.test(isbn)){status.textContent=`掃到 ${isbn}，這不是 ISBN，請掃標示 ISBN 978／979 的條碼。`;return;}
      if(isbn===lastScannedIsbn&&Date.now()-lastScannedAt<4000)return;
      lastScannedIsbn=isbn;lastScannedAt=Date.now();
      if(isbnScanTarget){isbnScanTarget.value=isbn;isbnScanTarget.dispatchEvent(new Event('input',{bubbles:true}));if($('quickIsbnDialog').open)autosaveQuickIsbn();}
      if(isbnScanQueue.length){
        await advanceIsbnQueue(`已填入 ISBN ${isbn}。請換下一本。`);
        return;
      }
      status.textContent=`已掃到 ISBN ${isbn}`;
      await stopIsbnScanner();
      dlg.close();
      const note=$('savedNote');if(note)note.textContent=`ISBN ${isbn} 已填入，請確認後儲存修改。`;
      const quickStatus=$('isbnQuickStatus');if(quickStatus&&$('quickIsbnDialog').open)quickStatus.textContent=`ISBN ${isbn} 已填入，繼續掃下一本，最後按「儲存全部 ISBN」。`;
    },()=>{});
    status.textContent=isbnScanQueue.length?'請將這本書的 ISBN 條碼放在畫面中央，掃完會自動跳到下一本。':'請將 ISBN 條碼放在畫面中央。';
  }catch(e){
    status.textContent='無法開啟相機。請允許瀏覽器使用相機，或改為手動輸入 ISBN。';
    await stopIsbnScanner();
  }
}

async function submitManualIsbn(){
  const input=$('isbnManualInput');
  const isbn=input.value.replace(/[\s-]/g,'').toUpperCase();
  if(!/^(?:\d{9}[\dX]|97[89]\d{10})$/.test(isbn)){
    $('isbnScanStatus').textContent='ISBN 格式不正確，請確認是書上印的 10 碼或 13 碼 ISBN。';
    input.focus();return;
  }
  if(isbnScanTarget){isbnScanTarget.value=isbn;isbnScanTarget.dispatchEvent(new Event('input',{bubbles:true}));if($('quickIsbnDialog').open)autosaveQuickIsbn();}
  input.value='';
  if(isbnScanQueue.length){await advanceIsbnQueue(`已填入 ISBN ${isbn}。請換下一本。`);return;}
  await stopIsbnScanner();
  $('isbnScannerDialog').close();
  const note=$('savedNote');if(note)note.textContent=`ISBN ${isbn} 已填入，請確認後儲存修改。`;
}
function bindEditForm(b,isNew=false){
  const form=$('editForm');
  const scanBtn=form.querySelector('[data-scan-isbn]');
  if(scanBtn)scanBtn.addEventListener('click',()=>openIsbnScanner(form.querySelector('[name="isbn"]')));
  const fileInput=form.querySelector('[name="coverFile"]');
  if(fileInput)fileInput.addEventListener('change',()=>{
    const file=fileInput.files&&fileInput.files[0];
    if(!file)return;
    const noteEl=$('savedNote');
    const allowedTypes={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
    if(!allowedTypes[file.type]){if(noteEl)noteEl.textContent='封面只接受 JPG、PNG 或 WebP 圖片。';fileInput.value='';return;}
    if(file.size>5*1024*1024){if(noteEl)noteEl.textContent='封面圖片請小於 5MB。';fileInput.value='';return;}
    file.arrayBuffer().then(buffer=>{
      const bytes=new Uint8Array(buffer.slice(0,12));
      const isJpeg=bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
      const isPng=bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47;
      const isWebp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
      const ext=isJpeg?'jpg':isPng?'png':isWebp?'webp':'';
      if(!ext||allowedTypes[file.type]!==ext){if(noteEl)noteEl.textContent='封面檔案內容與圖片格式不一致，請重新選擇 JPG、PNG 或 WebP。';fileInput.value='';return;}
      const reader=new FileReader();
    reader.onload=()=>{
      const dataUrl=String(reader.result||'');
      const base64=dataUrl.split(',')[1]||'';
      const id=String(form.querySelector('[name="id"]').value||b.id).trim();
      const path=coverPathFor(id,ext);
      pendingCovers[id]={path,contentBase64:base64,name:file.name};
      form.querySelector('[name="image"]').value=path;
      const preview=$('coverPreview')||document.querySelector('.detail-layout img');
      if(preview)preview.src=dataUrl;
      const note=$('savedNote');if(note)note.textContent='封面已選好，儲存後記得按「一鍵發佈到網站」上傳。';
    };
      reader.readAsDataURL(file);
    }).catch(()=>{if(noteEl)noteEl.textContent='封面讀取失敗，請重新選擇圖片。';fileInput.value='';});
  });
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const fd=new FormData(e.target);
    const newId=String(fd.get('id')||'').trim();
    const title=String(fd.get('title')||'').trim();
    const note=$('savedNote');
    if(!newId||!title){if(note)note.textContent='編號和書名都要填。';return;}
    if(catalog.some(x=>String(x.id)===newId&&x!==b)){if(note)note.textContent=`編號 ${newId} 已被其他書使用，請換一個編號。`;return;}
    const goodbuyUrl=String(fd.get('goodbuyUrl')||'').trim();
    if(goodbuyUrl&&!safeGoodbuyUrl(goodbuyUrl)){if(note)note.textContent='好賣+商品連結必須是 https://famistore.famiport.com.tw/ 開頭的網址。';return;}
    const imageUrl=String(fd.get('image')||'').trim();
    if(imageUrl&&!safeImageUrl(imageUrl)){if(note)note.textContent='封面圖片只能使用本站 assets 路徑或 https:// 圖片網址。';return;}
    const oldId=String(b.id);
    b.id=newId;
    for(const k of ['title','category','author','publisher','age','condition','goodbuyUrl','summary','image'])b[k]=String(fd.get(k)||'').trim();
    const isbn=String(fd.get('isbn')||'').replace(/[\s-]/g,'').toUpperCase();
    if(isbn&&!/^(?:\d{9}[\dX]|97[89]\d{10})$/.test(isbn)){if(note)note.textContent='ISBN 格式不正確，請確認是 10 碼或 978／979 開頭的 13 碼。';return;}
    if(isbn)b.isbn=isbn;else delete b.isbn;
    b.price=Number(fd.get('price')||150);
    if(fd.get('sold'))b.sold=true;else delete b.sold;
    if(pendingCovers[oldId]&&oldId!==newId){
      const oldCoverPath=pendingCovers[oldId].path;
      pendingCovers[newId]={...pendingCovers[oldId],path:oldCoverPath.replace(/B\d+/,`B${String(newId).padStart(4,'0')}`)};
      delete pendingCovers[oldId];
      if(b.image===oldCoverPath)b.image=pendingCovers[newId].path;
    }
    if(cart.has(oldId)&&oldId!==newId){cart.delete(oldId);cart.add(newId);saveCart();}
    if(isNew){
      // 插在同分類最後一本之後，書單維持分組順序
      let insertAt=catalog.length;
      for(let i=catalog.length-1;i>=0;i--){if(catalog[i].category===b.category){insertAt=i+1;break;}}
      catalog.splice(insertAt,0,b);
    }
    saveDraft();
    activeCategory='';
    const q=$('searchInput');if(q)q.value='';
    render();
    openDetail(b.id,true);
    const saved=$('savedNote');
    if(saved)saved.textContent=isNew?'已加入書目（存在這台裝置），按上方「一鍵發佈到網站」正式更新。':'已儲存到這台裝置，按上方「一鍵發佈到網站」正式更新。';
  });
}

function toggleCart(id){
  id=String(id);
  cart.has(id)?cart.delete(id):cart.add(id);
  saveCart();render();
  if($('detailDialog').open)openDetail(id,sellerMode&&!!$('editForm'));
}

function renderCart(){
  const items=[...cart].map(id=>catalog.find(b=>String(b.id)===id)).filter(Boolean);
  $('cartCount').textContent=String(items.length);
  $('cartEmpty').hidden=items.length>0;
  const total=items.reduce((n,b)=>n+(Number(b.price)||0),0);
  const sum=$('cartSummary');if(sum)sum.innerHTML=items.length?`共 <strong class="num">${items.length}</strong> 本，合計 <strong class="num">NT$${total.toLocaleString()}</strong>`:'';
  const cb=$('copyListBtn');if(cb)cb.disabled=!items.length;
  $('cartItems').innerHTML=items.map(b=>`
    <article class="cart-item">
      <img src="${esc(safeImageUrl(b.image)||PLACEHOLDER)}" alt="">
      <div><strong>${esc(b.title)}</strong><span class="num">NO. ${esc(b.id)}｜${money(b.price)}｜${esc(b.age||'')}</span></div>
      <div class="cart-item-actions">
        <a href="${esc(safeGoodbuyUrl(b.goodbuyUrl)||GOODBUY_STORE_URL)}" target="_blank" rel="noopener noreferrer">開啟此書好賣+商品 ↗</a>
        <button type="button" data-remove="${esc(b.id)}">移除</button>
      </div>
    </article>`).join('');
}

function download(filename,content,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function exportCatalogJs(){
  download('catalog-data.js',`window.INITIAL_CATALOG = ${JSON.stringify(catalog)};\n`,'text/javascript');
}
function exportJson(){
  download('catalog.json',JSON.stringify(catalog,null,2),'application/json');
}


const TOKEN_KEY='xiaoshujia-github-token-v1';
let sellerToken='';
async function verifySellerToken(token){
  const res=await fetch('https://api.github.com/repos/s115520016-stu/picture-book-shelf',{headers:{Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json'}});
  if(!res.ok)return false;
  const repo=await res.json();
  return !!(repo.permissions&&repo.permissions.push);
}
async function publishToGitHub(){
  const token=sellerToken;
  if(!token){alert('請先完成賣家身分驗證。');return;}
  const btn=$('publishBtn');const old=btn.textContent;btn.disabled=true;btn.textContent='發佈中…';
  const headers={Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json'};
  async function putFile(path,contentBase64,message){
    const api=`https://api.github.com/repos/s115520016-stu/picture-book-shelf/contents/${path}`;
    const cur=await fetch(api,{headers});
    let sha;
    if(cur.ok){sha=(await cur.json()).sha;}
    else if(cur.status!==404)throw new Error(cur.status===401||cur.status===403?'權杖無效或權限不足，請確認權杖只授權 picture-book-shelf 且 Contents 為 Read and write。':`讀取 ${path} 失敗（${cur.status}）`);
    const res=await fetch(api,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},
      body:JSON.stringify({message,content:contentBase64,...(sha?{sha}:{})})});
    if(!res.ok)throw new Error(`上傳 ${path} 失敗（${res.status}），修改仍存在這台裝置，可改用匯出檔案手動上傳。`);
  }
  try{
    for(const [id,cover] of Object.entries(pendingCovers)){
      btn.textContent=`上傳封面中…（NO. ${id}）`;
      await putFile(cover.path,cover.contentBase64,`Add cover for book ${id}`);
    }
    btn.textContent='發佈書目中…';
    const content=btoa(unescape(encodeURIComponent(`window.INITIAL_CATALOG = ${JSON.stringify(catalog)};\n`)));
    await putFile('catalog-data.js',content,'Update catalog from seller mode');
    pendingCovers={};
    try{localStorage.removeItem(DRAFT_KEY);}catch(e){}
    alert('發佈成功！網站約 1-2 分鐘後更新，重新整理頁面即可看到。');
  }catch(err){
    if(/權杖|403/.test(err.message)){sellerToken='';try{localStorage.removeItem(TOKEN_KEY);}catch(e){}}
    alert(err.message||'發佈失敗，修改仍存在這台裝置。');
  }finally{btn.disabled=false;btn.textContent=old;}
}



function setQuickIsbnStatus(text){
  const top=$('isbnQuickStatus'),bottom=$('isbnQuickStatusBottom');
  if(top)top.textContent=text;
  if(bottom)bottom.textContent=text;
}
function autosaveQuickIsbn(){
  try{
    const data={};
    document.querySelectorAll('[data-quick-isbn]').forEach(input=>{if(input.value.trim())data[input.dataset.quickIsbn]=input.value.trim();});
    localStorage.setItem(QUICK_ISBN_KEY,JSON.stringify(data));
  }catch(e){}
}
function openQuickIsbn(){
  const books=catalog.filter(b=>!b.sold).sort((a,b)=>(Number(a.id)||0)-(Number(b.id)||0));
  let quickDraft={};try{quickDraft=JSON.parse(localStorage.getItem(QUICK_ISBN_KEY)||'{}');}catch(e){}
  const filled=books.filter(b=>b.isbn||quickDraft[b.id]).length;
  setQuickIsbnStatus(`剩餘 ${books.length} 本，已填 ISBN ${filled} 本，還差 ${books.length-filled} 本。`);
  $('quickIsbnList').innerHTML=books.map(b=>`
    <div class="quick-isbn-row">
      <img src="${esc(safeImageUrl(b.image)||PLACEHOLDER)}" alt="${esc(b.title)}封面" loading="lazy">
      <div class="quick-isbn-main">
        <p class="quick-isbn-title"><span class="num">NO. ${esc(b.id)}</span>　${esc(b.title)}</p>
        <div class="quick-isbn-controls">
          <input data-quick-isbn="${esc(b.id)}" value="${esc(quickDraft[b.id]||b.isbn||'')}" inputmode="numeric" autocomplete="off" placeholder="ISBN 978／979…" aria-label="${esc(b.title)} ISBN">
          <button class="scan-isbn-btn" type="button" data-quick-scan="${esc(b.id)}">掃描</button>
        </div>
      </div>
    </div>`).join('');
  $('quickIsbnList').querySelectorAll('[data-quick-scan]').forEach(btn=>btn.addEventListener('click',()=>{
    const inputs=[...$('quickIsbnList').querySelectorAll('[data-quick-isbn]')];
    const start=inputs.findIndex(input=>input.dataset.quickIsbn===btn.dataset.quickScan);
    const queue=inputs.slice(start).filter((input,i)=>i===0||!input.value.trim()).map(input=>{
      const book=catalog.find(b=>String(b.id)===input.dataset.quickIsbn);
      return {input,id:input.dataset.quickIsbn,title:book?book.title:''};
    });
    openIsbnScanner(queue[0].input,queue);
  }));
  $('quickIsbnList').querySelectorAll('[data-quick-isbn]').forEach(input=>input.addEventListener('input',autosaveQuickIsbn));
  const dlg=$('quickIsbnDialog');if(!dlg.open)dlg.showModal();
}
function saveQuickIsbn(){
  setQuickIsbnStatus('正在儲存…');
  const inputs=[...$('quickIsbnList').querySelectorAll('[data-quick-isbn]')];
  for(const input of inputs){
    const isbn=input.value.replace(/[\s-]/g,'').toUpperCase();
    if(isbn&&!/^(?:\d{9}[\dX]|97[89]\d{10})$/.test(isbn)){
      const b=catalog.find(x=>String(x.id)===input.dataset.quickIsbn);
      setQuickIsbnStatus(`NO. ${input.dataset.quickIsbn}《${b?b.title:''}》ISBN 格式不正確，請修正後再儲存。`);
      input.focus();return;
    }
    input.value=isbn;
  }
  let changed=0;
  for(const input of inputs){
    const b=catalog.find(x=>String(x.id)===input.dataset.quickIsbn);if(!b)continue;
    if(input.value&&b.isbn!==input.value){b.isbn=input.value;changed++;}
    if(!input.value&&b.isbn){delete b.isbn;changed++;}
  }
  saveDraft();try{localStorage.removeItem(QUICK_ISBN_KEY);}catch(e){}render();
  const books=catalog.filter(b=>!b.sold),filled=books.filter(b=>b.isbn).length;
  setQuickIsbnStatus(`已儲存 ${changed} 本變更。剩餘 ${books.length} 本，已填 ISBN ${filled} 本，還差 ${books.length-filled} 本。記得按上方「一鍵發佈到網站」。`);
}
function setSellerMode(on){
  sellerMode=on;
  $('sellerBar').hidden=!on;
  $('sellerBtn').textContent=on?'賣家管理中':'賣家登入';
  render();
}

function init(){
  if(!new URLSearchParams(location.search).has('seller'))$('sellerBtn').hidden=true;
  catalog=loadCatalog();
  try{cart=new Set(JSON.parse(localStorage.getItem(CART_KEY)||'[]').map(String));}catch(e){cart=new Set();}
  $('searchInput').addEventListener('input',render);
  $('availableOnlyBtn').addEventListener('click',()=>{availableOnly=!availableOnly;render();});
  const backToTopBtn=$('backToTopBtn');
  const syncBackToTop=()=>{backToTopBtn.hidden=window.scrollY<600;};
  window.addEventListener('scroll',syncBackToTop,{passive:true});syncBackToTop();
  backToTopBtn.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
  $('categoryTabs').addEventListener('click',e=>{
    const btn=e.target.closest('[data-cat]');if(!btn)return;
    activeCategory=btn.dataset.cat;render();
  });
  document.body.addEventListener('click',e=>{
    const detail=e.target.closest('[data-detail]');
    if(detail&&!e.target.closest('[data-add],[data-edit]'))openDetail(detail.dataset.detail);
    const add=e.target.closest('[data-add]');
    if(add)toggleCart(add.dataset.add);
    const edit=e.target.closest('[data-edit]');
    if(edit)openDetail(edit.dataset.edit,true);
    const remove=e.target.closest('[data-remove]');
    if(remove)toggleCart(remove.dataset.remove);
  });
  $('detailClose').addEventListener('click',()=>$('detailDialog').close());
  const closeScanner=async()=>{await stopIsbnScanner();$('isbnScannerDialog').close();};
  $('isbnScannerClose').addEventListener('click',closeScanner);
  $('isbnScannerCancel').addEventListener('click',closeScanner);
  $('isbnScannerSkip').addEventListener('click',()=>advanceIsbnQueue('已跳過，請掃下一本。'));
  $('isbnManualSubmit').addEventListener('click',submitManualIsbn);
  $('isbnManualInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submitManualIsbn();}});
  $('isbnScannerDialog').addEventListener('cancel',()=>{stopIsbnScanner();});
  $('cartOpen').addEventListener('click',()=>{renderCart();$('cartDialog').showModal();});
  $('cartClose').addEventListener('click',()=>$('cartDialog').close());
  $('copyListBtn').addEventListener('click',async()=>{
    const items=[...cart].map(id=>catalog.find(b=>String(b.id)===id)).filter(Boolean);
    if(!items.length)return;
    const total=items.reduce((n,b)=>n+(Number(b.price)||0),0);
    const text='老師您好，我想買這幾本二手繪本：\n'+items.map((b,i)=>`${i+1}. NO.${b.id}《${b.title}》NT$${b.price}`).join('\n')+`\n共 ${items.length} 本，合計 NT$${total.toLocaleString()}。請幫我確認庫存，謝謝！`;
    const note=$('copyNote');
    try{await navigator.clipboard.writeText(text);if(note)note.textContent='清單已複製，貼到 LINE 或訊息傳給老師就可以。';}
    catch(e){const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();if(note)note.textContent='清單已複製，貼到 LINE 或訊息傳給老師就可以。';}
  });
  $('sellerBtn').addEventListener('click',()=>{
    if(sellerMode){window.scrollTo({top:0,behavior:'smooth'});return;}
    $('sellerDialog').showModal();
  });
  $('sellerClose').addEventListener('click',()=>$('sellerDialog').close());
  $('sellerEnterBtn').addEventListener('click',async()=>{
    const input=$('sellerTokenInput'),status=$('sellerAuthStatus'),btn=$('sellerEnterBtn');
    const token=input.value.trim();
    if(!token){status.textContent='請輸入 GitHub 存取權杖。';input.focus();return;}
    btn.disabled=true;status.textContent='正在驗證身分…';
    try{
      if(!await verifySellerToken(token)){status.textContent='驗證失敗：權杖無效，或沒有這個 repo 的寫入權限。';return;}
      sellerToken=token;input.value='';status.textContent='';
      try{localStorage.removeItem(TOKEN_KEY);}catch(e){}
      $('sellerDialog').close();setSellerMode(true);
    }catch(e){status.textContent='無法連線 GitHub 驗證，請確認網路後再試。';}
    finally{btn.disabled=false;}
  });
  $('sellerExitBtn').addEventListener('click',()=>{sellerToken='';setSellerMode(false);});
  $('addBookBtn').addEventListener('click',openNewBook);
  $('quickIsbnBtn').addEventListener('click',openQuickIsbn);
  $('quickIsbnClose').addEventListener('click',()=>$('quickIsbnDialog').close());
  $('quickIsbnSave').addEventListener('click',saveQuickIsbn);
  $('quickIsbnContinuous').addEventListener('click',()=>{
    const queue=[...$('quickIsbnList').querySelectorAll('[data-quick-isbn]')].filter(input=>!input.value.trim()).map(input=>{
      const book=catalog.find(b=>String(b.id)===input.dataset.quickIsbn);
      return {input,id:input.dataset.quickIsbn,title:book?book.title:''};
    });
    if(!queue.length){setQuickIsbnStatus('剩餘書籍的 ISBN 都已填入。');return;}
    openIsbnScanner(queue[0].input,queue);
  });
  $('publishBtn').addEventListener('click',publishToGitHub);
  $('exportBtn').addEventListener('click',exportCatalogJs);
  $('exportJsonBtn').addEventListener('click',exportJson);
  $('resetDraftBtn').addEventListener('click',()=>{
    if(!confirm('確定捨棄這台裝置上的所有編輯，回到網站目前版本？'))return;
    try{localStorage.removeItem(DRAFT_KEY);}catch(e){}
    catalog=loadCatalog();render();
  });
  for(const id of ['detailDialog','cartDialog','sellerDialog']){
    $(id).addEventListener('click',e=>{if(e.target===$(id))$(id).close();});
  }
  render();
}
init();
