(function () {
  var COLOR = 2500, BASE = 25000;
  [].forEach.call(document.querySelectorAll('form[data-kind]'), function (form) {
    var msg = form.querySelector('[data-msg]'), kind = form.getAttribute('data-kind'), hook = form.getAttribute('data-hook'), backup = form.getAttribute('data-backup');
    var price = document.querySelector('[data-price]'), color = form.querySelector('[data-color]');
    // Only the explicitly versioned contact route uses the new queue. Legacy forms are unchanged.
    var queueContact = kind === 'contact' && hook === 'https://vibes-intake-preflight.mocotaro.chatgpt.site/live/contact';
    var currentContact = null;
    function submitContact(data) {
      var snapshot = JSON.stringify([data.name, data.email, data.message]);
      if (!currentContact || currentContact.snapshot !== snapshot) {
        if (!window.crypto || !window.crypto.randomUUID) { show(false, '時間をおいて再度お試しください。'); return; }
        currentContact = {snapshot: snapshot, id: window.crypto.randomUUID(), queueOK: false, mailAttempted: false, mailOK: false};
      }
      var state = currentContact, btn = form.querySelector('button[type=submit]'), label = btn.textContent;
      if (btn.disabled) return;
      btn.disabled = true; btn.textContent = '送信中…';
      function post(url, payload, check) {
        var options = {method:'POST', headers:{'Content-Type':'application/json','Accept':'application/json'}, body:JSON.stringify(payload)};
        if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) options.signal = AbortSignal.timeout(15000);
        return Promise.resolve().then(function () { return fetch(url, options); }).then(function (r) {
          if (!r.ok) return false; return r.json().then(check);
        }).catch(function () { return false; });
      }
      var record = {kind:'contact', submissionId:state.id, mailRoute:'BROWSER', name:data.name, email:data.email, message:data.message};
      function queue() {
        if (state.queueOK) return Promise.resolve(true);
        return post(hook, record, function (j) { return j.ok === true && j.accepted === true && j.receipt === state.id && j.mailRoute === 'BROWSER'; }).then(function (ok) { state.queueOK = ok; return ok; });
      }
      function mail() {
        if (state.mailAttempted || !backup) return Promise.resolve(state.mailOK);
        state.mailAttempted = true;
        return post('https://api.web3forms.com/submit', {access_key:backup, subject:'【お問い合わせ】VIBES BILLIARDS', from_name:'VIBES BILLIARDS フォーム', name:data.name, email:data.email, message:data.message, replyto:data.email, receipt_id:state.id}, function (j) { return j.success === true; }).then(function (ok) { state.mailOK = ok; return ok; });
      }
      // Independently preserve the email safety net even if the queue is unreachable.
      // The same receipt may be checked again, but an email attempt is never automatically repeated.
      Promise.all([queue(), mail()]).then(function () {
        return !state.queueOK && state.mailOK ? queue() : state.queueOK;
      }).then(function () {
        if (state.queueOK || state.mailOK) {
          show(true, '<b>お問い合わせを受け付けました。</b><br>通常1〜2営業日以内にご返信します。' + ((!state.queueOK || !state.mailOK) ? '<br>一部の通知経路を確認中です。再送は不要です。' : ''));
          currentContact = null; form.reset();
        } else {
          show(false, '受付状況を確認できませんでした。入力内容を変えず、もう一度送信すると受付を再確認できます。メールでご連絡の場合は info@vibesbilliards.com へ。');
        }
      }).finally(function () { btn.disabled = false; btn.textContent = label; });
    }

    function total() { return BASE + (color && /カラー/.test(color.value) ? COLOR : 0); }
    if (color && price) color.addEventListener('change', function () { price.textContent = '¥' + total().toLocaleString(); });
    if (location.hash && kind === 'order') { var el = document.getElementById(location.hash.slice(1)); if (el) { var s = el.querySelector('select,input'); if (s) setTimeout(function () { s.focus(); }, 300); } }
    function show(ok, html) { msg.hidden = false; msg.className = 'msg ' + (ok ? 'ok' : 'ng'); msg.innerHTML = html; msg.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = [].filter.call(form.querySelectorAll('[required]'), function (x) { return !String(x.value).trim(); });
      if (bad.length) { show(false, '未入力の項目があります。'); bad[0].focus(); return; }
      var data = { kind: kind, sentAt: new Date().toISOString(), page: location.href };
      new FormData(form).forEach(function (v, k) { data[k] = String(v).trim(); });
      if (data.hp) return;
      if (queueContact) { submitContact(data); return; }
      if (kind === 'order') data.total = total();
      var lines = Object.keys(data).filter(function (k) { return !/^(hp|kind|sentAt|page)$/.test(k); }).map(function (k) { return k + '：' + data[k]; }).join('\n');
      if (!hook && !backup) {
        var subj = kind === 'order' ? '【ご注文】Vibes Carbon Shaft' : '【お問い合わせ】VIBES';
        location.href = 'mailto:info@vibesbilliards.com?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(lines);
        show(true, 'メールアプリが開きます。そのまま送信してください。開かない場合は info@vibesbilliards.com までお送りください。');
        return;
      }
      var btn = form.querySelector('button[type=submit]'); btn.disabled = true; var label = btn.textContent; btn.textContent = '送信中…';
      // 2つの道で同時に送る：①Make（メール＋公式LINEの通知） ②メール転送サービス（Make が止まっているときの予備）。どちらか1つでも届けば「送信しました」にする。
      function post(url, body) { return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { if (!r.ok) throw 0; return true; }).catch(function () { return false; }); }
      var jobs = [];
      if (hook) jobs.push(post(hook, data));
      if (backup) {
        var b = { access_key: backup, subject: (kind === 'order' ? '【ご注文】' : '【お問い合わせ】') + 'VIBES BILLIARDS（予備の通知）', from_name: 'VIBES BILLIARDS フォーム' };
        Object.keys(data).forEach(function (k) { if (k !== 'hp') b[k] = data[k]; });
        if (data.email) b.replyto = data.email;
        jobs.push(post('https://api.web3forms.com/submit', b));
      }
      Promise.all(jobs).then(function (res) { if (res.indexOf(true) < 0) throw 0; })
        .then(function () {
          show(true, kind === 'order' ? '<b>ご注文を受け付けました。</b><br>ご入力のメールアドレスに、お振込先とご注文内容をお送りします（平日対応）。ご入金を確認してから工場へ発注します。' : '<b>送信しました。</b><br>通常1〜2営業日以内にご返信します。');
          form.reset(); if (price) price.textContent = '¥' + BASE.toLocaleString();
        })
        .catch(function () { show(false, '送信できませんでした。時間をおいてもう一度お試しいただくか、info@vibesbilliards.com までメールでお送りください。'); })
        .then(function () { btn.disabled = false; btn.textContent = label; });
    });
  });
})();
