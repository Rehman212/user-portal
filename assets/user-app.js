
const PORTAL_STATUS = [
  "Request received",
  "Under review",
  "Client contacted",
  "Quote sent",
  "Quote accepted",
  "Inspection scheduled",
  "Inspection completed",
  "Energy label registered",
  "Completed"
];

const STATUS_CLASS = {
  "Request received":"received",
  "Under review":"review",
  "Client contacted":"contacted",
  "Quote sent":"quote",
  "Quote accepted":"accepted",
  "Inspection scheduled":"scheduled",
  "Inspection completed":"inspected",
  "Energy label registered":"registered",
  "Completed":"completed"
};


const ApiState = {
  enabled:false,
  role:null,
  user:null,
  requests:null,
  invoices:null,
  partners:null,
  registrationRequests:null,
  branding:null
};

function apiBaseUrl(){
  return (window.PORTAL_CONFIG?.API_BASE_URL || "").replace(/\/$/, "");
}
function shouldUseApi(){
  const base = apiBaseUrl();
  return Boolean(base) && !(window.PORTAL_CONFIG?.DEMO_STORAGE === true && base.includes("yourdomain.com"));
}
function authKey(){ return "els_auth_token_" + apiBaseUrl(); }
function getToken(){ return localStorage.getItem(authKey()) || ""; }
function setToken(token){ localStorage.setItem(authKey(), token); }
function clearToken(){ localStorage.removeItem(authKey()); }

async function apiFetch(path, options={}){
  const headers = options.headers ? {...options.headers} : {};
  if(!(options.body instanceof FormData)) headers["Content-Type"] = headers["Content-Type"] || "application/json";
  const token = getToken();
  if(token) headers.Authorization = "Bearer " + token;
  const res = await fetch(apiBaseUrl() + path, {...options, headers});
  const data = await res.json().catch(()=>({success:false,message:"Invalid API response"}));
  if(!res.ok || data.success === false){
    if(res.status === 401) clearToken();
    throw new Error(data.message || "API request failed");
  }
  return data;
}

function injectLoginStyles(){
  if(document.getElementById("apiLoginStyles")) return;
  const style = document.createElement("style");
  style.id = "apiLoginStyles";
  style.textContent = `
    .api-login-backdrop{position:fixed;inset:0;background:rgba(15,23,42,.72);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px}
    .api-login-card{width:min(460px,100%);background:#fff;border-radius:24px;padding:28px;box-shadow:0 30px 80px rgba(0,0,0,.35)}
    .api-login-card h2{margin:0 0 6px;color:#102418}.api-login-card p{margin:0 0 18px;color:#64748b}.api-login-card label{display:block;font-size:13px;font-weight:700;margin:12px 0 6px;color:#334155}.api-login-card input{width:100%;box-sizing:border-box;border:1px solid #dbe3ed;border-radius:12px;padding:13px 14px;font-size:15px}.api-login-error{color:#b91c1c;background:#fee2e2;border-radius:12px;padding:10px 12px;margin-top:12px;display:none}.api-mode-pill{position:fixed;right:18px;bottom:18px;z-index:80;background:#0f172a;color:#fff;border-radius:999px;padding:10px 14px;font-size:12px;box-shadow:0 12px 34px rgba(15,23,42,.25)}
  `;
  document.head.appendChild(style);
}

function showLogin(expectedRole){
  injectLoginStyles();
  return new Promise(resolve=>{
    const roleLabel = expectedRole === "admin" ? "Admin Portal" : "Partner Portal";
    const old = document.getElementById("apiLoginBackdrop");
    if(old) old.remove();
    const div = document.createElement("div");
    div.className = "api-login-backdrop";
    div.id = "apiLoginBackdrop";
    div.innerHTML = `
      <form class="api-login-card" id="apiLoginForm">
        <h2>${roleLabel} Login</h2>
        <p>Login with the account stored in your API database.</p>
        <label>Email address</label>
        <input name="email" type="email" required autocomplete="username" placeholder="email@example.com" />
        <label>Password</label>
        <input name="password" type="password" required autocomplete="current-password" placeholder="Password" />
        <button class="btn" type="submit" style="width:100%;margin-top:18px">Login</button>
        ${expectedRole === "partner" ? `<button class="btn secondary" type="button" id="openAccessRequest" style="width:100%;margin-top:10px">Request Partner Access</button>` : ""}
        <div class="api-login-error" id="apiLoginError"></div>
        <p style="font-size:12px;margin-top:14px">Demo default after SQL import: admin@example.com or partners@greenkey.nl / ChangeMe123!</p>
      </form>`;
    document.body.appendChild(div);
    div.querySelector("#openAccessRequest")?.addEventListener("click", ()=>{
      div.innerHTML = `
        <form class="api-login-card" id="accessRequestForm">
          <h2>Request Partner Access</h2>
          <p>Send your company details. Admin will approve and create your login account.</p>
          <label>Company name</label><input name="company" required placeholder="Company B.V." />
          <label>Contact person</label><input name="contact" required placeholder="Full name" />
          <label>Email address</label><input name="email" type="email" required placeholder="partner@example.nl" />
          <label>Phone number</label><input name="phone" required placeholder="+31..." />
          <label>Company type</label><input name="companyType" placeholder="Real estate agency" />
          <label>Preferred portal color</label><input name="preferredColor" type="color" value="#1f7a4c" />
          <label>Billing info / notes</label><input name="billing" placeholder="Billing address, VAT, notes" />
          <button class="btn" type="submit" style="width:100%;margin-top:18px">Send Access Request</button>
          <button class="btn secondary" type="button" id="backToLogin" style="width:100%;margin-top:10px">Back to Login</button>
          <div class="api-login-error" id="apiLoginError"></div>
        </form>`;
      div.querySelector("#backToLogin")?.addEventListener("click", ()=>{ div.remove(); showLogin(expectedRole).then(resolve); });
      div.querySelector("#accessRequestForm").addEventListener("submit", async e=>{
        e.preventDefault();
        const err = div.querySelector("#apiLoginError");
        err.style.display = "none";
        const fd = new FormData(e.currentTarget);
        try{
          await apiSendRegistration({company:fd.get("company"), contact:fd.get("contact"), email:fd.get("email"), phone:fd.get("phone"), companyType:fd.get("companyType") || "Other business partner", preferredColor:fd.get("preferredColor"), billing:fd.get("billing") || ""});
          div.innerHTML = `<div class="api-login-card"><h2>Request Sent</h2><p>Your registration request has been sent. Admin will review it and email your login details after approval.</p><button class="btn" type="button" id="backAfterRequest" style="width:100%;margin-top:18px">Back to Login</button></div>`;
          div.querySelector("#backAfterRequest")?.addEventListener("click", ()=>{ div.remove(); showLogin(expectedRole).then(resolve); });
        }catch(ex){ err.textContent = ex.message; err.style.display = "block"; }
      });
    });
    div.querySelector("form").addEventListener("submit", async e=>{
      e.preventDefault();
      const err = div.querySelector("#apiLoginError");
      err.style.display = "none";
      try{
        const fd = new FormData(e.currentTarget);
        const data = await apiFetch("/auth/login", {method:"POST", body:JSON.stringify({email:fd.get("email"), password:fd.get("password")})});
        if(expectedRole === "admin" && data.user.role !== "admin") throw new Error("Please login with an admin account.");
        if(expectedRole === "partner" && data.user.role !== "partner") throw new Error("Please login with a partner account.");
        setToken(data.token);
        ApiState.user = data.user;
        div.remove();
        resolve(data.user);
      }catch(ex){
        err.textContent = ex.message;
        err.style.display = "block";
      }
    });
  });
}

