const typeEl = document.getElementById('type');
const fieldsEl = document.getElementById('dynamic-fields');
const generateBtn = document.getElementById('generateBtn');
const preview = document.getElementById('qrPreview');
const pngBtn = document.getElementById('downloadPngBtn');
const svgBtn = document.getElementById('downloadSvgBtn');
const pdfBtn = document.getElementById('downloadPdfBtn');
const sizeEl = document.getElementById('size');
const colorEl = document.getElementById('color');
const bgColorEl = document.getElementById('bgColor');
const marginEl = document.getElementById('margin');
const errorLevelEl = document.getElementById('errorLevel');
const frameStyleEl = document.getElementById('frameStyle');
const logoInput = document.getElementById('logoInput');
const transparentBg = document.getElementById('transparentBg');

let currentCanvas = null;
let currentSvg = '';
let logoData = null;

const fieldTemplates = {
  url: `<label for="urlInput">Website URL</label><input id="urlInput" type="url" placeholder="https://example.com" value="https://example.com" />`,
  text: `<label for="textInput">Text</label><textarea id="textInput" placeholder="Enter text to encode">Hello from QRLaunch!</textarea>`,
  email: `<label for="emailInput">Email address</label><input id="emailInput" type="email" placeholder="name@example.com" /><label for="subjectInput">Subject</label><input id="subjectInput" placeholder="Hello" /><label for="bodyInput">Message</label><textarea id="bodyInput" placeholder="Optional message"></textarea>`,
  phone: `<label for="phoneInput">Phone number</label><input id="phoneInput" type="tel" placeholder="+15551234567" />`,
  sms: `<label for="smsPhoneInput">Phone number</label><input id="smsPhoneInput" type="tel" placeholder="+15551234567" /><label for="smsTextInput">Message</label><textarea id="smsTextInput" placeholder="Message text"></textarea>`,
  whatsapp: `<label for="waPhoneInput">WhatsApp phone number</label><input id="waPhoneInput" type="tel" placeholder="15551234567" /><label for="waTextInput">Message</label><textarea id="waTextInput" placeholder="Hi, I found you through your QR code"></textarea>`,
  wifi: `<label for="ssidInput">Wi-Fi network name</label><input id="ssidInput" placeholder="My WiFi" /><label for="wifiPasswordInput">Password</label><input id="wifiPasswordInput" placeholder="Wi-Fi password" /><label for="wifiSecurityInput">Security type</label><select id="wifiSecurityInput"><option value="WPA">WPA/WPA2</option><option value="WEP">WEP</option><option value="nopass">No password</option></select><label><input id="wifiHiddenInput" type="checkbox" /> Hidden network</label>`,
  vcard: `<div class="options-grid"><div><label for="firstNameInput">First name</label><input id="firstNameInput" placeholder="Jane" /></div><div><label for="lastNameInput">Last name</label><input id="lastNameInput" placeholder="Smith" /></div></div><label for="orgInput">Company</label><input id="orgInput" placeholder="Acme Co" /><label for="vPhoneInput">Phone</label><input id="vPhoneInput" placeholder="+15551234567" /><label for="vEmailInput">Email</label><input id="vEmailInput" placeholder="jane@example.com" /><label for="vUrlInput">Website</label><input id="vUrlInput" placeholder="https://example.com" />`,
  location: `<div class="options-grid"><div><label for="latInput">Latitude</label><input id="latInput" placeholder="40.7128" /></div><div><label for="lngInput">Longitude</label><input id="lngInput" placeholder="-74.0060" /></div></div><label for="placeInput">Place name, optional</label><input id="placeInput" placeholder="My Store" />`,
  calendar: `<label for="eventTitleInput">Event title</label><input id="eventTitleInput" placeholder="Grand Opening" /><div class="options-grid"><div><label for="startInput">Start</label><input id="startInput" type="datetime-local" /></div><div><label for="endInput">End</label><input id="endInput" type="datetime-local" /></div></div><label for="eventLocationInput">Location</label><input id="eventLocationInput" placeholder="123 Main St" /><label for="eventDescriptionInput">Description</label><textarea id="eventDescriptionInput" placeholder="Event details"></textarea>`
};

