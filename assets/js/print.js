(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const money = n => new Intl.NumberFormat('vi-VN', {maximumFractionDigits:0}).format(Math.round(Number(n)||0)) + ' ₫';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = v => Number(v)||0;
  function numberWords(n) {
    if (!n) return 'Không đồng';
    const digits=['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín'];
    const read3=(x,lead)=>{let s='',h=Math.floor(x/100),t=Math.floor(x%100/10),u=x%10;if(h)s+=digits[h]+' trăm';else if(!lead&&(t||u))s+='không trăm';if(t>1)s+=' '+digits[t]+' mươi';else if(t===1)s+=' mười';else if(u&&(h||!lead))s+=' lẻ';if(u){if(t>1&&u===1)s+=' mốt';else if(t>0&&u===5)s+=' lăm';else s+=' '+digits[u]}return s.trim()};
    const units=['',' nghìn',' triệu',' tỷ',' nghìn tỷ',' triệu tỷ'];let groups=[];while(n>0){groups.unshift(n%1000);n=Math.floor(n/1000)}
    return groups.map((g,i)=>g?read3(g,i===0)+(units[groups.length-i-1]||''):'').filter(Boolean).join(' ').replace(/\s+/g,' ').trim().replace(/^./,c=>c.toUpperCase())+' đồng';
  }
  function getPayload() {
    try {
      // Ưu tiên snapshot riêng của đúng lần bấm In để tránh đọc nhầm báo giá từ tab khác.
      const key = new URLSearchParams(window.location.search).get('draftKey');
      const raw = key ? localStorage.getItem(key) : localStorage.getItem('haihahung_quote_print');
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
  function set(id, value, fallback='—') { const el=$(id); if(el) el.textContent=(value===undefined||value===null||value==='')?fallback:String(value); }
  function row(item,i,kind) {
    const qty=num(item.qty), price=num(item.price), total=kind==='aluminum' ? qty*num(item.weight)*price : qty*price;
    const name=item.name || (kind==='aluminum'?'Nhôm thanh':'Phụ kiện');
    if(kind==='aluminum') {
      const weight=num(item.weight), totalWeight=qty*weight;
      const fmt=n=>new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3}).format(n);
      return `<tr><td class="center">${i+1}</td><td>${esc(item.system||'—')}</td><td>${esc(item.code||'')}</td><td><strong>${esc(name)}</strong>${item.spec?`<br><span class="muted-spec">${esc(item.spec)}</span>`:''}</td><td class="center">${esc(item.color||'—')}</td><td class="center">${esc(item.unit||'Thanh')}</td><td class="num">${fmt(qty)}</td><td class="num">${weight?fmt(weight):'—'}</td><td class="num">${weight?fmt(totalWeight):'—'}</td><td class="num">${money(price)}</td><td class="num">${money(total)}</td></tr>`;
    }
    const itemDiscountPercent=Math.min(100,Math.max(0,num(item.discountPercent)));
    const accessoryNetTotal=qty*price*(1-itemDiscountPercent/100);
    const discountCell=itemDiscountPercent>0?new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(itemDiscountPercent)+'%':'';
    return `<tr><td class="center">${i+1}</td><td>${esc(item.code)}</td><td><strong>${esc(name)}</strong></td><td>${esc(item.group||item.spec||'—')}</td><td class="center">${esc(item.unit||'Cái')}</td><td class="num">${new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(qty)}</td><td class="num">${money(price)}</td><td class="num accessory-discount-col">${discountCell}</td><td class="num">${money(accessoryNetTotal)}</td></tr>`;
  }
  function init() {
    const p=getPayload();
    if(!p) {
      set('quoteDate',new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date()));
      $('aluminumBody').innerHTML='<tr><td colspan="11" class="center">Chưa nhận được dữ liệu báo giá. Hãy quay lại màn hình lập báo giá và chọn “In / PDF”.</td></tr>';
      $('accessorySection').hidden=true;
      $('aluminumEmpty').style.display='none';
      return;
    }
    const q=p.quote||{}, c=p.customer||{}, company=p.company||{}, totals=p.totals||{};
    set('quoteCode',q.code);set('footerCode',q.code);
    const d=q.date?new Date(q.date+'T00:00:00'):new Date();
    set('quoteDate',new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'}).format(d));
    set('customerName',c.name);set('customerPhone',c.phone);set('customerContact',c.contact);
    set('customerAddress',c.address);set('salesperson',q.salesperson);set('validity',(q.validityDays||15)+' ngày');
    set('quoteNotes',p.notes,'Báo giá có hiệu lực theo thời hạn nêu trên.');
    set('deliveryTime',p.deliveryTime,'Theo thỏa thuận');set('paymentTerms',p.paymentTerms,'Theo thỏa thuận');
    const aluminum=Array.isArray(p.aluminum)?p.aluminum:[];
    const accessories=Array.isArray(p.accessories)?p.accessories:[];
    $('aluminumBody').innerHTML=aluminum.map((x,i)=>row(x,i,'aluminum')).join('');
    $('aluminumEmpty').style.display=aluminum.length?'none':'block';
    $('aluminumTotal').textContent=money(totals.aluminumTotal ?? aluminum.reduce((s,x)=>s+num(x.qty)*num(x.weight)*num(x.price),0));
    const totalAluminumWeight=aluminum.reduce((s,x)=>s+num(x.qty)*num(x.weight),0);
    $('aluminumWeightTotal').textContent=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3}).format(totalAluminumWeight)+' kg';
    const include=p.accessoriesIncluded!==false;
    $('accessorySection').hidden=!include;
    if(include) {
      $('accessoryBody').innerHTML=accessories.map((x,i)=>row(x,i,'accessory')).join('');
      $('accessoryEmpty').style.display=accessories.length?'none':'block';
      const hasItemDiscount=accessories.some(x=>num(x.discountPercent)>0);
      const accessoryTable=$('accessoryTable');
      if(accessoryTable) accessoryTable.classList.toggle('has-item-discounts',hasItemDiscount);
      $('accessoryTotal').textContent=money(totals.accessoryTotal ?? accessories.reduce((s,x)=>s+num(x.qty)*num(x.price)*(1-Math.min(100,Math.max(0,num(x.discountPercent)))/100),0));
    }
    const subtotal=num(totals.subtotal) || num(totals.aluminumTotal)+num(totals.accessoryTotal);
    const discount=num(totals.discount ?? p.discount?.amount);
    const vatRate=p.vatEnabled===false?0:num(p.vatRate);
    const taxable=Math.max(0,subtotal-discount);
    const vat=p.vatEnabled===false?0:(num(totals.vat) || taxable*vatRate/100);
    const oldDebtEnabled=p.oldDebtEnabled===true;
    const oldDebt=oldDebtEnabled?num(p.oldDebt ?? totals.oldDebt):0;
    const shippingEnabled=p.shippingEnabled===true;
    const shipping=shippingEnabled?Math.max(0,num(p.shippingFee ?? totals.shipping)):0;
    const grand=(totals.grand!==undefined && totals.grand!==null)?num(totals.grand):taxable+vat+shipping+oldDebt;
    const discountAl=num(totals.discountAl ?? p.discount?.aluminum?.amount);
    const discountAccCommon=num(totals.discountAccessories ?? p.discount?.accessories?.amount);
    const accessoryItemDiscountTotal=include ? accessories.reduce((s,x)=>s+num(x.qty)*num(x.price)*Math.min(100,Math.max(0,num(x.discountPercent)))/100,0) : 0;
    const discountAcc=discountAccCommon+accessoryItemDiscountTotal;
    // Chỉ hiển thị từng dòng chiết khấu khi cả giá trị nhập và số tiền giảm đều khác 0.
    // Hỗ trợ payload mới (chiết khấu tách riêng) và payload cũ.
    const alDiscountInput = p.discount?.aluminum?.value ?? p.discount?.aluminum?.percent ?? p.discount?.aluminum?.rate;
    const accDiscountInput = p.discount?.accessories?.value ?? p.discount?.accessories?.percent ?? p.discount?.accessories?.rate;
    const alHasValue = alDiscountInput !== undefined ? num(alDiscountInput) !== 0 : discountAl !== 0;
    const accHasValue = discountAcc !== 0 || (accDiscountInput !== undefined && num(accDiscountInput) !== 0);
    // Dùng display:none trực tiếp vì CSS .total-row có thể ghi đè thuộc tính hidden mặc định.
    const alRow=$('discountAlRow'); if(alRow) { const showAl = alHasValue && discountAl !== 0; alRow.hidden = !showAl; alRow.style.display = showAl ? 'flex' : 'none'; }
    const accRow=$('discountAccRow'); if(accRow) { const showAcc = accHasValue && discountAcc !== 0; accRow.hidden = !showAcc; accRow.style.display = showAcc ? 'flex' : 'none'; }
    set('subtotal',money(subtotal));set('discountAl',money(discountAl));set('discountAcc',money(discountAcc));set('vatRate',vatRate);
    const debtRow=$('oldDebtRow');if(debtRow){const showDebt=oldDebtEnabled&&oldDebt!==0;debtRow.hidden=!showDebt;debtRow.style.display=showDebt?'flex':'none';}set('oldDebt',money(oldDebt));const dl=debtRow&&debtRow.querySelector('span');if(dl)dl.textContent=oldDebt<0?'Công nợ (Hải Hà Hưng nợ khách)':'Công nợ cũ';
    const vatRow=$('vatRow');if(vatRow)vatRow.style.display=p.vatEnabled===true?'':'none';
    const shipRow=$('shippingRow');if(shipRow){const showShip=shippingEnabled&&shipping>0;shipRow.hidden=!showShip;shipRow.style.display=showShip?'flex':'none';}set('shippingAmount',money(shipping));
    set('vatAmount',money(vat));set('grandTotal',money(grand));set('amountWords',numberWords(Math.round(grand)));
  }
  $('printBtn').addEventListener('click',()=>window.print());
  // Tải PDF / ảnh để gửi khách (html2canvas + jsPDF nạp ở in-bao-gia/index.html).
  $('exportBtn').addEventListener('click',async()=>{
    const b=$('exportBtn'),type=$('exportType').value,name=($('quoteCode').textContent||'bao-gia').trim();
    if(!window.html2canvas||(type==='pdf'&&!window.jspdf)){alert('Chưa tải được thư viện xuất tệp, hãy kiểm tra mạng rồi thử lại.');return;}
    b.disabled=true;const old=b.textContent;b.textContent='Đang xuất…';
    try{
      const c=await html2canvas(document.querySelector('.paper'),{scale:2,backgroundColor:'#fff',useCORS:true,onclone:d=>d.querySelectorAll('img').forEach(i=>{const k=(i.getAttribute('src')||'').split('/').pop();if(window.HHH_IMG&&HHH_IMG[k])i.src=HHH_IMG[k]})});
      if(type==='png'){const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download=name+'.png';a.click();}
      else{
        const pdf=new jspdf.jsPDF('p','mm','a4'),W=210,H=297,ph=Math.floor(c.width*H/W);
        for(let y=0,i=0;y<c.height;y+=ph,i++){ // cắt theo từng trang A4
          const part=document.createElement('canvas');part.width=c.width;part.height=Math.min(ph,c.height-y);
          part.getContext('2d').drawImage(c,0,y,c.width,part.height,0,0,c.width,part.height);
          if(i)pdf.addPage();pdf.addImage(part.toDataURL('image/jpeg',0.95),'JPEG',0,0,W,part.height*W/c.width);
        }
        pdf.save(name+'.pdf');
      }
    }catch(e){console.error(e);alert('Xuất tệp lỗi: '+e.message);}
    b.disabled=false;b.textContent=old;
  });
  $('backBtn').addEventListener('click',()=>{
    // Trang in thường mở bằng tab mới nên không có lịch sử để quay lại.
    if(window.history.length>1){history.back();return;}
    window.close();
    setTimeout(()=>{ if(document.referrer) location.href=document.referrer; else location.href='../../index.html'; },200);
  });
  window.addEventListener('load',init);
})();