async function preparePortal(expectedRole){
  ApiState.role = expectedRole;
  ApiState.enabled = shouldUseApi();
  if(!ApiState.enabled){
    showApiMode("Demo mode: browser storage only");
    return;
  }
  showApiMode("Live API mode");
  try{
    const me = await apiFetch("/auth/me");
    ApiState.user = me.user;
    if(expectedRole === "admin" && me.user.role !== "admin") throw new Error("Admin login required.");
    if(expectedRole === "partner" && me.user.role !== "partner") throw new Error("Partner login required.");
  }catch(e){
    clearToken();
    await showLogin(expectedRole);
  }
  await loadApiData(expectedRole);
  updateLoggedInUser();
}

function showApiMode(text){
  let el = document.getElementById("apiModePill");
  if(!el){
    el = document.createElement("div");
    el.id = "apiModePill";
    el.className = "api-mode-pill";
    document.body.appendChild(el);
  }
  el.textContent = text;
}

function updateLoggedInUser(){
  const pill = document.querySelector(".user-pill");
  if(pill && ApiState.user){
    const initials = (ApiState.user.name || ApiState.user.email || "U").split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase();
    pill.innerHTML = `<span class="avatar">${initials}</span>${ApiState.user.name || ApiState.user.email}`;
  }
}

async function loadApiData(role){
  const common = [apiFetch("/requests"), apiFetch("/invoices"), apiFetch("/branding")];
  if(role === "admin"){
    const [req, inv, brand, partners, regs] = await Promise.all([...common, apiFetch("/partners"), apiFetch("/registration-requests")]);
    ApiState.requests = req.requests || [];
    ApiState.invoices = inv.invoices || [];
    ApiState.branding = brand.branding || {};
    ApiState.partners = partners.partners || [];
    ApiState.registrationRequests = regs.registrationRequests || [];
  } else {
    const [req, inv, brand] = await Promise.all(common);
    ApiState.requests = req.requests || [];
    ApiState.invoices = inv.invoices || [];
    ApiState.branding = brand.branding || {};
  }
}

async function refreshApiData(){
  if(!ApiState.enabled) return;
  await loadApiData(ApiState.role);
}

async function apiSubmitRequest(form){
  const body = new FormData(form);
  const data = await apiFetch("/requests", {method:"POST", body});
  ApiState.requests.unshift(data.request);
  return data.request;
}

async function apiUpdateRequest(id, payload){
  const data = await apiFetch(`/requests/${encodeURIComponent(id)}/status`, {method:"PUT", body:JSON.stringify(payload)});
  const index = ApiState.requests.findIndex(r=>r.id === id);
  if(index >= 0) ApiState.requests[index] = data.request;
  return data.request;
}

async function apiSendRegistration(payload){
  return apiFetch("/registration-requests", {method:"POST", body:JSON.stringify(payload)});
}

async function apiApproveRegistration(id){
  const data = await apiFetch(`/registration-requests/${encodeURIComponent(id)}/approve`, {method:"POST", body:JSON.stringify({})});
  await refreshApiData();
  return data;
}

async function apiSaveBranding(companyKey, payload){
  const data = await apiFetch(`/branding/${encodeURIComponent(companyKey)}`, {method:"PUT", body:JSON.stringify(payload)});
  ApiState.branding = data.branding || ApiState.branding;
  return data;
}