function renderFields(){ fieldsEl.innerHTML = fieldTemplates[typeEl.value]; }
function escWifi(value){ return String(value).replace(/[\\;,:"]/g, '\\$&'); }
function dateToICS(value){ return value ? value.replace(/[-:]/g,'').replace('T','') + '00' : ''; }
function getQrValue(){
  const type = typeEl.value;
  if(type === 'url') return document.getElementById('urlInput').value.trim();
  if(type === 'text') return document.getElementById('textInput').value.trim();
  if(type === 'email') {
    const email = document.getElementById('emailInput').value.trim();
    const subject = encodeURIComponent(document.getElementById('subjectInput').value.trim());
    const body = encodeURIComponent(document.getElementById('bodyInput').value.trim());
    const qs = [subject && `subject=${subject}`, body && `body=${body}`].filter(Boolean).join('&');
    return `mailto:${email}${qs ? `?${qs}` : ''}`;
  }
  if(type === 'phone') return `tel:${document.getElementById('phoneInput').value.trim()}`;
  if(type === 'sms') {
    const phone = document.getElementById('smsPhoneInput').value.trim();
    const body = encodeURIComponent(document.getElementById('smsTextInput').value.trim());
    return `sms:${phone}${body ? `?body=${body}` : ''}`;
  }
  if(type === 'whatsapp') {
    const phone = document.getElementById('waPhoneInput').value.replace(/[^0-9]/g,'');
    const text = encodeURIComponent(document.getElementById('waTextInput').value.trim());
    return `https://wa.me/${phone}${text ? `?text=${text}` : ''}`;
  }
  if(type === 'wifi') {
    const ssid = escWifi(document.getElementById('ssidInput').value.trim());
    const pass = escWifi(document.getElementById('wifiPasswordInput').value.trim());
    const security = document.getElementById('wifiSecurityInput').value;
    const hidden = document.getElementById('wifiHiddenInput').checked ? 'true' : 'false';
    return `WIFI:T:${security};S:${ssid};P:${pass};H:${hidden};;`;
  }
  if(type === 'vcard') {
    const fn = document.getElementById('firstNameInput').value.trim();
    const ln = document.getElementById('lastNameInput').value.trim();
    return `BEGIN:VCARD\nVERSION:3.0\nN:${ln};${fn};;;\nFN:${fn} ${ln}\nORG:${document.getElementById('orgInput').value.trim()}\nTEL:${document.getElementById('vPhoneInput').value.trim()}\nEMAIL:${document.getElementById('vEmailInput').value.trim()}\nURL:${document.getElementById('vUrlInput').value.trim()}\nEND:VCARD`;
  }
  if(type === 'location') {
    const lat = document.getElementById('latInput').value.trim();
    const lng = document.getElementById('lngInput').value.trim();
    const place = encodeURIComponent(document.getElementById('placeInput').value.trim());
    return `geo:${lat},${lng}${place ? `?q=${lat},${lng}(${place})` : ''}`;
  }
  if(type === 'calendar') {
    return `BEGIN:VEVENT\nSUMMARY:${document.getElementById('eventTitleInput').value.trim()}\nDTSTART:${dateToICS(document.getElementById('startInput').value)}\nDTEND:${dateToICS(document.getElementById('endInput').value)}\nLOCATION:${document.getElementById('eventLocationInput').value.trim()}\nDESCRIPTION:${document.getElementById('eventDescriptionInput').value.trim()}\nEND:VEVENT`;
  }
}
function drawFrame(canvas){
  const style = frameStyleEl.value;
  if(style === 'none') return canvas;
  const label = {scan:'SCAN ME', menu:'VIEW MENU', contact:'SAVE CONTACT'}[style] || 'SCAN ME';
  const framed = document.createElement('canvas');
  const pad = 34;
  framed.width = canvas.width + 40;
  framed.height = canvas.height + 90;
  const ctx = framed.getContext('2d');
  ctx.fillStyle = transparentBg.checked ? 'rgba(255,255,255,0)' : bgColorEl.value;
  ctx.fillRect(0,0,framed.width,framed.height);
  ctx.strokeStyle = colorEl.value;
  ctx.lineWidth = 8;
  ctx.roundRect(8,8,framed.width-16,framed.height-16,24);
  ctx.stroke();
  ctx.drawImage(canvas,20,pad);
  ctx.fillStyle = colorEl.value;
  ctx.font = 'bold 32px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(label, framed.width/2, framed.height-28);
  return framed;
}
function addLogo(canvas){
  return new Promise(resolve => {
    if(!logoData) return resolve(canvas);
    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext('2d');
      const box = canvas.width * 0.22;
      const x = (canvas.width - box)/2, y = (canvas.height - box)/2;
      ctx.fillStyle = bgColorEl.value;
      ctx.fillRect(x-8,y-8,box+16,box+16);
      ctx.drawImage(img,x,y,box,box);
      resolve(canvas);
    };
    img.src = logoData;
  });
}
async function generateQr(){
  const value = getQrValue();
  if(!value){ alert('Please enter information for your QR code.'); return; }
  preview.innerHTML = '';
  let canvas = document.createElement('canvas');
  const size = Number(sizeEl.value);
  const bg = transparentBg.checked ? '#00000000' : bgColorEl.value;
  await QRCode.toCanvas(canvas, value, { width: size, margin: Number(marginEl.value), errorCorrectionLevel: errorLevelEl.value, color: { dark: colorEl.value, light: bg } });
  canvas = await addLogo(canvas);
  canvas = drawFrame(canvas);
  preview.appendChild(canvas);
  currentCanvas = canvas;
  currentSvg = await QRCode.toString(value, { type:'svg', width:size, margin:Number(marginEl.value), errorCorrectionLevel:errorLevelEl.value, color:{ dark: colorEl.value, light: bg }});
  pngBtn.href = canvas.toDataURL('image/png');
  const svgBlob = new Blob([currentSvg], {type:'image/svg+xml'});
  svgBtn.href = URL.createObjectURL(svgBlob);
  const pdf = new jspdf.jsPDF({orientation:'portrait', unit:'pt', format:[canvas.width + 80, canvas.height + 80]});
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 40, 40, canvas.width, canvas.height);
  pdfBtn.href = pdf.output('bloburl');
  [pngBtn, svgBtn, pdfBtn].forEach(b => b.classList.remove('disabled'));
}
logoInput?.addEventListener('change', e => {
  const file = e.target.files[0];
  if(!file) { logoData = null; return; }
  const reader = new FileReader();
  reader.onload = () => { logoData = reader.result; generateQr(); };
  reader.readAsDataURL(file);
});
['change','input'].forEach(evt => {
  [typeEl,sizeEl,colorEl,bgColorEl,marginEl,errorLevelEl,frameStyleEl,transparentBg].forEach(el => el?.addEventListener(evt, () => { if(el === typeEl) renderFields(); generateQr(); }));
});
generateBtn?.addEventListener('click', generateQr);
renderFields();
generateQr();

const bulkBtn = document.getElementById('bulkBtn');
bulkBtn?.addEventListener('click', async () => {
  const bulkResult = document.getElementById('bulkResult');
  let lines = document.getElementById('bulkText').value.split(/\n/).map(x=>x.trim()).filter(Boolean);
  const csv = document.getElementById('csvInput').files[0];
  if(csv){
    const text = await csv.text();
    const rows = text.split(/\r?\n/).map(r=>r.split(',').map(c=>c.trim()));
    const header = rows.shift();
    const idx = header.findIndex(h => h.toLowerCase() === 'value');
    lines = rows.map(r => r[idx >= 0 ? idx : 0]).filter(Boolean);
  }
  if(!lines.length){ alert('Add values or upload a CSV first.'); return; }
  const zip = new JSZip();
  bulkResult.innerHTML = `Generating ${lines.length} QR codes...`;
  for(let i=0;i<lines.length;i++){
    const dataUrl = await QRCode.toDataURL(lines[i], {width:512, margin:2, errorCorrectionLevel:'M'});
    zip.file(`qr-${i+1}.png`, dataUrl.split(',')[1], {base64:true});
  }
  const blob = await zip.generateAsync({type:'blob'});
  const url = URL.createObjectURL(blob);
  bulkResult.innerHTML = `<a class="download" href="${url}" download="bulk-qr-codes.zip">Download ${lines.length} QR codes ZIP</a>`;
});
