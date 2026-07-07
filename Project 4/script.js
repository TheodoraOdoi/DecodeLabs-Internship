(function () {
  'use strict';

  var STORAGE_KEY = 'job-tracker:entries';

  var form = document.getElementById('tracker-form');
  var status = document.getElementById('form-status');
  var list = document.getElementById('tracker-list');
  var emptyState = document.getElementById('empty-state');
  var entryCountEl = document.querySelector('.js-entry-count');
  var notesCountEl = document.querySelector('.js-notes-count');

  var fields = {};
  document.querySelectorAll('.js-field').forEach(function (el) {
    fields[el.dataset.field] = el;
  });

  var msgs = {};
  document.querySelectorAll('.js-field-msg').forEach(function (el) {
    var key = el.id.replace('-msg', '');
    msgs[key] = el;
  });

  var STATUS_LABELS = {
    applied: 'Applied',
    interviewing: 'Interviewing',
    offer: 'Offer',
    rejected: 'Rejected',
    withdrawn: 'Withdrawn'
  };

  var COMPANY_RE = /^[A-Za-z0-9][A-Za-z0-9&.,'\- ]{1,79}$/;
  var ROLE_RE = /^[A-Za-z0-9][A-Za-z0-9&.,'\/\- ]{1,79}$/;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // ---------------------------------------------------------------
  // Field-level state helpers
  // ---------------------------------------------------------------
  function setError(fieldName, text) {
    var input = fields[fieldName];
    input.setAttribute('aria-invalid', 'true');
    input.classList.remove('is-valid');
    var msg = msgs[fieldName];
    msg.textContent = text ? ('⚠ ' + text) : '';
    msg.className = 'field-msg js-field-msg is-error';
  }

  function setSuccess(fieldName, text) {
    var input = fields[fieldName];
    input.removeAttribute('aria-invalid');
    input.classList.add('is-valid');
    var msg = msgs[fieldName];
    msg.textContent = text ? ('✓ ' + text) : '';
    msg.className = 'field-msg js-field-msg is-success';
  }

  function clearFieldState(fieldName) {
    var input = fields[fieldName];
    input.removeAttribute('aria-invalid');
    input.classList.remove('is-valid');
    var msg = msgs[fieldName];
    msg.textContent = '';
    msg.className = 'field-msg js-field-msg';
  }

  function todayISO() {
    var d = new Date();
    var offset = d.getTimezoneOffset();
    var local = new Date(d.getTime() - offset * 60000);
    return local.toISOString().slice(0, 10);
  }

  // ---------------------------------------------------------------
  // Validators — one gate per field
  // ---------------------------------------------------------------
  function validateCompany(showEmpty) {
    var v = fields.company.value.trim();
    if (v === '') {
      if (showEmpty) setError('company', 'Company name is required.');
      else clearFieldState('company');
      return false;
    }
    if (!COMPANY_RE.test(v)) {
      setError('company', 'Use 2–80 letters, numbers, or & . , \' -');
      return false;
    }
    setSuccess('company', 'Looks good.');
    return true;
  }

  function validateRole(showEmpty) {
    var v = fields.role.value.trim();
    if (v === '') {
      if (showEmpty) setError('role', 'Role or position is required.');
      else clearFieldState('role');
      return false;
    }
    if (!ROLE_RE.test(v)) {
      setError('role', 'Use 2–80 letters, numbers, or & . , / \' -');
      return false;
    }
    setSuccess('role', 'Looks good.');
    return true;
  }

  function validateDate(showEmpty) {
    var v = fields.dateApplied.value;
    if (v === '') {
      if (showEmpty) setError('dateApplied', 'Date applied is required.');
      else clearFieldState('dateApplied');
      return false;
    }
    if (v > todayISO()) {
      setError('dateApplied', "That date hasn't happened yet.");
      return false;
    }
    setSuccess('dateApplied', 'Valid date.');
    return true;
  }

  function validateStatus(showEmpty) {
    var v = fields.status.value;
    if (v === '') {
      if (showEmpty) setError('status', 'Pick a status.');
      else clearFieldState('status');
      return false;
    }
    setSuccess('status', '');
    return true;
  }

  function validateFollowUp(showEmpty) {
    var v = fields.followUpDate.value;
    if (v === '') {
      clearFieldState('followUpDate');
      return true; // optional field
    }
    var applied = fields.dateApplied.value;
    if (applied === '') {
      // can't compare yet — defer judgment to when dateApplied is filled
      clearFieldState('followUpDate');
      return true;
    }
    if (v < applied) {
      if (showEmpty) setError('followUpDate', 'Follow-up date can\'t be before the date you applied.');
      return false;
    }
    setSuccess('followUpDate', 'Valid follow-up date.');
    return true;
  }

  function validateEmail(showEmpty) {
    var v = fields.email.value.trim();
    if (v === '') {
      clearFieldState('email');
      return true; // optional field
    }
    if (!EMAIL_RE.test(v)) {
      if (showEmpty) setError('email', 'Enter a valid email, like name@company.com.');
      return false;
    }
    setSuccess('email', 'Valid format.');
    return true;
  }

  // ---------------------------------------------------------------
  // Notes counter (visual only — not announced on every keystroke)
  // ---------------------------------------------------------------
  fields.notes.addEventListener('input', function () {
    notesCountEl.textContent = String(fields.notes.value.length);
  });

  // ---------------------------------------------------------------
  // Blur-time validation
  // ---------------------------------------------------------------
  fields.company.addEventListener('blur', function () { validateCompany(true); });
  fields.role.addEventListener('blur', function () { validateRole(true); });
  fields.dateApplied.addEventListener('blur', function () {
    validateDate(true);
    if (fields.followUpDate.value !== '') validateFollowUp(true);
  });
  fields.status.addEventListener('change', function () { validateStatus(true); });
  fields.followUpDate.addEventListener('blur', function () { validateFollowUp(true); });
  fields.email.addEventListener('blur', function () { validateEmail(true); });

  // ---------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------
  function loadEntries() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (err) {
      return [];
    }
  }

  function saveEntries(entries) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch (err) {
      // storage unavailable — entries still render for this session
    }
  }

  function makeId() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return 'entry-' + Date.now() + '-' + Math.random().toString(16).slice(2);
  }

  // ---------------------------------------------------------------
  // Rendering — DOM built with createElement, never innerHTML
  // ---------------------------------------------------------------
  function formatDate(iso) {
    var parts = iso.split('-');
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function buildEntryNode(entry) {
    var li = document.createElement('li');
    li.className = 'tracker-item';
    li.dataset.id = entry.id;

    var node = document.createElement('span');
    node.className = 'tracker-item__node status-' + entry.status;
    node.setAttribute('aria-hidden', 'true');
    li.appendChild(node);

    var top = document.createElement('div');
    top.className = 'tracker-item__top';

    var textWrap = document.createElement('div');
    var roleEl = document.createElement('p');
    roleEl.className = 'tracker-item__role';
    roleEl.textContent = entry.role;
    var companyEl = document.createElement('p');
    companyEl.className = 'tracker-item__company';
    companyEl.textContent = entry.company;
    textWrap.appendChild(roleEl);
    textWrap.appendChild(companyEl);

    var pill = document.createElement('span');
    pill.className = 'status-pill status-' + entry.status;
    pill.textContent = STATUS_LABELS[entry.status] || entry.status;

    top.appendChild(textWrap);
    top.appendChild(pill);
    li.appendChild(top);

    var meta = document.createElement('div');
    meta.className = 'tracker-item__meta';
    var dateSpan = document.createElement('span');
    dateSpan.textContent = 'Applied ' + formatDate(entry.dateApplied);
    meta.appendChild(dateSpan);
    if (entry.followUpDate) {
      var followUpSpan = document.createElement('span');
      followUpSpan.textContent = 'Follow up ' + formatDate(entry.followUpDate);
      meta.appendChild(followUpSpan);
    }
    if (entry.email) {
      var emailSpan = document.createElement('span');
      emailSpan.textContent = entry.email;
      meta.appendChild(emailSpan);
    }
    li.appendChild(meta);

    if (entry.notes) {
      var notesEl = document.createElement('p');
      notesEl.className = 'tracker-item__notes';
      notesEl.textContent = entry.notes;
      li.appendChild(notesEl);
    }

    var removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'tracker-item__remove';
    removeBtn.textContent = 'Remove';
    removeBtn.setAttribute('aria-label', 'Remove application to ' + entry.company + ' for ' + entry.role);
    removeBtn.addEventListener('click', function () {
      removeEntry(entry.id);
    });
    li.appendChild(removeBtn);

    return li;
  }

  function renderList(entries) {
    while (list.firstChild) list.removeChild(list.firstChild);

    var sorted = entries.slice().sort(function (a, b) {
      return b.dateApplied.localeCompare(a.dateApplied);
    });

    sorted.forEach(function (entry) {
      list.appendChild(buildEntryNode(entry));
    });

    entryCountEl.textContent = String(entries.length);
    emptyState.classList.toggle('is-hidden', entries.length > 0);
  }

  function removeEntry(id) {
    var entries = loadEntries().filter(function (e) { return e.id !== id; });
    saveEntries(entries);
    renderList(entries);
  }

  // ---------------------------------------------------------------
  // Submission
  // ---------------------------------------------------------------
  form.addEventListener('submit', function (event) {
    event.preventDefault();

    var companyOk = validateCompany(true);
    var roleOk = validateRole(true);
    var dateOk = validateDate(true);
    var statusOk = validateStatus(true);
    var followUpOk = validateFollowUp(true);
    var emailOk = validateEmail(true);

    var allValid = companyOk && roleOk && dateOk && statusOk && followUpOk && emailOk;

    if (!allValid) {
      status.className = 'form-status js-form-status is-shown is-error';
      status.textContent = 'Some fields need attention before this can be logged. Check the messages above.';
      var firstInvalid = form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    var entry = {
      id: makeId(),
      company: fields.company.value.trim(),
      role: fields.role.value.trim(),
      dateApplied: fields.dateApplied.value,
      status: fields.status.value,
      followUpDate: fields.followUpDate.value,
      email: fields.email.value.trim(),
      notes: fields.notes.value.trim()
    };

    var entries = loadEntries();
    entries.push(entry);
    saveEntries(entries);
    renderList(entries);

    status.className = 'form-status js-form-status is-shown is-success';
    status.textContent = '✓ Logged your application to ' + entry.company + '. ' + entries.length + ' total in your pipeline.';

    form.reset();
    notesCountEl.textContent = '0';
    Object.keys(fields).forEach(clearFieldState);
  });

  // ---------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------
  renderList(loadEntries());
})();