const seedRequests = [
  {
    id:"ELS-2026-1048",
    client:"Sophie de Vries",
    phone:"+31 6 1023 4455",
    email:"sophie@example.nl",
    postcode:"1017 AB",
    house:"24",
    addition:"B",
    city:"Amsterdam",
    address:"Keizersgracht 24-B, Amsterdam",
    propertyType:"Apartment",
    year:"1998",
    purpose:"Sale",
    urgent:"No",
    notes:"Client prefers morning calls. Floor plan uploaded.",
    partner:"GreenKey Makelaars",
    advisor:"M. Janssen",
    submitted:"2026-06-28",
    status:"Inspection scheduled",
    inspection:"2026-07-05 10:30",
    registered:"",
    docs:["floor-plan.pdf","hr-glass-invoice.pdf"],
    statusHistory:[
      ["Request received","2026-06-28"],
      ["Under review","2026-06-29"],
      ["Client contacted","2026-06-30"],
      ["Quote sent","2026-06-30"],
      ["Quote accepted","2026-07-01"],
      ["Inspection scheduled","2026-07-02"]
    ],
    adminNotes:"Quote accepted. Inspection confirmed with client."
  },
  {
    id:"ELS-2026-1041",
    client:"Daan Peters",
    phone:"+31 6 7788 2211",
    email:"daan@example.nl",
    postcode:"3011 CD",
    house:"18",
    addition:"",
    city:"Rotterdam",
    address:"Coolsingel 18, Rotterdam",
    propertyType:"Terraced house",
    year:"1972",
    purpose:"Mortgage",
    urgent:"Yes",
    notes:"Urgent mortgage case. Construction drawings available.",
    partner:"VvE Plus",
    advisor:"A. Bakker",
    submitted:"2026-06-25",
    status:"Quote sent",
    inspection:"",
    registered:"",
    docs:["construction-drawings.pdf","boiler-documentation.pdf"],
    statusHistory:[
      ["Request received","2026-06-25"],
      ["Under review","2026-06-25"],
      ["Client contacted","2026-06-26"],
      ["Quote sent","2026-06-27"]
    ],
    adminNotes:"Waiting for partner approval."
  },
  {
    id:"ELS-2026-1035",
    client:"Noor van Leeuwen",
    phone:"+31 6 3333 9012",
    email:"noor@example.nl",
    postcode:"5611 EF",
    house:"7",
    addition:"",
    city:"Eindhoven",
    address:"Vestdijk 7, Eindhoven",
    propertyType:"Detached house",
    year:"2012",
    purpose:"Rental",
    urgent:"No",
    notes:"Solar panel documentation uploaded.",
    partner:"HomeTrust Beheer",
    advisor:"R. Smit",
    submitted:"2026-06-20",
    status:"Completed",
    inspection:"2026-06-23 13:00",
    registered:"2026-06-24",
    docs:["solar-panels.pdf","heat-pump.pdf","insulation-invoice.pdf"],
    statusHistory:[
      ["Request received","2026-06-20"],
      ["Under review","2026-06-20"],
      ["Client contacted","2026-06-21"],
      ["Quote sent","2026-06-21"],
      ["Quote accepted","2026-06-22"],
      ["Inspection scheduled","2026-06-22"],
      ["Inspection completed","2026-06-23"],
      ["Energy label registered","2026-06-24"],
      ["Completed","2026-06-24"]
    ],
    adminNotes:"Energy label registered and sent to partner."
  },
  {
    id:"ELS-2026-1029",
    client:"Mila Bos",
    phone:"+31 6 5555 6789",
    email:"mila@example.nl",
    postcode:"3512 GH",
    house:"5",
    addition:"A",
    city:"Utrecht",
    address:"Oudegracht 5-A, Utrecht",
    propertyType:"Maisonette",
    year:"1984",
    purpose:"Sale",
    urgent:"No",
    notes:"Partner asked to confirm billing details.",
    partner:"GreenKey Makelaars",
    advisor:"T. Visser",
    submitted:"2026-06-17",
    status:"Energy label registered",
    inspection:"2026-06-21 09:15",
    registered:"2026-06-22",
    docs:["floor-plan.pdf"],
    statusHistory:[
      ["Request received","2026-06-17"],
      ["Under review","2026-06-18"],
      ["Client contacted","2026-06-18"],
      ["Quote sent","2026-06-19"],
      ["Quote accepted","2026-06-19"],
      ["Inspection scheduled","2026-06-20"],
      ["Inspection completed","2026-06-21"],
      ["Energy label registered","2026-06-22"]
    ],
    adminNotes:"Final completion email scheduled."
  }
];

const seedInvoices = [
  {id:"INV-2026-2291", request:"ELS-2026-1035", client:"Noor van Leeuwen", date:"2026-06-24", amount:"€ 289.00", status:"Paid"},
  {id:"INV-2026-2284", request:"ELS-2026-1029", client:"Mila Bos", date:"2026-06-22", amount:"€ 249.00", status:"Awaiting payment"},
  {id:"INV-2026-2272", request:"ELS-2026-1018", client:"Lucas Meijer", date:"2026-06-12", amount:"€ 315.00", status:"Paid"}
];

const seedPartners = [
  {company:"GreenKey Makelaars", contact:"Emma Vermeer", email:"partners@greenkey.nl", phone:"+31 20 444 1212", active:12, completed:28, pricing:"Standard"},
  {company:"VvE Plus", contact:"Bas Kok", email:"orders@vveplus.nl", phone:"+31 10 900 3030", active:5, completed:11, pricing:"Custom"},
  {company:"HomeTrust Beheer", contact:"Lara Willems", email:"info@hometrust.nl", phone:"+31 40 191 6677", active:8, completed:19, pricing:"Standard"}
];

