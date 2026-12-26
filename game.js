(() => {
  const jobs = [
    { slug:'tiny-tasks', title:'A tiny task app.', brief:'“I keep forgetting the little things. Make them impossible to miss.”', reward:240, hours:72, features:['ui','storage'], fixes:[], hint:'A task app needs somewhere to show your list and somewhere to keep it. Try `code add ui` and `code add storage`.' },
    { slug:'pocket-budget', title:'Make money make sense.', brief:'“I want to see where my paycheck goes before it disappears.”', reward:420, hours:72, features:['ui','storage','charts'], fixes:['validation'], hint:'Charts make spending visible. Validate every amount before saving it: `code fix validation`.' },
    { slug:'signal-chat', title:'A quieter kind of chat.', brief:'“A little group chat for my climbing crew. Private, fast, no noise.”', reward:680, hours:96, features:['ui','auth','realtime'], fixes:['encryption'], hint:'Private messages need accounts, live delivery, and encryption. `code add auth`, `code add realtime`, `code fix encryption`.' },
    { slug:'night-market', title:'The neighborhood night market.', brief:'“Help six tiny shops sell their handmade stuff online.”', reward:1100, hours:120, features:['ui','payments','inventory','analytics'], fixes:['input-sanitization'], hint:'Payments, stock, and insights make the shop work. Sanitize customer input with `code fix input-sanitization`.' }
  ];
  const featureData = {
    ui:{label:'Interface', command:'ui', cost:7, snippet:"  render: () => mount('#app'),"},
    storage:{label:'Local storage', command:'storage', cost:7, snippet:"  storage: createStore('local'),"},
    charts:{label:'Spending charts', command:'charts', cost:7, snippet:'  charts: drawMonthlySummary(data),'},
    auth:{label:'User accounts', command:'auth', cost:8, snippet:'  auth: sessionProvider({ provider: "local" }),'},
    realtime:{label:'Live messaging', command:'realtime', cost:8, snippet:'  sync: connectRealtime({ presence: true }),'},
    payments:{label:'Secure payments', command:'payments', cost:9, snippet:'  checkout: createCheckout({ currency: "USD" }),'},
    inventory:{label:'Shop inventory', command:'inventory', cost:8, snippet:'  inventory: trackStock({ reserveOnCheckout: true }),'},
    analytics:{label:'Shop analytics', command:'analytics', cost:7, snippet:'  analytics: summarizeSales({ interval: "week" }),'}
  };
  const fixData = {
    validation:{label:'Input validation',cost:5,snippet:'  validate: (amount) => Number.isFinite(amount) && amount >= 0,'},
    encryption:{label:'Message encryption',cost:6,snippet:'  encrypt: (message) => crypto.seal(message, sessionKey),'},
    'input-sanitization':{label:'Input sanitization',cost:6,snippet:'  sanitize: (value) => escapeHtml(normalize(value)),'}
  };
  const aliases = {interface:'ui',screen:'ui',database:'storage',persist:'storage',chart:'charts',accounts:'auth',login:'auth',sync:'realtime',live:'realtime',payment:'payments',stock:'inventory',insights:'analytics',sanitize:'input-sanitization',security:'input-sanitization',validation:'validation',encryption:'encryption'};
  const $ = id => document.getElementById(id);
  const output = $('terminalOutput');
  const input = $('commandInput');
  const storageKey = 'patchwork-save-v1';
  let state = freshState();
  let history = [];
  let historyIndex = 0;
  let toastTimer;

  function freshState(){ return {job:0, completed:[],features:[],fixes:[],hoursLeft:72,elapsed:0,tests:false,built:false,shipped:false,rep:0,cash:0}; }
  function current(){ return jobs[state.job]; }
  function save(){ try{localStorage.setItem(storageKey,JSON.stringify(state));}catch(_){} }
  function load(){
    try{ const saved=JSON.parse(localStorage.getItem(storageKey)); if(saved&&Number.isInteger(saved.job)&&saved.job<jobs.length){state={...freshState(),...saved};const j=current();state.features=(state.features||[]).filter(k=>j.features.includes(k));state.fixes=(state.fixes||[]).filter(k=>j.fixes.includes(k));state.hoursLeft=Number.isFinite(state.hoursLeft)?state.hoursLeft:j.hours; } }catch(_){}
  }
  function line(text='',kind='normal'){
    const el=document.createElement('div'); el.className='terminal-line '+kind; el.textContent=text; output.appendChild(el); output.scrollTop=output.scrollHeight;
  }
  function blank(){const el=document.createElement('div');el.className='terminal-spacer';output.appendChild(el);output.scrollTop=output.scrollHeight;}
  function printLines(lines){lines.forEach(item=>line(item.text,item.kind||'normal'));}
  function cmdLine(command){line(`junior@patchwork:~/projects/${current().slug}$ ${command}`,'command');}
  function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2100);}
  function spend(hours){state.hoursLeft=Math.max(0,state.hoursLeft-hours);state.elapsed+=hours;}
  function render(){
    const job=current();
    ['workspaceName','projectTitle','crumbName','promptName'].forEach(id=>$(id).textContent=job.slug);
    $('jobIndex').textContent=`${String(state.job+1).padStart(2,'0')} / ${String(jobs.length).padStart(2,'0')}`;
    $('jobTitle').textContent=job.title;$('jobBrief').textContent=job.brief;$('reward').textContent=`$${job.reward}`;
    $('hintText').textContent=job.hint;$('repValue').textContent=String(state.rep).padStart(2,'0');$('repBar').style.width=`${Math.min(100,state.rep)}%`;
    const d=Math.ceil(state.hoursLeft/24);$('deadline').textContent=state.shipped?'contract complete':`${d} day${d===1?'':'s'} left`;
    const total=job.features.length+job.fixes.length+3;
    const done=state.features.length+state.fixes.length+(state.tests?1:0)+(state.built?1:0)+(state.shipped?1:0);
    $('progressCount').textContent=`${done} / ${total}`;
    $('taskList').replaceChildren();
    job.features.forEach(key=>taskRow(featureData[key].label,`code add ${key}`,state.features.includes(key)));
    job.fixes.forEach(key=>taskRow(fixData[key].label,`code fix ${key}`,state.fixes.includes(key)));
    taskRow('Run the test suite','test',state.tests);taskRow('Build the app','build',state.built);taskRow('Ship it to the world','ship',state.shipped);
    $('nextButton').hidden=!state.shipped;$('nextButton').innerHTML=state.job===jobs.length-1?'Campaign complete <span>✦</span>':'Next contract <span>→</span>';$('sourceState').textContent=state.built?'BUILD PASSED':(state.features.length||state.fixes.length?'EDITED':'UNSAVED');$('sourceState').className='source-state'+(state.built?' clean':'');
    $('clockText').textContent=clockText();updateCode();save();
  }
  function taskRow(label,command,done){const row=document.createElement('button');row.type='button';row.className='task-row'+(done?' done':'');row.innerHTML=`<span class="task-check">${done?'✓':''}</span><span class="task-name"></span><span class="task-meta"></span>`;row.querySelector('.task-name').textContent=label;row.querySelector('.task-meta').textContent=done?'DONE':'RUN';row.title=`Type: ${command}`;row.addEventListener('click',()=>{input.value=command;input.focus();});$('taskList').appendChild(row);}
  function clockText(){const start=9*60;const total=start+state.elapsed*60;const day=1+Math.floor(total/(24*60));let h=Math.floor((total%(24*60))/60),m=Math.floor(total%60);const am=h<12?'AM':'PM';h=h%12||12;return `DAY ${String(day).padStart(2,'0')} · ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')} ${am}`;}
  function updateCode(){
    const job=current();let rows=[`// ${job.title.replace(/[“”]/g,'').replace(/\.$/,'')}`,`// built by junior dev · patchwork studio`,'',`const app = {`,`  name: '${job.slug}',`];
    state.features.forEach(k=>rows.push(featureData[k].snippet));state.fixes.forEach(k=>rows.push(fixData[k].snippet));
    if(!state.features.length&&!state.fixes.length){rows.push(`  status: 'waiting for code'`);}else{rows.push(`  status: '${state.built?'ready to ship':state.tests?'tests passing':'in development'}'`);}
    rows.push('};');$('codePreview').textContent=rows.join('\n');$('lineCount').textContent=`${rows.length} lines`;
  }
  function boot(){load();render();if(state.shipped)printLines([{text:'Workspace restored. This contract is complete. Use “Next contract” to keep building.',kind:'success'}]);else if(state.features.length||state.fixes.length){printLines([{text:`Workspace restored · ${state.features.length+state.fixes.length} implementation(s) saved.`,kind:'success'},{text:'Type `status` to check your build, or `help` for commands.',kind:'muted'}]);}else{printLines([{text:'PATCHWORK OS 2.4.1  ·  independent app studio',kind:'info'},{text:'Welcome back, builder. Your first client is waiting.',kind:'normal'},{text:'Try `help` to see your toolkit, or click a checklist item to run it.',kind:'muted'}]);}input.focus();}
  function help(){printLines([{text:'AVAILABLE COMMANDS',kind:'info'},{text:'  ls                         list project files'},{text:'  cat brief.md               read the client request'},{text:'  code add <feature>         implement a feature'},{text:'  code fix <issue>           patch a known issue'},{text:'  test                       run checks against your brief'},{text:'  build                      compile your app after tests pass'},{text:'  ship                       deliver the finished contract'},{text:'  status  ·  hint  ·  clear'},{text:'Feature and fix names appear on your sprint board.',kind:'muted'}]);}
  function taskCommand(action,key){
    const type=action==='add'?'feature':'fix';const book=type==='feature'?featureData:fixData;const required=type==='feature'?current().features:current().fixes;const label=book[key]?.label||key;
    if(!book[key]){line(`unknown ${type}: ${key}. Try: ${Object.keys(book).join(', ')}`,'error');return;}
    if(!required.includes(key)){line(`That isn't part of this client's brief. Keep scope tight, builder.`,'error');spend(1);return;}
    if(state[type==='feature'?'features':'fixes'].includes(key)){line(`${label} is already in the project.`,'muted');return;}
    if(state.shipped){line('This contract is already shipped. Start the next one!','error');return;}
    state[type==='feature'?'features':'fixes'].push(key);spend(book[key].cost);state.tests=false;state.built=false;
    line(`✓ ${label} implemented.`, 'success');line(`  ${book[key].cost}h logged · ${Math.ceil(state.hoursLeft/24)} day(s) left on the contract.`,'muted');
  }
  function runTest(){
    if(state.shipped){line('This release is already out in the world.','muted');return;}
    spend(4);const missing=current().features.filter(k=>!state.features.includes(k));const unpatched=current().fixes.filter(k=>!state.fixes.includes(k));
    line('Running tests against the client brief...','info');
    if(missing.length||unpatched.length){state.tests=false;state.built=false;line(`✗ ${missing.length+unpatched.length} requirement(s) still missing.`,'error');if(missing.length)line(`  Features: ${missing.map(k=>featureData[k].label).join(', ')}`,'muted');if(unpatched.length)line(`  Fixes: ${unpatched.map(k=>fixData[k].label).join(', ')}`,'muted');line('  Check the sprint board, then run `test` again.','muted');}
    else{state.tests=true;state.built=false;line('✓ All checks passed. No regressions. Looking good!','success');}
  }
  function runBuild(){
    if(state.shipped){line('Already shipped. No rebuild needed.','muted');return;}
    if(!state.tests){line('Build blocked: run `test` and get a green suite first.','error');return;}
    spend(1);state.built=true;line(`✓ Production build complete · ${current().slug}.bundle.js`,'success');line('  0 warnings · 0 vulnerabilities · ready to ship.','muted');
  }
  function ship(){
    if(state.shipped){line('This contract has already shipped!','muted');return;}
    if(!state.built){line('Nothing to ship yet. Get a green test run, then `build` first.','error');return;}
    state.shipped=true;const onTime=state.hoursLeft>0;const grade=onTime?(state.hoursLeft>current().hours*.48?'A':'B'):'C';const earnedRep=grade==='A'?18:grade==='B'?12:6;state.rep=Math.min(100,state.rep+earnedRep);state.cash+=current().reward;line(`🚀 Shipped ${current().slug} to production!`,'success');line(`  Contract paid $${current().reward} · grade ${grade} · +${earnedRep} reputation.`,'success');line(onTime?'  Your client is already sharing it with friends.':'  A little past deadline, but shipped is better than perfect.','muted');blank();line(state.job===jobs.length-1?'Campaign complete! You built a whole studio from scratch.':'Your next client is ready when you are. Click “Next contract” to continue.','info');
    if(state.job===jobs.length-1)showVictory();
  }
  function showVictory(){
    $('victoryContracts').textContent=String(jobs.length).padStart(2,'0');
    $('victoryCash').textContent=`$${state.cash}`;
    $('victoryRep').textContent=String(state.rep).padStart(2,'0');
    $('victoryModal').hidden=false;
  }
  function closeVictory(){ $('victoryModal').hidden=true; }
  function resetCampaign(){
    state=freshState();output.replaceChildren();render();
    closeVictory();
    printLines([{text:'Fresh workspace created. Ready when you are, builder.',kind:'success'},{text:'Type `help` to get started.',kind:'muted'}]);input.focus();
  }
  function status(){const j=current();line(`${j.slug} · ${state.features.length}/${j.features.length} features · ${state.fixes.length}/${j.fixes.length} fixes`,'info');line(`Tests: ${state.tests?'PASS':'not run'} · Build: ${state.built?'READY':'not built'} · Contract: ${state.shipped?'SHIPPED':'active'}`,'normal');line(`Time remaining: ${Math.floor(state.hoursLeft)}h · payout: $${j.reward} · reputation: ${state.rep}`,'muted');}
  function execute(raw){const command=raw.trim();if(!command)return;history.push(command);historyIndex=history.length;cmdLine(command);const bits=command.toLowerCase().split(/\s+/);const base=bits[0];
    if(base==='help'||base==='--help')help();
    else if(base==='ls')printLines([{text:'brief.md   src/   src/app.js   tests/   package.json',kind:'info'}]);
    else if(base==='cat'&&bits[1]==='brief.md')printLines([{text:`CLIENT BRIEF — ${current().slug}`,kind:'info'},{text:current().brief},{text:`Payout: $${current().reward} · Deadline: ${Math.ceil(current().hours/24)} days`},{text:`Needs: ${current().features.map(k=>featureData[k].label).concat(current().fixes.map(k=>fixData[k].label)).join(' · ')}`,'kind':'muted'}]);
    else if(base==='cat'&&(bits[1]==='src/app.js'||bits[1]==='src/')){printLines($('codePreview').textContent.split('\n').map(t=>({text:t,kind:t.startsWith('//')?'muted':'normal'})));}
    else if(base==='cat')line(`cat: ${bits[1]||'missing filename'}: no such file`,'error');
    else if(base==='code'&&(bits[1]==='add'||bits[1]==='fix')){let key=bits.slice(2).join('-');key=aliases[key]||key;taskCommand(bits[1],key);}
    else if(base==='code'&&bits[1]===''){line('Usage: code add <feature>  or  code fix <issue>','error');}
    else if(base==='code')line('Usage: code add <feature>  or  code fix <issue>','error');
    else if(base==='test')runTest();else if(base==='build')runBuild();else if(base==='ship')ship();else if(base==='status')status();else if(base==='hint')line(current().hint,'info');else if(base==='clear')output.replaceChildren();else if(base==='sudo')line('Nice try. Good software ships without root privileges.','muted');else line(`command not found: ${bits[0]}. Type 'help' to see your toolkit.`,'error');
    render();
  }
  $('commandForm').addEventListener('submit',event=>{event.preventDefault();execute(input.value);input.value='';});
  input.addEventListener('keydown',event=>{
    if(event.key==='ArrowUp'){event.preventDefault();if(history.length){historyIndex=Math.max(0,historyIndex-1);input.value=history[historyIndex];}}
    else if(event.key==='ArrowDown'){event.preventDefault();historyIndex=Math.min(history.length,historyIndex+1);input.value=history[historyIndex]||'';}
    else if(event.key==='Tab'){event.preventDefault();const val=input.value.trim();const options=['help','ls','cat brief.md','code add ui','code add storage','code add charts','code add auth','code add realtime','code add payments','code add inventory','code add analytics','code fix validation','code fix encryption','code fix input-sanitization','test','build','ship','status','hint'];const match=options.find(o=>o.startsWith(val));if(match)input.value=match;}
  });
  $('nextButton').addEventListener('click',()=>{
    if(state.job>=jobs.length-1){toast('You completed the whole campaign. You are the app maker now.');return;}
    state.job++;const j=current();state.features=[];state.fixes=[];state.hoursLeft=j.hours;state.elapsed=0;state.tests=false;state.built=false;state.shipped=false;output.replaceChildren();render();printLines([{text:`New contract unlocked · ${j.slug}`,kind:'info'},{text:j.brief},{text:'Read `brief.md`, then check your sprint board. You’ve got this.',kind:'muted'}]);toast('New client joined your studio.');input.focus();
  });
  $('resetButton').addEventListener('click',()=>{if(!confirm('Reset your campaign and start over? Your saved progress will be erased.'))return;resetCampaign();});
  $('closeVictory').addEventListener('click',closeVictory);
  $('victoryReset').addEventListener('click',resetCampaign);
  $('victoryModal').addEventListener('click',event=>{if(event.target===event.currentTarget)closeVictory();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('victoryModal').hidden)closeVictory();});
  boot();
})();
