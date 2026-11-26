/* PilotCore anonymous visitor breadcrumbs. */
(function (root) {
  'use strict';
  if (root.PilotCoreVisitor) return;
  const attributionKeys = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','gbraid','wbraid','fbclid','msclkid','keyword','matchtype','device','network','google_ads_account_id','google_ads_campaign_id','google_ads_ad_group_id','google_ads_ad_id'];
  const choices = new Set(['year','make','model','part','parttype','state','city']);
  const eventKinds = new Set(['page_view','section_view','click','change','form_start','form_submit','form_invalid','form_error','form_step','conversion','exit']);
  const clean = (value, max = 160) => String(value || '').replace(/[\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0,max);
  const redact = value => clean(value,300).replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g,'[email]').replace(/\b[A-HJ-NPR-Z0-9]{17}\b/gi,'[VIN]').replace(/(?:\+?\d[\d ().-]{6,}\d)/g,'[number]').slice(0,160);
  function targetUrl(value) {
    if (!value) return '';
    if (/^(tel|mailto):/i.test(value || '')) return value.split(':')[0].toLowerCase() + ':';
    if ((value || '').startsWith('#')) return /^#[a-z][a-z0-9_-]{0,99}$/i.test(value) ? value : '#';
    try {
      const url = new URL(value, root.location.origin);
      return ['https:','http:'].includes(url.protocol) ? url.origin + url.pathname : '';
    } catch { return ''; }
  }
  function elementKey(element) {
    const named = element.dataset?.activityKey || element.id || element.getAttribute?.('name');
    if (named) return clean(named,250);
    const parts = [];
    let node = element;
    for (let level = 0; node && level < 5; level++, node = node.parentElement) {
      const tag = (node.tagName || 'element').toLowerCase();
      if (node.id) { parts.unshift(tag + '#' + clean(node.id,80)); break; }
      const index = node.parentElement ? Array.from(node.parentElement.children).indexOf(node) + 1 : 1;
      parts.unshift(tag + ':nth-child(' + index + ')');
    }
    return clean(parts.join(' > '),250);
  }
  function describeTarget(target) {
    const initial = target?.nodeType === 3 ? target.parentElement : target;
    if (!initial?.closest) return {};
    const element = initial.closest('a,button,input,select,textarea,summary,[role="button"],[role="link"],[data-activity-key],[onclick]') || initial;
    const tag = (element.tagName || '').toLowerCase();
    const form = element.form || element.closest('form');
    const article = element.closest('article');
    const section = element.closest('section[id]');
    const publicName = article?.querySelector('h3,h4')?.textContent;
    const interactive = ['a','button','summary'].includes(tag) || ['button','link'].includes(element.getAttribute('role'));
    const label = element.dataset?.activityLabel || element.getAttribute('aria-label') || element.getAttribute('title') || (interactive ? element.textContent : '');
    return {
      element_key: clean([article?.dataset?.activityKey,elementKey(element)].filter(Boolean).join(' > '),250),
      element_label: redact([label, publicName].filter(Boolean).join(' · ')),
      element_kind: tag + (element.getAttribute('type') ? ':' + element.getAttribute('type') : ''),
      target_url: targetUrl(element.getAttribute('href') || ''),
      section: clean(section?.id,100),
      form_id: clean(form?.dataset?.activityForm || form?.id || (form ? elementKey(form) : ''),120),
      step: clean(form?.dataset?.activityStep,40),
      field_name: clean(element.getAttribute('name') || element.dataset?.activityField || element.id,120),
      choice: clean(element.dataset?.activityValue,160),
    };
  }
  function classify(referrer, attribution) {
    const medium = (attribution.utm_medium || '').toLowerCase();
    if (['cpc','ppc','paid','paid_search','display','paid_social','retargeting'].includes(medium) || ['gclid','gbraid','wbraid','msclkid'].some(key => attribution[key])) return 'Paid';
    if (['google_maps','google_business_profile','google_business','gbp'].includes((attribution.utm_source || '').toLowerCase())) return 'Google Maps / Business Profile';
    try {
      const host = new URL(referrer).hostname;
      if (/(^|\.)(google\.[a-z.]+|bing\.com|yahoo\.com|duckduckgo\.com)$/.test(host)) return 'Organic Search';
      if (host.replace(/^www\./,'') !== root.location.hostname.replace(/^www\./,'')) return 'Referral';
    } catch {}
    return attribution.utm_source || medium ? 'Campaign / Other' : 'Direct / Unknown';
  }
  let started = false, queue = [], sequence = 0, pageId = '', currentSession = null, retryAt = 0;
  const sending = new Set();
  const memory = {};
  const storage = name => { try { return root[name]; } catch { return null; } };
  const sectionName = value => /^[a-z][a-z0-9_-]{0,99}$/i.test(value || '') ? value : '';
  const read = (storage, key) => {
    try { return JSON.parse(storage.getItem(key) || 'null'); } catch { return memory[key] || null; }
  };
  const save = (storage, key, value) => {
    memory[key] = value;
    try { storage.setItem(key,JSON.stringify(value)); } catch {}
  };
  const uuid = () => root.crypto.randomUUID();
  function session() {
    const now = Date.now();
    let visitor = read(storage('localStorage'),'pilotcore_visitor');
    if (!visitor?.id || now - visitor.created > 31 * 86400000) {
      visitor = {id:uuid(),created:now};
      save(storage('localStorage'),'pilotcore_visitor',visitor);
    }
    let value = read(storage('sessionStorage'),'pilotcore_visit');
    if (!value?.id || now - value.last > 30 * 60000) {
      const attribution = {};
      const params = new URLSearchParams(root.location.search);
      attributionKeys.forEach(key => { const value = params.get(key); if (value) attribution[key] = clean(value,180); });
      const landingFilters = {};
      for (const key of ['year','make','model','part','q','state','city']) {
        if (params.has(key)) landingFilters[key] = key === 'q' ? redact(params.get(key)) : clean(params.get(key));
      }
      let referrer = '';
      try { referrer = new URL(root.document.referrer).origin; } catch {}
      value = {id:uuid(),visitor_id:visitor.id,last:now,landing_page:root.location.pathname,
        referrer,attribution,landing_filters:landingFilters,traffic_channel:classify(referrer,attribution)};
    }
    value.last = now;
    save(storage('sessionStorage'),'pilotcore_visit',value);
    return value;
  }
  function record(kind, details = {}) {
    if (!started || !eventKinds.has(kind)) return;
    const context = session();
    if (currentSession && currentSession !== context.id && kind !== 'page_view') {
      currentSession = context.id;
      record('page_view');
    }
    currentSession = context.id;
    const event = {event_id:uuid(),page_id:pageId,sequence:++sequence,
      occurred_at:new Date().toISOString(),kind,page_path:root.location.pathname,...details};
    queue.push({context,event});
    save(storage('sessionStorage'),'pilotcore_pending_activity',queue);
    if (queue.length >= 10) void flush();
  }
  async function flush(force = false) {
    if (Date.now() < retryAt) return;
    if (sending.size && !force) return;
    const available = queue.filter(item => !sending.has(item.event.event_id));
    if (!available.length) return;
    const first = available[0].context;
    const pending = [];
    for (const item of available) {
      if (pending.length >= 10 || item.context.id !== first.id) break;
      pending.push(item);
    }
    pending.forEach(item => sending.add(item.event.event_id));
    const batch = {visitor_id:first.visitor_id,session_id:first.id,landing_page:first.landing_page,
      referrer:first.referrer,traffic_channel:first.traffic_channel,attribution:first.attribution,
      landing_filters:first.landing_filters || {},events:pending.map(item => item.event)};
    try {
      const response = await root.fetch('/api/visitor-activity',{method:'POST',keepalive:true,
        headers:{'content-type':'application/json','x-client-timezone':Intl.DateTimeFormat().resolvedOptions().timeZone},
        body:JSON.stringify(batch)});
      if (response.status === 429) {
        const raw = response.headers.get('retry-after') || '';
        const seconds = /^\d{1,6}$/.test(raw) ? Math.max(1,Math.min(86400,Number(raw))) : 60;
        retryAt = Math.max(retryAt,Date.now() + seconds * 1000);
        save(storage('sessionStorage'),'pilotcore_activity_retry_at',retryAt);
      }
      if (response.ok) {
        if (retryAt <= Date.now()) {
          retryAt = 0;
          save(storage('sessionStorage'),'pilotcore_activity_retry_at',0);
        }
        const acknowledged = new Set(pending.map(item => item.event.event_id));
        queue = queue.filter(item => !acknowledged.has(item.event.event_id));
        save(storage('sessionStorage'),'pilotcore_pending_activity',queue);
      }
    } catch {}
    finally { pending.forEach(item => sending.delete(item.event.event_id)); }
  }
  function start() {
    if (started || !root.document?.addEventListener || !/^https?:$/.test(root.location.protocol)) return;
    started = true;
    pageId = uuid();
    retryAt = Math.max(0,Math.min(Number(read(storage('sessionStorage'),'pilotcore_activity_retry_at')) || 0,Date.now()+86400000));
    const restored = read(storage('sessionStorage'),'pilotcore_pending_activity');
    queue = Array.isArray(restored) ? restored.filter(item => item?.context?.id && item?.event?.event_id) : [];
    const formsStarted = new WeakSet();
    root.document.addEventListener('click', event => record('click',describeTarget(event.target)),true);
    root.document.addEventListener('pointerdown', event => {
      const disabled = event.target?.closest?.('button:disabled,input:disabled,[aria-disabled="true"]');
      if (disabled) record('click',{...describeTarget(disabled),outcome:'disabled_control'});
    },true);
    root.document.addEventListener('auxclick', event => record('click',describeTarget(event.target)),true);
    root.document.addEventListener('focusin', event => {
      const form = event.target?.form || event.target?.closest?.('form');
      if (form && !formsStarted.has(form)) {
        formsStarted.add(form);
        record('form_start',describeTarget(event.target));
      }
    },true);
    root.document.addEventListener('change', event => {
      const element = event.target;
      const details = describeTarget(element);
      details.has_value = ['checkbox','radio'].includes(element.type) ? Boolean(element.checked) : Boolean(element.value);
      if (element.tagName === 'SELECT' && choices.has(details.field_name.toLowerCase())) details.choice = clean(element.value);
      if (element.dataset?.activitySearch === 'true') details.search_term = redact(element.value);
      if (['checkbox','radio'].includes(element.type)) details.choice = element.checked ? 'checked' : 'unchecked';
      record('change',details);
    },true);
    root.document.addEventListener('submit',event => record('form_submit',describeTarget(event.target)),true);
    root.document.addEventListener('invalid',event => record('form_invalid',describeTarget(event.target)),true);
    let previous = root.location.pathname + root.location.search + root.location.hash;
    const navigation = () => {
      const next = root.location.pathname + root.location.search + root.location.hash;
      if (next === previous) return;
      const samePage = next.split(/[?#]/)[0] === previous.split(/[?#]/)[0];
      previous = next;
      record(samePage ? 'section_view' : 'page_view', {section:sectionName(root.location.hash.slice(1))});
      void flush();
    };
    for (const method of ['pushState','replaceState']) {
      const original = root.history[method];
      root.history[method] = function () {
        const result = original.apply(this,arguments);
        navigation();
        return result;
      };
    }
    root.addEventListener('popstate',navigation);
    root.addEventListener('hashchange',navigation);
    root.addEventListener('pagehide',() => { record('exit'); void flush(true); });
    root.addEventListener('pageshow',event => { if (event.persisted) { record('page_view'); void flush(); } });
    root.document.addEventListener('visibilitychange',() => { if (root.document.visibilityState === 'hidden') void flush(); });
    root.setInterval(() => void flush(),3000);
    record('page_view',{section:sectionName(root.location.hash.slice(1))});
    void flush();
  }
  root.PilotCoreVisitor = {start,record,describeTarget,redact,targetUrl,classify,flush};
  start();
})(globalThis);