function getRequests(){
  if(ApiState.enabled) return ApiState.requests || [];
  const stored = localStorage.getItem("els_requests");
  if(stored) return JSON.parse(stored);
  localStorage.setItem("els_requests", JSON.stringify(seedRequests));
  return seedRequests;
}
function saveRequests(items){ if(!ApiState.enabled) localStorage.setItem("els_requests", JSON.stringify(items)); }
function getInvoices(){
  if(ApiState.enabled) return ApiState.invoices || [];
  const stored = localStorage.getItem("els_invoices");
  if(stored) return JSON.parse(stored);
  localStorage.setItem("els_invoices", JSON.stringify(seedInvoices));
  return seedInvoices;
}
function getPartners(){
  if(ApiState.enabled) return ApiState.partners || [];
  const stored = localStorage.getItem("els_partners");
  if(stored) return JSON.parse(stored);
  localStorage.setItem("els_partners", JSON.stringify(seedPartners));
  return seedPartners;
}
function savePartners(items){ if(!ApiState.enabled) localStorage.setItem("els_partners", JSON.stringify(items)); }
function getRegistrationRequests(){
  if(ApiState.enabled) return ApiState.registrationRequests || [];
  const stored = localStorage.getItem("els_registration_requests");
  if(stored) return JSON.parse(stored);
  const seed = [{
    id:"REG-2026-001",
    company:"NovaWonen Makelaars",
    contact:"Jeroen Vos",
    email:"jeroen@novawonen.nl",
    phone:"+31 6 4444 2200",
    companyType:"Real estate agency",
    preferredColor:"#1f7a4c",
    billing:"Nieuwezijds Voorburgwal 11, Amsterdam. VAT available after approval.",
    submitted:new Date().toISOString().slice(0,10),
    status:"Pending"
  }];
  localStorage.setItem("els_registration_requests", JSON.stringify(seed));
  return seed;
}
function saveRegistrationRequests(items){ if(!ApiState.enabled) localStorage.setItem("els_registration_requests", JSON.stringify(items)); }
function getBranding(){
  if(ApiState.enabled) return ApiState.branding || {};
  const stored = localStorage.getItem("els_branding");
  if(stored) return JSON.parse(stored);
  const defaults = {
    "GreenKey Makelaars": {brandName:"GreenKey Makelaars", brandInitials:"GK", logoUrl:"", primaryColor:"#1f7a4c", secondaryColor:"#49a078", softColor:"#e7f5ee", sidebarColor:"#102418"}
  };
  localStorage.setItem("els_branding", JSON.stringify(defaults));
  return defaults;
}
function saveBranding(items){ if(!ApiState.enabled) localStorage.setItem("els_branding", JSON.stringify(items)); else ApiState.branding = items; }
function fmtDate(value){
  if(!value) return "Not set";
  const date = new Date(value.replace(" ","T"));
  if(isNaN(date)) return value;
  return date.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"});
}
function statusBadge(status){
  return `<span class="status ${STATUS_CLASS[status] || "received"}">${status}</span>`;
}
function toast(message){
  const el = document.querySelector("#toast");
  if(!el) return;
  el.textContent = message;
  el.classList.add("active");
  setTimeout(()=>el.classList.remove("active"), 3200);
}
function activateSection(name){
  document.querySelectorAll(".section").forEach(s=>s.classList.remove("active"));
  document.querySelectorAll(`[data-section="${name}"]`).forEach(s=>s.classList.add("active"));
  document.querySelectorAll("[data-nav]").forEach(btn=>btn.classList.toggle("active", btn.dataset.nav===name));
}
function setupNavigation(){
  document.querySelectorAll("[data-nav]").forEach(btn=>{
    btn.addEventListener("click",()=>activateSection(btn.dataset.nav));
  });
}

function renderUserStats(){
  const items = getRequests();
  const active = items.filter(x=>x.status !== "Completed").length;
  const completed = items.filter(x=>x.status === "Completed").length;
  const quotes = items.filter(x=>x.status === "Quote sent").length;
  const urgent = items.filter(x=>x.urgent === "Yes" && x.status !== "Completed").length;
  const targets = {
    activeRequests:active,
    completedRequests:completed,
    awaitingQuotes:quotes,
    urgentRequests:urgent
  };
  Object.entries(targets).forEach(([id,val])=>{
    const el = document.getElementById(id);
    if(el) el.textContent = val;
  });
}

function requestRow(r, admin=false){
  return `<tr>
    <td><strong>${r.id}</strong><br><span style="color:var(--muted);font-size:12px">${r.partner}</span></td>
    <td>${r.client}<br><span style="color:var(--muted);font-size:12px">${r.email}</span></td>
    <td>${r.address}</td>
    <td>${fmtDate(r.submitted)}</td>
    <td>${r.propertyType}</td>
    <td>${statusBadge(r.status)}</td>
    <td>${admin ? `<button class="btn secondary" data-admin-open="${r.id}">Manage</button>` : `<button class="btn secondary" data-open="${r.id}">View</button>`}</td>
  </tr>`;
}

