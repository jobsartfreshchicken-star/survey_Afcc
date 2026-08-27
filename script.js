(function(){
  const LEVEL_SETS = {
    compliance: [
      {key:'fully', label:'Fully Compliant', weight:100, tier:'best'},
      {key:'compliant', label:'Compliant', weight:75, tier:'good'},
      {key:'needs', label:'Needs Improvement', weight:40, tier:'mid'},
      {key:'non', label:'Non-Compliant', weight:0, tier:'bad'}
    ],
    yesno: [
      {key:'yes', label:'Yes', weight:100, tier:'best'},
      {key:'no', label:'No', weight:0, tier:'bad'},
      {key:'na', label:'N/A', weight:null, tier:'neutral'}
    ],
    egfp: [
      {key:'excellent', label:'Excellent', weight:100, tier:'best'},
      {key:'good', label:'Good', weight:75, tier:'good'},
      {key:'fair', label:'Fair', weight:40, tier:'mid'},
      {key:'poor', label:'Poor', weight:0, tier:'bad'}
    ]
  };

  const GROUPS = {
    entry: {
      tbody:'tbl-entry', type:'compliance',
      rows:[
        {key:'authRegistration', label:'Visitor authorization & registration'},
        {key:'idVerification', label:'ID verification & visitor identification'},
        {key:'escortControl', label:'Escort availability & control'},
        {key:'controlledAccess', label:'Controlled access to production areas'}
      ]
    },
    hygiene: {
      tbody:'tbl-hygiene', type:'compliance',
      rows:[
        {key:'healthDeclaration', label:'Health declaration process'},
        {key:'ppeProvided', label:'PPE provided and correctly used'},
        {key:'handWashing', label:'Hand washing & sanitation facilities'},
        {key:'footbaths', label:'Footbaths / entry hygiene controls'}
      ]
    },
    safety: {
      tbody:'tbl-safety', type:'compliance',
      rows:[
        {key:'safetyInduction', label:'Safety induction / briefing'},
        {key:'ppeUse', label:'Use of required safety PPE'},
        {key:'signage', label:'Clear signage & instructions'},
        {key:'emergency', label:'Emergency procedures explained'}
      ]
    },
    operational: {
      tbody:'tbl-operational', type:'yesno',
      rows:[
        {key:'opSafetyInduction', label:'Safety induction / briefing'},
        {key:'opRequiredPpe', label:'Use of required safety PPE'},
        {key:'opSignage', label:'Clear signage & instructions'},
        {key:'opEmergency', label:'Emergency procedures explained'}
      ]
    },
    staffCompetence: {
      tbody:'tbl-staffCompetence', type:'egfp',
      rows:[
        {key:'staffKnowledge', label:'Staff knowledge of food safety'},
        {key:'commClarity', label:'Communication clarity'},
        {key:'professionalConduct', label:'Professional conduct'}
      ]
    }
  };

  // ---- Build requirement tables ----
  function buildTables(){
    Object.entries(GROUPS).forEach(([groupKey, group])=>{
      const tbody = document.getElementById(group.tbody);
      const levels = LEVEL_SETS[group.type];
      group.rows.forEach(row=>{
        const tr = document.createElement('tr');
        tr.className = 'req-row';
        const nameTd = document.createElement('td');
        nameTd.className = 'req-name';
        nameTd.textContent = row.label;
        tr.appendChild(nameTd);

        levels.forEach(level=>{
          const td = document.createElement('td');
          td.className = 'stamp-cell tier-' + level.tier;
          const id = groupKey + '_' + row.key + '_' + level.key;
          td.innerHTML =
            '<label for="'+id+'">' +
              '<input type="radio" id="'+id+'" name="'+groupKey+'_'+row.key+'" value="'+level.key+'">' +
              '<span class="stamp">✓</span>' +
            '</label>';
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
    });
  }
  buildTables();

  // ---- Live score (survey view) ----
  const scoreValue = document.getElementById('scoreValue');
  const scoreFill = document.getElementById('scoreFill');

  function currentScore(){
    let total = 0, answered = 0;
    Object.entries(GROUPS).forEach(([groupKey, group])=>{
      const levels = LEVEL_SETS[group.type];
      group.rows.forEach(row=>{
        const name = groupKey+'_'+row.key;
        const checked = document.querySelector('input[name="'+name+'"]:checked');
        if(checked){
          const level = levels.find(l=>l.key===checked.value);
          if(level.weight!==null){ total += level.weight; answered++; }
        }
      });
    });
    if(answered===0) return null;
    return Math.round(total/answered);
  }

  function refreshScore(){
    const s = currentScore();
    if(s===null){
      scoreValue.textContent = '—';
      scoreFill.style.width = '0%';
      scoreFill.style.background = 'var(--brand)';
      return;
    }
    scoreValue.textContent = s + '%';
    scoreFill.style.width = s + '%';
    scoreFill.style.background = s>=85 ? 'var(--ok)' : s>=60 ? 'var(--mid)' : 'var(--bad)';
  }
  document.getElementById('auditForm').addEventListener('change', refreshScore);

//new add
// ---- Supabase storage helpers ----
const SUPABASE_TABLE = 'visitor_surveys';

// IMPORTANT:
// This assumes your Supabase client is named "supabaseClient"
// Example in your HTML:
// const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function saveRecord(record){
  const row = {
    organization: record.organization,
    location: record.location,
    visit_date: record.visitDate,
    type_of_visit: record.typeOfVisit,
    type_of_visit_other: record.typeOfVisitOther,
    visitor_role: record.visitorRole,
    visitor_role_other: record.visitorRoleOther,

    overall_gmp_compliance: record.overallGmpCompliance,
    objectives_achieved: record.objectivesAchieved,
    confidence_level: record.confidenceLevel,

    nc_notes: record.ncNotes,
    action_required: record.actionRequired,
    responsible_person: record.responsiblePerson,
    target_completion_date: record.targetCompletionDate || null,
    verification_effectiveness: record.verificationEffectiveness,

    visitor_name: record.visitorName,
    ack_date: record.ackDate || null,

    responses: record.responses,
    score: record.score
  };

  const { data, error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .insert([row])
    .select()
    .single();

  if(error){
    console.error('Supabase save error:', error);
    throw error;
  }

  return data;
}

async function listRecords(){
  const { data, error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .select('*')
    .order('created_at', { ascending:false });

  if(error){
    console.error('Supabase list error:', error);
    throw error;
  }

  return (data || []).map(r => ({
    id: r.id,
    savedAt: r.created_at,

    organization: r.organization || '',
    location: r.location || '',
    visitDate: r.visit_date || '',

    typeOfVisit: r.type_of_visit || '',
    typeOfVisitOther: r.type_of_visit_other || '',

    visitorRole: r.visitor_role || '',
    visitorRoleOther: r.visitor_role_other || '',

    overallGmpCompliance: r.overall_gmp_compliance || '',
    objectivesAchieved: r.objectives_achieved || '',
    confidenceLevel: r.confidence_level || '',

    ncNotes: r.nc_notes || '',
    actionRequired: r.action_required || '',
    responsiblePerson: r.responsible_person || '',
    targetCompletionDate: r.target_completion_date || '',
    verificationEffectiveness: r.verification_effectiveness || '',

    visitorName: r.visitor_name || '',
    ackDate: r.ack_date || '',

    responses: r.responses || {},
    score: r.score
  }));
}

async function deleteRecord(id){
  const { error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .delete()
    .eq('id', id);

  if(error){
    console.error('Supabase delete error:', error);
    throw error;
  }

  return true;
}

// Corrective Action fields are filled in later by an admin, so they are
// updated on the existing record rather than set at initial save time.
async function updateCorrectiveAction(id, fields){
  const row = {
    action_required: fields.actionRequired,
    responsible_person: fields.responsiblePerson,
    target_completion_date: fields.targetCompletionDate || null,
    verification_effectiveness: fields.verificationEffectiveness
  };

  // .select() here is important: without it, Supabase reports "success"
  // even if the update matched zero rows (most commonly because the
  // table's Row Level Security has no UPDATE policy). Since this app
  // already reads data successfully elsewhere (Visit History, CSV
  // export), SELECT permission is not the concern here.
  const { data, error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .update(row)
    .eq('id', id)
    .select();

  if(error){
    console.error('Supabase update error:', error);
    throw error;
  }

  if(!data || data.length === 0){
    const notFoundErr = new Error(
      'No matching record was updated. This usually means your Supabase ' +
      'table\'s Row Level Security has no UPDATE policy enabled for the ' +
      'visitor_surveys table (Supabase dashboard → Authentication → ' +
      'Policies), even though SELECT/INSERT/DELETE work fine.'
    );
    console.error(notFoundErr.message);
    throw notFoundErr;
  }

  return data[0];
}
// new add

  // ---- Form gather ----
  function gatherForm(){
    const org = document.getElementById('organization').value.trim();
    const loc = document.getElementById('location').value.trim();
    const date = document.getElementById('visitDate').value;
    if(!org || !loc || !date) return {error:'Please complete facility name, location, and date of visit.'};

    const typeChecked = document.querySelector('input[name="typeOfVisit"]:checked');
    const roleChecked = document.querySelector('input[name="visitorRole"]:checked');

    const record = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2,7),
      savedAt: new Date().toISOString(),
      organization: org,
      location: loc,
      visitDate: date,
      typeOfVisit: typeChecked ? typeChecked.value : '',
      typeOfVisitOther: document.getElementById('typeOfVisitOther').value.trim(),
      visitorRole: roleChecked ? roleChecked.value : '',
      visitorRoleOther: document.getElementById('visitorRoleOther').value.trim(),
      overallGmpCompliance: (document.querySelector('input[name="overallGmpCompliance"]:checked')||{}).value || '',
      objectivesAchieved: (document.querySelector('input[name="objectivesAchieved"]:checked')||{}).value || '',
      confidenceLevel: (document.querySelector('input[name="confidenceLevel"]:checked')||{}).value || '',
      ncNotes: document.getElementById('ncNotes').value.trim(),
      // Corrective Action is filled in later by an admin from the dashboard, not by the visitor.
      actionRequired: '',
      responsiblePerson: '',
      targetCompletionDate: '',
      verificationEffectiveness: '',
      visitorName: document.getElementById('visitorName').value.trim(),
      ackDate: document.getElementById('ackDate').value,
      responses: {}
    };

    Object.entries(GROUPS).forEach(([groupKey, group])=>{
      group.rows.forEach(row=>{
        const name = groupKey+'_'+row.key;
        const checked = document.querySelector('input[name="'+name+'"]:checked');
        record.responses[name] = checked ? checked.value : '';
      });
    });

    record.score = currentScore();
    return record;
  }

  // ---- Status ----
  const statusMsg = document.getElementById('statusMsg');
  function setStatus(msg, isError){
    statusMsg.textContent = msg;
    statusMsg.className = 'status-msg' + (isError ? ' error' : '');
    if(msg) setTimeout(()=>{ if(statusMsg.textContent===msg) statusMsg.textContent=''; }, 4000);
  }

  document.getElementById('auditForm').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const record = gatherForm();
    if(record.error){ setStatus(record.error, true); return; }
    try{
      await saveRecord(record);
      setStatus('Visit record saved.', false);
      document.getElementById('auditForm').reset();
      refreshScore();
    }catch(err){
      setStatus('Save failed: ' + (err && err.message ? err.message : 'unknown error'), true);
    }
  });

  document.getElementById('resetBtn').addEventListener('click', ()=>{
    document.getElementById('auditForm').reset();
    refreshScore();
    setStatus('Form cleared.', false);
  });

  // ============================================================
  // ADMIN DASHBOARD
  // ============================================================
  const logBody = document.getElementById('logBody');
  const emptyLog = document.getElementById('emptyLog');
  const logTable = document.getElementById('logTable');
  let allRecords = [];

  function scorePillClass(score){
    if(score===null || score===undefined) return 'mid';
    if(score>=85) return 'ok';
    if(score>=60) return 'mid';
    return 'bad';
  }
  function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function renderStats(records){
    const total = records.length;
    document.getElementById('statTotal').textContent = total;

    const scored = records.filter(r=> r.score!==null && r.score!==undefined);
    const avg = scored.length ? Math.round(scored.reduce((s,r)=>s+r.score,0)/scored.length) : null;
    document.getElementById('statAvg').textContent = avg===null ? '—' : avg+'%';

    const fully = records.filter(r=> r.score!==null && r.score!==undefined && r.score>=85).length;
    const bad = records.filter(r=> r.score!==null && r.score!==undefined && r.score<60).length;
    document.getElementById('statFully').textContent = fully;
    document.getElementById('statBad').textContent = bad;
    document.getElementById('statFullyPct').textContent = (total? Math.round(fully/total*100):0) + '% of total';
    document.getElementById('statBadPct').textContent = (total? Math.round(bad/total*100):0) + '% of total';

    // Today's Visit (display-only, computed from already-loaded records)
    const today = new Date();
    const todayStr = today.toISOString().slice(0,10);
    const todayCount = records.filter(r=> r.visitDate === todayStr).length;
    document.getElementById('statToday').textContent = todayCount;
    document.getElementById('statTodayDate').textContent = today.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
  }

  function renderTable(records){
    logBody.innerHTML = '';
    if(records.length===0){
      logTable.style.display='none';
      emptyLog.style.display='block';
      return;
    }
    logTable.style.display='table';
    emptyLog.style.display='none';

    records.forEach(r=>{
      const tr = document.createElement('tr');
      const roleText = r.visitorRole==='Other' && r.visitorRoleOther ? r.visitorRoleOther : r.visitorRole;
      const typeText = r.typeOfVisit==='Supplier / Other' && r.typeOfVisitOther ? r.typeOfVisitOther : r.typeOfVisit;
      const scoreText = (r.score===null || r.score===undefined) ? '—' : r.score+'%';

      let caClass = 'none', caLabel = 'Not set';
      if(r.actionRequired === 'Yes'){
        caClass = r.verificationEffectiveness ? 'done' : 'pending';
        caLabel = r.verificationEffectiveness ? 'Resolved' : 'Action needed';
      } else if(r.actionRequired === 'No'){
        caClass = 'done';
        caLabel = 'None needed';
      }

      tr.innerHTML =
        '<td>'+escapeHtml(r.visitDate||'')+'</td>'+
        '<td>'+escapeHtml(r.organization||'')+'</td>'+
        '<td>'+escapeHtml(r.location||'')+'</td>'+
        '<td>'+escapeHtml(typeText||'')+'</td>'+
        '<td>'+escapeHtml(roleText||'')+'</td>'+
        '<td><span class="pill '+scorePillClass(r.score)+'">'+scoreText+'</span></td>'+
        '<td>'+
          '<div class="ca-cell">'+
            '<span class="ca-status-pill '+caClass+'">'+caLabel+'</span>'+
            '<button type="button" class="row-edit-ca" data-id="'+r.id+'">Edit</button>'+
          '</div>'+
        '</td>'+
        '<td><button type="button" class="row-del" data-id="'+r.id+'">Delete</button></td>';
      logBody.appendChild(tr);
    });

    logBody.querySelectorAll('.row-edit-ca').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        openCorrectiveModal(btn.getAttribute('data-id'));
      });
    });

    logBody.querySelectorAll('.row-del').forEach(btn=>{
      btn.addEventListener('click', async ()=>{
        await deleteRecord(btn.getAttribute('data-id'));
        refreshAdmin();
      });
    });
  }

  async function refreshAdmin(){
    allRecords = await listRecords();
    renderStats(allRecords);
    applySearch();
  }

  // ============================================================
  // CORRECTIVE ACTION CARD (admin fills this in per visit record)
  // ============================================================
  const correctiveCard = document.getElementById('correctiveCard');
  const caRecordId = document.getElementById('caRecordId');
  const caRecordLabel = document.getElementById('caRecordLabel');
  const caResponsiblePerson = document.getElementById('caResponsiblePerson');
  const caTargetCompletionDate = document.getElementById('caTargetCompletionDate');
  const caVerificationEffectiveness = document.getElementById('caVerificationEffectiveness');
  const caError = document.getElementById('caError');
  const caSaveBtn = document.getElementById('caSaveBtn');
  const caSaveBtnLabel = caSaveBtn.textContent;

  function resetCorrectiveForm(){
    document.querySelectorAll('input[name="caActionRequired"]').forEach(el=> el.checked = false);
    caResponsiblePerson.value = '';
    caTargetCompletionDate.value = '';
    caVerificationEffectiveness.value = '';
    caError.textContent = '';
  }

  function openCorrectiveModal(id){
    const record = allRecords.find(r=> String(r.id) === String(id));
    if(!record){
      setStatus('Could not find that record — try refreshing.', true);
      return;
    }

    resetCorrectiveForm();
    caRecordId.value = record.id;
    caRecordLabel.textContent = (record.organization||'Visit') + ' — ' + (record.location||'') + ' (' + (record.visitDate||'') + ')';

    document.querySelectorAll('input[name="caActionRequired"]').forEach(el=>{
      el.checked = (el.value === record.actionRequired);
    });
    caResponsiblePerson.value = record.responsiblePerson || '';
    caTargetCompletionDate.value = record.targetCompletionDate || '';
    caVerificationEffectiveness.value = record.verificationEffectiveness || '';

    correctiveCard.hidden = false;
    correctiveCard.scrollIntoView({ behavior:'smooth', block:'start' });
  }

  function closeCorrectiveModal(){
    correctiveCard.hidden = true;
    caRecordId.value = '';
    resetCorrectiveForm();
  }

  document.getElementById('caCancelBtn').addEventListener('click', closeCorrectiveModal);

  caSaveBtn.addEventListener('click', async ()=>{
    caError.textContent = '';
    const id = caRecordId.value;
    if(!id){ caError.textContent = 'No visit selected — please reopen this from Visit History.'; return; }

    const checked = document.querySelector('input[name="caActionRequired"]:checked');
    if(!checked){
      caError.textContent = 'Please select Yes or No for Action Required.';
      return;
    }

    const fields = {
      actionRequired: checked.value,
      responsiblePerson: caResponsiblePerson.value.trim(),
      targetCompletionDate: caTargetCompletionDate.value,
      verificationEffectiveness: caVerificationEffectiveness.value.trim()
    };

    caSaveBtn.disabled = true;
    caSaveBtn.textContent = 'Saving…';
    try{
      await updateCorrectiveAction(id, fields);
      closeCorrectiveModal();
      await refreshAdmin();
      setStatus('Corrective action saved.', false);
    }catch(err){
      caError.textContent = 'Save failed: ' + (err && err.message ? err.message : 'unknown error');
    }finally{
      caSaveBtn.disabled = false;
      caSaveBtn.textContent = caSaveBtnLabel;
    }
  });

  const filterDateFrom = document.getElementById('filterDateFrom');
  const filterDateTo = document.getElementById('filterDateTo');
  const filterSummary = document.getElementById('filterSummary');

  function getFilteredRecords(){
    const q = document.getElementById('searchInput').value.trim().toLowerCase();
    const from = filterDateFrom.value; // 'YYYY-MM-DD' or ''
    const to = filterDateTo.value;

    return allRecords.filter(r=>{
      if(q && !((r.organization||'').toLowerCase().includes(q) || (r.location||'').toLowerCase().includes(q))) return false;
      const d = r.visitDate || '';
      if(from && (!d || d < from)) return false;
      if(to && (!d || d > to)) return false;
      return true;
    });
  }

  function updateFilterSummary(filteredCount){
    const from = filterDateFrom.value;
    const to = filterDateTo.value;
    if(!from && !to){ filterSummary.hidden = true; filterSummary.textContent = ''; return; }
    let range;
    if(from && to) range = from + ' to ' + to;
    else if(from) range = 'from ' + from;
    else range = 'through ' + to;
    filterSummary.hidden = false;
    filterSummary.innerHTML = 'Showing <strong>'+filteredCount+'</strong> record'+(filteredCount===1?'':'s')+' ' + range + '.';
  }

  function applySearch(){
    const filtered = getFilteredRecords();
    updateFilterSummary(filtered.length);
    renderTable(filtered);
  }
  document.getElementById('searchInput').addEventListener('input', applySearch);
  filterDateFrom.addEventListener('change', applySearch);
  filterDateTo.addEventListener('change', applySearch);
  document.getElementById('clearDateFilter').addEventListener('click', ()=>{
    filterDateFrom.value = '';
    filterDateTo.value = '';
    applySearch();
  });

//--new clear all button
document.getElementById('clearAllBtn').addEventListener('click', async ()=>{

  if(!confirm('DELETE ALL visitor survey records from the database? This cannot be undone.')) return;

  try {

    const { error } = await supabaseClient
      .from('visitor_surveys')
      .delete()
      .not('id', 'is', null);

    if(error) {
      console.error('Supabase clear all error:', error);
      setStatus('Failed to delete all records: ' + error.message, true);
      return;
    }

    allRecords = [];
    renderStats([]);
    renderTable([]);

    setStatus('All visitor survey records have been deleted.', false);

  } catch(err) {

    console.error('Clear all failed:', err);
    setStatus('Clear all failed: ' + err.message, true);

  }

});

  // ---- CSV export (opens directly in MS Excel, fully offline) ----
  function csvEscape(v){
    if(v===null || v===undefined) return '';
    const s = String(v);
    if(/[",\n]/.test(s)) return '"' + s.replace(/"/g,'""') + '"';
    return s;
  }

  document.getElementById('exportBtn').addEventListener('click', async ()=>{
    const records = getFilteredRecords();
    if(records.length===0){ alert('No records match the current filter to export.'); return; }

    const reqCols = [];
    Object.entries(GROUPS).forEach(([groupKey, group])=>{
      group.rows.forEach(row=> reqCols.push({key:groupKey+'_'+row.key, label:row.label, type:group.type}));
    });

    const header = [
      'Date of Visit','Organization / Facility Name','Location / Area Visited',
      'Type of Visit','Visitor Role',
      ...reqCols.map(c=>c.label),
      'Overall GMP Compliance','Visit Objectives Achieved','Confidence in Food Safety Controls',
      'Compliance Score (%)',
      'Nonconformities / OFIs',
      'Action Required','Responsible Person','Target Completion Date','Verification of Effectiveness',
      'Visitor Name & Signature','Acknowledgment Date',
      'Saved At'
    ];

    const rows = records.map(r=>{
      const typeText = r.typeOfVisit==='Supplier / Other' && r.typeOfVisitOther ? r.typeOfVisitOther : r.typeOfVisit;
      const roleText = r.visitorRole==='Other' && r.visitorRoleOther ? r.visitorRoleOther : r.visitorRole;
      const reqVals = reqCols.map(c => {
        const levels = LEVEL_SETS[c.type];
        const value = (r.responses && r.responses[c.key]) || '';
        const level = levels.find(l=>l.key===value);
        return level ? level.label : '';
      });
      return [
        r.visitDate||'', r.organization||'', r.location||'',
        typeText||'', roleText||'',
        ...reqVals,
        r.overallGmpCompliance||'', r.objectivesAchieved||'', r.confidenceLevel||'',
        (r.score===null||r.score===undefined)?'':r.score,
        r.ncNotes||'',
        r.actionRequired||'', r.responsiblePerson||'', r.targetCompletionDate||'', r.verificationEffectiveness||'',
        r.visitorName||'', r.ackDate||'',
        r.savedAt||''
      ];
    });

    const csvLines = [header, ...rows].map(line => line.map(csvEscape).join(','));
    const csvContent = '\uFEFF' + csvLines.join('\r\n');

    const blob = new Blob([csvContent], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0,10);
    const from = filterDateFrom.value, to = filterDateTo.value;
    const rangeTag = (from||to) ? ('_' + (from||'start') + '_to_' + (to||'today')) : '';
    a.href = url;
    a.download = 'visitor-survey-export' + rangeTag + '_' + stamp + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  // ============================================================
  // ADMIN AUTH — the account itself lives in Supabase (shared across
  // every device); only the "logged in this browser tab" session flag
  // stays local, since that's normal login behavior.
  // ============================================================
  const ADMIN_ACCOUNTS_TABLE = 'admin_accounts';
  const ADMIN_SESSION_KEY = 'artfresh_admin_session';

  // SHA-256: uses the browser's Web Crypto API when available (needs a
  // secure context — https:// or localhost). Falls back to a pure-JS
  // implementation so account creation still works when opening this
  // file directly (file://) or over plain http://, where crypto.subtle
  // can be missing or blocked.
  async function sha256(text){
    try{
      if(window.crypto && window.crypto.subtle && window.crypto.subtle.digest){
        const enc = new TextEncoder().encode(text);
        const buf = await window.crypto.subtle.digest('SHA-256', enc);
        return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
      }
    }catch(e){ /* fall through to JS implementation below */ }
    return sha256Fallback(text);
  }

  // Pure-JS SHA-256 fallback (no external dependencies).
  function sha256Fallback(message){
    function rightRotate(v,n){ return (v>>>n)|(v<<(32-n)); }
    const h = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    const k = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    const bytes = new TextEncoder().encode(message);
    const l = bytes.length;
    const withOne = new Uint8Array(((l+9+63)>>6)<<6);
    withOne.set(bytes);
    withOne[l] = 0x80;
    const bitLen = l*8;
    const dv = new DataView(withOne.buffer);
    dv.setUint32(withOne.length-4, bitLen>>>0);
    dv.setUint32(withOne.length-8, Math.floor(bitLen/0x100000000));
    const w = new Uint32Array(64);
    for(let chunk=0; chunk<withOne.length; chunk+=64){
      for(let i=0;i<16;i++) w[i] = dv.getUint32(chunk+i*4);
      for(let i=16;i<64;i++){
        const s0 = rightRotate(w[i-15],7) ^ rightRotate(w[i-15],18) ^ (w[i-15]>>>3);
        const s1 = rightRotate(w[i-2],17) ^ rightRotate(w[i-2],19) ^ (w[i-2]>>>10);
        w[i] = (w[i-16] + s0 + w[i-7] + s1)|0;
      }
      let [a,b,c,d,e,f,g,hh] = h;
      for(let i=0;i<64;i++){
        const S1 = rightRotate(e,6) ^ rightRotate(e,11) ^ rightRotate(e,25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (hh + S1 + ch + k[i] + w[i])|0;
        const S0 = rightRotate(a,2) ^ rightRotate(a,13) ^ rightRotate(a,22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj)|0;
        hh=g; g=f; f=e; e=(d+temp1)|0; d=c; c=b; b=a; a=(temp1+temp2)|0;
      }
      h[0]=(h[0]+a)|0; h[1]=(h[1]+b)|0; h[2]=(h[2]+c)|0; h[3]=(h[3]+d)|0;
      h[4]=(h[4]+e)|0; h[5]=(h[5]+f)|0; h[6]=(h[6]+g)|0; h[7]=(h[7]+hh)|0;
    }
    return Array.from(h).map(v=>(v>>>0).toString(16).padStart(8,'0')).join('');
  }

  // Reads the one shared admin account from Supabase. Returns null if
  // none has been created yet, or if the lookup fails for any reason.
  async function getAdminAccount(){
    try{
      const { data, error } = await supabaseClient
        .from(ADMIN_ACCOUNTS_TABLE)
        .select('*')
        .limit(1)
        .maybeSingle();
      if(error){ console.error('Supabase getAdminAccount error:', error); return null; }
      if(!data) return null;
      return {
        id: data.id,
        username: data.username,
        passwordHash: data.password_hash,
        securityQuestion: data.security_question,
        securityAnswerHash: data.security_answer_hash,
        createdAt: data.created_at
      };
    }catch(e){
      console.error('getAdminAccount failed:', e);
      return null;
    }
  }

  // Creates the shared admin account in Supabase. Looks up whether a row
  // already exists so callers never have to worry about insert-vs-update.
  async function saveAdminAccount(account){
    const row = {
      username: account.username,
      password_hash: account.passwordHash,
      security_question: account.securityQuestion,
      security_answer_hash: account.securityAnswerHash
    };

    const { data: existing, error: fetchErr } = await supabaseClient
      .from(ADMIN_ACCOUNTS_TABLE)
      .select('id')
      .limit(1)
      .maybeSingle();
    if(fetchErr) throw fetchErr;

    if(existing && existing.id){
      const { error } = await supabaseClient
        .from(ADMIN_ACCOUNTS_TABLE)
        .update(row)
        .eq('id', existing.id);
      if(error) throw error;
    }else{
      const { error } = await supabaseClient
        .from(ADMIN_ACCOUNTS_TABLE)
        .insert([row]);
      if(error) throw error;
    }
  }

  // Deletes every row in admin_accounts (there's only ever meant to be
  // one). Used by "reset admin account" / "create new account instead" —
  // both of which now affect the shared account for every device, not
  // just this browser.
  async function deleteAdminAccount(){
    const { error } = await supabaseClient
      .from(ADMIN_ACCOUNTS_TABLE)
      .delete()
      .not('id', 'is', null);
    if(error) throw error;
  }

  function isLoggedIn(){ return sessionStorage.getItem(ADMIN_SESSION_KEY)==='true'; }
  function setLoggedIn(v){ if(v) sessionStorage.setItem(ADMIN_SESSION_KEY,'true'); else sessionStorage.removeItem(ADMIN_SESSION_KEY); }
  function normAnswer(s){ return s.trim().toLowerCase(); }

  const adminGate = document.getElementById('admin-gate');
  const adminDashboard = document.getElementById('admin-dashboard');
  const panelSignup = document.getElementById('panel-signup');
  const panelLogin = document.getElementById('panel-login');
  const panelForgot = document.getElementById('panel-forgot');

  function showGatePanel(which){
    panelSignup.hidden = which!=='signup';
    panelLogin.hidden = which!=='login';
    panelForgot.hidden = which!=='forgot';
    if(which==='forgot'){
      document.getElementById('forgotStep1Form').hidden = false;
      document.getElementById('forgotStep2Form').hidden = true;
      document.getElementById('forgotStep1Error').textContent = '';
      document.getElementById('forgotStep2Error').textContent = '';
    }
  }

  function enterDashboard(){
    adminGate.hidden = true;
    adminDashboard.hidden = false;
    refreshAdmin();
  }

  // ---- Live clock (Admin Dashboard header) ----
  function startLiveClock(){
    const dateEl = document.getElementById('liveClockDate');
    const timeEl = document.getElementById('liveClockTime');
    if(!dateEl || !timeEl) return;
    function tick(){
      const now = new Date();
      dateEl.textContent = now.toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric', year:'numeric' });
      timeEl.textContent = now.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', second:'2-digit' });
    }
    tick();
    setInterval(tick, 1000);
  }

  async function renderAdminGate(){
    adminDashboard.hidden = true;
    adminGate.hidden = false;
    const account = await getAdminAccount();
    if(!account){
      showGatePanel('signup');
      document.getElementById('signupError').textContent = '';
    }else{
      showGatePanel('login');
      document.getElementById('loginError').textContent='';
    }
  }

  // Sign up
  document.getElementById('suQuestion').addEventListener('change', (e)=>{
    document.getElementById('suCustomQWrap').hidden = e.target.value !== 'Custom question...';
  });
  document.getElementById('signupForm').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const errEl = document.getElementById('signupError');
    errEl.textContent = '';
    const username = document.getElementById('suUsername').value.trim();
    const password = document.getElementById('suPassword').value;
    const password2 = document.getElementById('suPassword2').value;
    const qSelect = document.getElementById('suQuestion').value;
    const question = qSelect==='Custom question...' ? document.getElementById('suCustomQ').value.trim() : qSelect;
    const answer = document.getElementById('suAnswer').value;

    if(!username || !password || !question || !answer){ errEl.textContent = 'Please fill in every field.'; return; }
    if(password.length < 6){ errEl.textContent = 'Password must be at least 6 characters.'; return; }
    if(password !== password2){ errEl.textContent = 'Passwords do not match.'; return; }

    try{
      const passwordHash = await sha256(password);
      const securityAnswerHash = await sha256(normAnswer(answer));
      await saveAdminAccount({ username, passwordHash, securityQuestion: question, securityAnswerHash, createdAt: new Date().toISOString() });
      setLoggedIn(true);
      document.getElementById('signupForm').reset();
      document.getElementById('suCustomQWrap').hidden = true;
      enterDashboard();
    }catch(err){
      console.error('Signup failed:', err);
      errEl.textContent = 'Could not create account: ' + (err && err.message ? err.message : 'unknown error');
    }
  });

  // Log in
  document.getElementById('loginForm').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    errEl.textContent = '';
    const username = document.getElementById('liUsername').value.trim();
    const password = document.getElementById('liPassword').value;
    try{
      const account = await getAdminAccount();
      if(!account){ errEl.textContent = 'No admin account found. Someone needs to create one first.'; return; }
      const passwordHash = await sha256(password);
      if(username !== account.username || passwordHash !== account.passwordHash){
        errEl.textContent = 'Incorrect username or password.';
        return;
      }
      setLoggedIn(true);
      document.getElementById('loginForm').reset();
      enterDashboard();
    }catch(err){
      console.error('Login failed:', err);
      errEl.textContent = 'Login error: ' + (err && err.message ? err.message : 'unknown error');
    }
  });

  document.getElementById('goForgotLink').addEventListener('click', ()=> showGatePanel('forgot'));
  document.getElementById('goLoginFromForgot').addEventListener('click', ()=> showGatePanel('login'));
  document.getElementById('goLoginFromSignup').addEventListener('click', ()=> showGatePanel('login'));
  document.getElementById('goForgotFromSignup').addEventListener('click', ()=> showGatePanel('forgot'));

  // Forgot password — step 1: look up account & show the security question
  let forgotAccountRef = null;
  document.getElementById('forgotStep1Form').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const errEl = document.getElementById('forgotStep1Error');
    errEl.textContent = '';
    const username = document.getElementById('fpUsername').value.trim();
    const account = await getAdminAccount();
    if(!account || username !== account.username){
      errEl.textContent = 'No admin account matches that username.';
      return;
    }
    forgotAccountRef = account;
    document.getElementById('fpQuestionText').textContent = account.securityQuestion;
    document.getElementById('forgotStep1Form').hidden = true;
    document.getElementById('forgotStep2Form').hidden = false;
  });

  // Forgot password — step 2: verify answer & set new password
  document.getElementById('forgotStep2Form').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const errEl = document.getElementById('forgotStep2Error');
    errEl.textContent = '';
    const answer = document.getElementById('fpAnswer').value;
    const newPassword = document.getElementById('fpNewPassword').value;
    const newPassword2 = document.getElementById('fpNewPassword2').value;

    if(newPassword.length < 6){ errEl.textContent = 'Password must be at least 6 characters.'; return; }
    if(newPassword !== newPassword2){ errEl.textContent = 'Passwords do not match.'; return; }

    try{
      const answerHash = await sha256(normAnswer(answer));
      if(answerHash !== forgotAccountRef.securityAnswerHash){
        errEl.textContent = 'That answer does not match our records.';
        return;
      }
      const newPasswordHash = await sha256(newPassword);
      const updated = Object.assign({}, forgotAccountRef, { passwordHash: newPasswordHash });
      await saveAdminAccount(updated);
      document.getElementById('forgotStep2Form').reset();
      document.getElementById('fpUsername').value = '';
      alert('Password reset. Please log in with your new password.');
      showGatePanel('login');
    }catch(err){
      console.error('Password reset failed:', err);
      errEl.textContent = 'Reset error: ' + (err && err.message ? err.message : 'unknown error');
    }
  });

  // Reset the whole admin account (keeps visit records intact). This now
  // affects the shared Supabase account, so it changes the login for
  // every device — not just this one. Uses an inline two-click confirm
  // instead of window.confirm(), since native confirm dialogs are
  // silently blocked in some sandboxed/embedded preview contexts, which
  // would make this button appear to do nothing.
  const resetAccountLinkBtn = document.getElementById('resetAccountLink');
  const resetAccountLinkLabel = resetAccountLinkBtn.textContent;
  let resetAccountArmed = false;
  let resetAccountTimer = null;

  resetAccountLinkBtn.addEventListener('click', async ()=>{
    if(!resetAccountArmed){
      resetAccountArmed = true;
      resetAccountLinkBtn.textContent = 'Click again to confirm reset';
      clearTimeout(resetAccountTimer);
      resetAccountTimer = setTimeout(()=>{
        resetAccountArmed = false;
        resetAccountLinkBtn.textContent = resetAccountLinkLabel;
      }, 4000);
      return;
    }

    clearTimeout(resetAccountTimer);
    resetAccountArmed = false;
    resetAccountLinkBtn.textContent = resetAccountLinkLabel;

    try{
      await deleteAdminAccount();
      setLoggedIn(false);
      renderAdminGate();
    }catch(err){
      console.error('Reset admin account failed:', err);
      document.getElementById('forgotStep1Error').textContent = 'Reset failed: ' + (err && err.message ? err.message : 'unknown error');
    }
  });

  // Same reset, offered directly from the login screen for convenience.
  const goSignupFromLoginBtn = document.getElementById('goSignupFromLogin');
  const goSignupFromLoginLabel = goSignupFromLoginBtn.textContent;
  let signupResetArmed = false;
  let signupResetTimer = null;

  goSignupFromLoginBtn.addEventListener('click', async ()=>{
    if(!signupResetArmed){
      signupResetArmed = true;
      goSignupFromLoginBtn.textContent = 'Click again to confirm — this replaces your login';
      goSignupFromLoginBtn.classList.add('is-confirming');
      clearTimeout(signupResetTimer);
      signupResetTimer = setTimeout(()=>{
        signupResetArmed = false;
        goSignupFromLoginBtn.textContent = goSignupFromLoginLabel;
        goSignupFromLoginBtn.classList.remove('is-confirming');
      }, 4000);
      return;
    }

    clearTimeout(signupResetTimer);
    signupResetArmed = false;
    goSignupFromLoginBtn.textContent = goSignupFromLoginLabel;
    goSignupFromLoginBtn.classList.remove('is-confirming');

    try{
      await deleteAdminAccount();
      setLoggedIn(false);
      renderAdminGate();
    }catch(err){
      console.error('Create new account (reset) failed:', err);
      document.getElementById('loginError').textContent = 'Reset failed: ' + (err && err.message ? err.message : 'unknown error');
    }
  });

  document.getElementById('logoutLink').addEventListener('click', ()=>{
    setLoggedIn(false);
    renderAdminGate();
  });

  // ============================================================
  // VIEW SWITCHING
  // ============================================================
  const viewSurvey = document.getElementById('view-survey');
  const viewAdmin = document.getElementById('view-admin');
  const tabSurvey = document.getElementById('tabSurvey');
  const tabAdmin = document.getElementById('tabAdmin');
  const surveyScoreBadge = document.getElementById('surveyScoreBadge');

  function showSurvey(){
    viewSurvey.hidden = false;
    viewAdmin.hidden = true;
    tabSurvey.classList.add('active');
    tabAdmin.classList.remove('active');
    surveyScoreBadge.hidden = false;
  }
  async function showAdmin(){
    viewSurvey.hidden = true;
    viewAdmin.hidden = false;
    tabAdmin.classList.add('active');
    tabSurvey.classList.remove('active');
    surveyScoreBadge.hidden = true;
    if(isLoggedIn() && await getAdminAccount()){
      enterDashboard();
    } else {
      renderAdminGate();
    }
  }

  tabSurvey.addEventListener('click', showSurvey);
  tabAdmin.addEventListener('click', showAdmin);
  document.getElementById('goAdminLink').addEventListener('click', showAdmin);
  document.getElementById('goSurveyLink').addEventListener('click', showSurvey);

  // ---- Init ----
  showSurvey();
  refreshScore();
  startLiveClock();
})();