function renderUserRequests(){
  const table = document.querySelector("#requestRows");
  if(!table) return;
  const q = (document.querySelector("#requestSearch")?.value || "").toLowerCase();
  const status = document.querySelector("#requestStatusFilter")?.value || "";
  const items = getRequests().filter(r=>{
    const text = `${r.id} ${r.client} ${r.address} ${r.status} ${r.propertyType}`.toLowerCase();
    return text.includes(q) && (!status || r.status === status);
  });
  table.innerHTML = items.map(r=>requestRow(r,false)).join("") || `<tr><td colspan="7">No requests found.</td></tr>`;
  document.querySelectorAll("[data-open]").forEach(btn=>btn.addEventListener("click",()=>openRequestModal(btn.dataset.open,false)));
  renderRecentRequests();
}
function renderRecentRequests(){
  const el = document.querySelector("#recentRequests");
  if(!el) return;
  const items = getRequests().slice(0,4);
  el.innerHTML = items.map(r=>`
    <div class="notice">
      <span class="dot"></span>
      <div>
        <strong>${r.client} - ${r.propertyType}</strong>
        <span>${r.address}</span>
        <span>${statusBadge(r.status)}</span>
      </div>
    </div>
  `).join("");
}

function renderStatusOptions(selector){
  const el = document.querySelector(selector);
  if(!el) return;
  el.innerHTML = `<option value="">All statuses</option>` + PORTAL_STATUS.map(s=>`<option value="${s}">${s}</option>`).join("");
}

function currentStatusIndex(request){
  const index = PORTAL_STATUS.indexOf(request.status);
  return index === -1 ? 0 : index;
}
function statusStepper(request){
  const idx = currentStatusIndex(request);
  return `<div class="stepper">
    ${PORTAL_STATUS.map((s,i)=>`
      <div class="step ${i <= idx ? "done":""}">
        <div class="step-dot">${i < idx ? "✓" : i + 1}</div>
        <div>
          <h4>${s}</h4>
          <p>${(request.statusHistory || []).find(x=>x[0]===s)?.[1] ? fmtDate((request.statusHistory || []).find(x=>x[0]===s)[1]) : "Pending"}</p>
        </div>
      </div>
    `).join("")}
  </div>`;
}
function openRequestModal(id, admin=false){
  const r = getRequests().find(x=>x.id===id);
  if(!r) return;
  const backdrop = document.querySelector("#modalBackdrop");
  const title = document.querySelector("#modalTitle");
  const subtitle = document.querySelector("#modalSubtitle");
  const body = document.querySelector("#modalBody");
  if(!backdrop || !title || !subtitle || !body) return;
  title.innerHTML = `<span>${r.id} - ${r.client}</span><span class="inspection-pill">Inspection: ${r.inspection || "Not scheduled"}</span>`;
  subtitle.innerHTML = `${r.address} · ${statusBadge(r.status)}`;
  body.innerHTML = `
    <div class="two-col">
      <div>
        <div class="section-head">
          <div>
            <h3 class="request-overview-heading"><span>Request Overview</span><span class="inspection-inline">Inspection: ${r.inspection || "Not scheduled"}</span></h3>
            <p>All submitted client, property, document, and progress information.</p>
          </div>
        </div>
        <div class="kv">
          <div><span>Client name</span><strong>${r.client}</strong></div>
          <div><span>Phone</span><strong>${r.phone}</strong></div>
          <div><span>Email</span><strong>${r.email}</strong></div>
          <div><span>Property address</span><strong>${r.address}</strong></div>
          <div><span>Property type</span><strong>${r.propertyType}</strong></div>
          <div><span>Year of construction</span><strong>${r.year || "Unknown"}</strong></div>
          <div><span>Purpose</span><strong>${r.purpose}</strong></div>
          <div><span>Urgent</span><strong>${r.urgent}</strong></div>
          <div><span>Assigned advisor</span><strong>${r.advisor || "Not assigned"}</strong></div>
          <div><span>Inspection date</span><strong>${r.inspection || "Not scheduled"}</strong></div>
          <div><span>Energy label registration</span><strong>${r.registered ? fmtDate(r.registered) : "Not registered"}</strong></div>
          <div><span>Submitted</span><strong>${fmtDate(r.submitted)}</strong></div>
          <div class="field full"><span>Additional notes</span><strong>${r.notes || "No notes"}</strong></div>
          <div class="field full"><span>Uploaded documents</span><strong>${(r.docs || []).length ? (r.docs || []).join(", ") : "No documents"}</strong></div>
          <div class="field full"><span>Notes from Energielabelspecialist</span><strong>${r.adminNotes || "No admin notes yet."}</strong></div>
        </div>
        ${admin ? adminEditPanel(r) : ""}
      </div>
      <div>
        <div class="timeline-box">
          <div class="section-head">
            <div>
              <h3>Status History</h3>
              <p>Progress from submission to completion.</p>
            </div>
          </div>
          ${statusStepper(r)}
        </div>
      </div>
    </div>
  `;
  backdrop.classList.add("active");
  if(admin){
    const form = document.querySelector("#adminEditForm");
    form?.addEventListener("submit", async e=>{
      e.preventDefault();
      const payload = {
        status: form.querySelector("[name=status]").value,
        advisor: form.querySelector("[name=advisor]").value,
        inspection: form.querySelector("[name=inspection]").value,
        registered: form.querySelector("[name=registered]").value,
        adminNotes: form.querySelector("[name=adminNotes]").value
      };
      try{
        if(ApiState.enabled){
          await apiUpdateRequest(id, payload);
        } else {
          const items = getRequests();
          const item = items.find(x=>x.id===id);
          if(!item) return;
          const newStatus = payload.status;
          item.status = newStatus;
          item.advisor = payload.advisor;
          item.inspection = payload.inspection;
          item.registered = payload.registered;
          item.adminNotes = payload.adminNotes;
          if(!item.statusHistory.find(x=>x[0]===newStatus)){
            item.statusHistory.push([newStatus, new Date().toISOString().slice(0,10)]);
          }
          saveRequests(items);
        }
        backdrop.classList.remove("active");
        renderAdmin();
        renderUserStats();
        renderUserRequests();
        toast(ApiState.enabled ? "Request updated and email notification sent/logged." : "Request updated and partner notification prepared.");
      }catch(ex){ toast(ex.message); }
    });
  }
}
function adminEditPanel(r){
  return `
  <form id="adminEditForm" class="card pad" style="margin-top:18px">
    <div class="section-head"><div><h3>Admin Update</h3><p>Change progress, advisor, inspection date, registration date, and internal notes.</p></div></div>
    <div class="form-grid">
      <div class="field">
        <label>Status</label>
        <select name="status">${PORTAL_STATUS.map(s=>`<option ${s===r.status?"selected":""}>${s}</option>`).join("")}</select>
      </div>
      <div class="field">
        <label>Assigned advisor</label>
        <input name="advisor" value="${r.advisor || ""}" />
      </div>
      <div class="field">
        <label>Inspection date</label>
        <input name="inspection" value="${r.inspection || ""}" placeholder="2026-07-05 10:30" />
      </div>
      <div class="field">
        <label>Energy label registration date</label>
        <input name="registered" value="${r.registered || ""}" placeholder="2026-07-06" />
      </div>
      <div class="field full">
        <label>Notes from Energielabelspecialist</label>
        <textarea name="adminNotes" rows="4">${r.adminNotes || ""}</textarea>
      </div>
    </div>
    <div style="margin-top:15px;display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn" type="submit">Save Update</button>
      <button class="btn secondary" type="button" onclick="toast('Email preview generated for partner.')">Preview Email</button>
    </div>
  </form>`;
}
function setupModal(){
  document.querySelector("#closeModal")?.addEventListener("click",()=>document.querySelector("#modalBackdrop")?.classList.remove("active"));
  document.querySelector("#modalBackdrop")?.addEventListener("click",(e)=>{
    if(e.target.id === "modalBackdrop") e.currentTarget.classList.remove("active");
  });
}

function setupRequestForm(){
  const form = document.querySelector("#newRequestForm");
  if(!form) return;
  form.addEventListener("submit", async e=>{
    e.preventDefault();
    try{
      if(ApiState.enabled){
        await apiSubmitRequest(form);
      } else {
        const fd = new FormData(form);
        const newId = "ELS-2026-" + Math.floor(1100 + Math.random()*700);
        const files = [...(document.querySelector("#documents")?.files || [])].map(f=>f.name);
        const req = {
          id:newId,
          client:fd.get("clientName") || "New client",
          phone:fd.get("phone") || "",
          email:fd.get("email") || "",
          postcode:fd.get("postcode") || "",
          house:fd.get("house") || "",
          addition:fd.get("addition") || "",
          city:fd.get("city") || "",
          address:`${fd.get("postcode") || ""} ${fd.get("house") || ""}${fd.get("addition") ? "-" + fd.get("addition") : ""}, ${fd.get("city") || ""}`,
          propertyType:fd.get("propertyType") || "Unknown",
          year:fd.get("year") || "",
          purpose:fd.get("purpose") || "Other",
          urgent:fd.get("urgent") || "No",
          notes:fd.get("notes") || "",
          partner:"GreenKey Makelaars",
          advisor:"",
          submitted:new Date().toISOString().slice(0,10),
          status:"Request received",
          inspection:"",
          registered:"",
          docs:files,
          statusHistory:[["Request received", new Date().toISOString().slice(0,10)]],
          adminNotes:"Confirmation sent. Our team will review this request."
        };
        const items = getRequests();
        items.unshift(req);
        saveRequests(items);
      }
      form.reset();
      renderUserStats();
      renderUserRequests();
      activateSection("requests");
      toast(ApiState.enabled ? "Request submitted and confirmation emails sent/logged." : "Request submitted successfully. Confirmation email prepared.");
    }catch(ex){ toast(ex.message); }
  });
}

function renderInvoices(){
  const el = document.querySelector("#invoiceList");
  if(!el) return;
  el.innerHTML = getInvoices().map(inv=>`
    <div class="invoice-card">
      <div>
        <strong>${inv.id} - ${inv.client}</strong>
        <span>${inv.request} · ${fmtDate(inv.date)} · ${inv.status}</span>
      </div>
      <div style="text-align:right">
        <strong>${inv.amount}</strong>
        <button class="btn secondary" style="margin-top:8px" onclick="toast('Invoice download started in production mode.')">Download</button>
      </div>
    </div>
  `).join("");
}

function renderAdmin(){
  const items = getRequests();
  const stats = {
    adminTotal:items.length,
    adminReview:items.filter(x=>["Request received","Under review"].includes(x.status)).length,
    adminScheduled:items.filter(x=>x.status==="Inspection scheduled").length,
    adminComplete:items.filter(x=>x.status==="Completed").length
  };
  Object.entries(stats).forEach(([id,val])=>{
    const el = document.getElementById(id);
    if(el) el.textContent = val;
  });
  const table = document.querySelector("#adminRequestRows");
  if(table){
    const q = (document.querySelector("#adminSearch")?.value || "").toLowerCase();
    const status = document.querySelector("#adminStatusFilter")?.value || "";
    const filtered = items.filter(r=>{
      const text = `${r.id} ${r.client} ${r.address} ${r.partner} ${r.status}`.toLowerCase();
      return text.includes(q) && (!status || r.status === status);
    });
    table.innerHTML = filtered.map(r=>requestRow(r,true)).join("") || `<tr><td colspan="7">No requests found.</td></tr>`;
    document.querySelectorAll("[data-admin-open]").forEach(btn=>btn.addEventListener("click",()=>openRequestModal(btn.dataset.adminOpen,true)));
  }
  const partnerTable = document.querySelector("#partnerRows");
  if(partnerTable){
    partnerTable.innerHTML = getPartners().map(p=>`
      <tr>
        <td><strong>${p.company}</strong><br><span style="color:var(--muted);font-size:12px">${p.pricing} pricing</span></td>
        <td>${p.contact}<br><span style="color:var(--muted);font-size:12px">${p.email}</span></td>
        <td>${p.phone}</td>
        <td>${p.active}</td>
        <td>${p.completed}</td>
        <td><button class="btn secondary" onclick="toast('Partner profile opened in preview mode.')">View</button></td>
      </tr>
    `).join("");
  }
  const invoiceTable = document.querySelector("#adminInvoiceRows");
  if(invoiceTable){
    invoiceTable.innerHTML = getInvoices().map(inv=>`
      <tr>
        <td><strong>${inv.id}</strong></td>
        <td>${inv.request}</td>
        <td>${inv.client}</td>
        <td>${fmtDate(inv.date)}</td>
        <td>${inv.amount}</td>
        <td><span class="tag">${inv.status}</span></td>
        <td><button class="btn secondary" onclick="toast('Invoice opened in preview mode.')">Open</button></td>
      </tr>
    `).join("");
  }
}


function normalizeHexColor(color, fallback){
  return /^#[0-9a-f]{6}$/i.test(color || "") ? color : fallback;
}
function applyBranding(company="GreenKey Makelaars"){
  const branding = getBranding();
  const data = branding[company] || branding["GreenKey Makelaars"] || {};
  const root = document.documentElement;
  root.style.setProperty("--brand", normalizeHexColor(data.primaryColor, "#1f7a4c"));
  root.style.setProperty("--brand-2", normalizeHexColor(data.secondaryColor, "#49a078"));
  root.style.setProperty("--brand-3", normalizeHexColor(data.softColor, "#e7f5ee"));
  root.style.setProperty("--dark", normalizeHexColor(data.sidebarColor, "#102418"));
  const name = document.querySelector("#portalBrandName");
  if(name && data.brandName) name.textContent = data.brandName;
  const mark = document.querySelector("#portalBrandMark");
  if(mark){
    if(data.logoUrl){
      mark.innerHTML = `<img src="${data.logoUrl}" alt="${data.brandName || company} logo" />`;
      mark.classList.add("has-logo");
    } else {
      mark.textContent = data.brandInitials || (data.brandName || company).split(/\s+/).map(w=>w[0]).join("").slice(0,4).toUpperCase();
      mark.classList.remove("has-logo");
    }
  }
}
function setupRegistrationForm(){
  const form = document.querySelector("#registrationForm");
  if(!form) return;
  form.addEventListener("submit", async e=>{
    e.preventDefault();
    const fd = new FormData(form);
    try{
      if(ApiState.enabled){
        await apiSendRegistration({
          company:fd.get("company") || "New Company",
          contact:fd.get("contact") || "",
          email:fd.get("email") || "",
          phone:fd.get("phone") || "",
          companyType:fd.get("companyType") || "Other business partner",
          preferredColor:fd.get("preferredColor") || "#1f7a4c",
          billing:fd.get("billing") || ""
        });
      } else {
        const items = getRegistrationRequests();
        const req = {
          id:"REG-" + new Date().getFullYear() + "-" + String(items.length + 1).padStart(3,"0"),
          company:fd.get("company") || "New Company",
          contact:fd.get("contact") || "",
          email:fd.get("email") || "",
          phone:fd.get("phone") || "",
          companyType:fd.get("companyType") || "Other business partner",
          preferredColor:fd.get("preferredColor") || "#1f7a4c",
          billing:fd.get("billing") || "",
          submitted:new Date().toISOString().slice(0,10),
          status:"Pending"
        };
        items.unshift(req);
        saveRegistrationRequests(items);
      }
      form.reset();
      toast(ApiState.enabled ? "Registration request sent and email notifications sent/logged." : "Registration request sent. Admin will review and create the user account after approval.");
    }catch(ex){ toast(ex.message); }
  });
}
function renderRegistrationRequests(){
  const table = document.querySelector("#registrationRows");
  if(!table) return;
  const items = getRegistrationRequests();
  table.innerHTML = items.map(r=>`
    <tr>
      <td><strong>${r.company}</strong><br><span style="color:var(--muted);font-size:12px">${fmtDate(r.submitted)}</span></td>
      <td>${r.contact}</td>
      <td>${r.email}</td>
      <td>${r.phone}</td>
      <td>${r.companyType}</td>
      <td><span class="tag">${r.status}</span></td>
      <td>${r.status === "Approved" ? `<button class="btn secondary" onclick="toast('User account already created.')">Created</button>` : `<button class="btn" data-approve-registration="${r.id}">Approve & Create User</button>`}</td>
    </tr>
  `).join("") || `<tr><td colspan="7">No registration requests found.</td></tr>`;
  document.querySelectorAll("[data-approve-registration]").forEach(btn=>btn.addEventListener("click",()=>approveRegistration(btn.dataset.approveRegistration)));
}
async function approveRegistration(id){
  try{
    if(ApiState.enabled){
      const data = await apiApproveRegistration(id);
      renderRegistrationRequests();
      renderAdmin();
      setupBrandingForm();
      toast("Partner approved. Login email sent/logged. Temporary password: " + (data.temporaryPassword || "generated"));
      return;
    }
    const registrations = getRegistrationRequests();
    const item = registrations.find(x=>x.id === id);
    if(!item) return;
    item.status = "Approved";
    saveRegistrationRequests(registrations);
    const partners = getPartners();
    if(!partners.find(p=>p.email === item.email)){
      partners.unshift({company:item.company, contact:item.contact, email:item.email, phone:item.phone, active:0, completed:0, pricing:"Standard"});
      savePartners(partners);
    }
    const branding = getBranding();
    if(!branding[item.company]){
      branding[item.company] = {
        brandName:item.company,
        brandInitials:item.company.split(/\s+/).map(w=>w[0]).join("").slice(0,4).toUpperCase(),
        logoUrl:"",
        primaryColor:item.preferredColor || "#1f7a4c",
        secondaryColor:"#49a078",
        softColor:"#e7f5ee",
        sidebarColor:"#102418"
      };
      saveBranding(branding);
    }
    renderRegistrationRequests();
    renderAdmin();
    setupBrandingForm();
    toast("Partner user account created. Login email can now be sent to the partner.");
  }catch(ex){ toast(ex.message); }
}
function seedRegistrationRequest(){
  const items = getRegistrationRequests();
  items.unshift({
    id:"REG-" + new Date().getFullYear() + "-" + String(items.length + 1).padStart(3,"0"),
    company:"LabelPro Partners",
    contact:"Sanne Kuiper",
    email:"sanne@labelpro.nl",
    phone:"+31 6 8080 2020",
    companyType:"Property management company",
    preferredColor:"#2563eb",
    billing:"Demo registration request added by admin.",
    submitted:new Date().toISOString().slice(0,10),
    status:"Pending"
  });
  saveRegistrationRequests(items);
  renderRegistrationRequests();
  toast("Demo registration request added.");
}
function setupBrandingForm(){
  const form = document.querySelector("#brandingForm");
  const select = document.querySelector("#brandingPartner");
  if(!form || !select) return;
  const partners = getPartners();
  const currentValue = select.value;
  select.innerHTML = partners.map(p=>`<option value="${p.company}">${p.company}</option>`).join("");
  if(currentValue && partners.some(p=>p.company === currentValue)) select.value = currentValue;
  function load(){
    const all = getBranding();
    const data = all[select.value] || {};
    form.brandName.value = data.brandName || select.value || "";
    form.brandInitials.value = data.brandInitials || (select.value || "").split(/\s+/).map(w=>w[0]).join("").slice(0,4).toUpperCase();
    form.logoUrl.value = data.logoUrl || "";
    form.primaryColor.value = normalizeHexColor(data.primaryColor, "#1f7a4c");
    form.secondaryColor.value = normalizeHexColor(data.secondaryColor, "#49a078");
    form.softColor.value = normalizeHexColor(data.softColor, "#e7f5ee");
    form.sidebarColor.value = normalizeHexColor(data.sidebarColor, "#102418");
    updateBrandPreview();
  }
  function updateBrandPreview(){
    const box = document.querySelector("#brandingPreview");
    if(!box) return;
    const initials = form.brandInitials.value || "ELS";
    const brandName = form.brandName.value || select.value || "Partner Portal";
    box.style.setProperty("--brand", form.primaryColor.value);
    box.innerHTML = `<div class="brand-mark" style="background:${form.primaryColor.value}">${form.logoUrl.value ? `<img src="${form.logoUrl.value}" alt="${brandName} logo" />` : initials}</div><div><strong>${brandName}</strong><span>Personalized user portal preview</span></div>`;
  }
  select.onchange = load;
  form.oninput = updateBrandPreview;
  form.onsubmit = async e=>{
    e.preventDefault();
    const payload = {
      brandName:form.brandName.value || select.value,
      brandInitials:form.brandInitials.value || "ELS",
      logoUrl:form.logoUrl.value || "",
      primaryColor:form.primaryColor.value,
      secondaryColor:form.secondaryColor.value,
      softColor:form.softColor.value,
      sidebarColor:form.sidebarColor.value
    };
    try{
      if(ApiState.enabled){
        await apiSaveBranding(select.value, payload);
      } else {
        const all = getBranding();
        all[select.value] = payload;
        saveBranding(all);
      }
      toast("User portal branding saved for " + select.value + ".");
    }catch(ex){ toast(ex.message); }
  };
  load();
}

async function setupUserPortal(){
  await preparePortal("partner");
  applyBranding(ApiState.user?.company || "GreenKey Makelaars");
  setupNavigation();
  setupModal();
  renderStatusOptions("#requestStatusFilter");
  renderUserStats();
  renderUserRequests();
  renderInvoices();
  setupRequestForm();
  setupRegistrationForm();
  document.querySelector("#requestSearch")?.addEventListener("input",renderUserRequests);
  document.querySelector("#requestStatusFilter")?.addEventListener("change",renderUserRequests);
  document.querySelector("#openNewRequest")?.addEventListener("click",()=>activateSection("new-request"));
}
async function setupAdminPortal(){
  await preparePortal("admin");
  setupNavigation();
  setupModal();
  renderStatusOptions("#adminStatusFilter");
  renderAdmin();
  renderRegistrationRequests();
  setupBrandingForm();
  document.querySelector("#adminSearch")?.addEventListener("input",renderAdmin);
  document.querySelector("#adminStatusFilter")?.addEventListener("change",renderAdmin);
}
window.ELS = {setupUserPortal, setupAdminPortal, activateSection, toast, seedRegistrationRequest};
