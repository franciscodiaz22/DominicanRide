(function () {
  'use strict';
  var app = document.getElementById('app');
  var state = { me: null, tab: 'reservas', status: '', q: '', driver: '', reg: false, invite: '', days: 30 };
  try { var inv = new URLSearchParams(location.search).get('invite'); if (inv) { state.reg = true; state.invite = inv; } } catch (e) {}

  /* ---------- utilidades ---------- */
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var val = attrs[k];
      if (k === 'class') el.className = val;
      else if (k.indexOf('on') === 0) el.addEventListener(k.slice(2), val);
      else if (val === true) el.setAttribute(k, '');
      else if (val !== false && val != null) el.setAttribute(k, val);
    });
    [].concat(kids == null ? [] : kids).forEach(function (c) {
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(c) : c);
    });
    return el;
  }
  function api(method, url, body) {
    return fetch(url, {
      method: method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin'
    }).then(function (r) {
      if (r.status === 401 && url !== '/api/auth/login') { state.me = null; render(); throw new Error('Sesión vencida'); }
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || 'Error');
        return d;
      });
    });
  }
  function fmtDate(s) { var p = s.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function digits(s) { return String(s).replace(/\D/g, ''); }
  function wa(phone, text) { return 'https://wa.me/' + digits(phone) + '?text=' + encodeURIComponent(text); }

  /* ---------- login ---------- */
  function loginView() {
    var err = h('p', { class: 'err', role: 'alert' });
    var slug = h('input', { id: 'u', autocomplete: 'username', autocapitalize: 'none', required: true });
    var pass = h('input', { id: 'p', type: 'password', autocomplete: 'current-password', required: true });
    var form = h('form', { class: 'card', onsubmit: function (e) {
      e.preventDefault(); err.textContent = '';
      api('POST', '/api/auth/login', { slug: slug.value, password: pass.value })
        .then(start).catch(function (x) { err.textContent = x.message; });
    } }, [
      h('label', { for: 'u' }, 'Usuario (tu código, ej. edwin)'), slug,
      h('label', { for: 'p' }, 'Contraseña'), pass, err,
      h('button', { class: 'btn red', type: 'submit', style: 'width:100%' }, 'Entrar')
    ]);
    return h('div', { class: 'login' }, [h('h1', {}, 'Dominican Ride'), h('p', { class: 'muted' }, 'Panel de conductores'), form,
      h('p', { class: 'muted', style: 'text-align:center' }, ['¿Eres conductor nuevo? ', h('button', { class: 'chip', type: 'button', onclick: function () { state.reg = true; render(); } }, 'Crear cuenta con invitación')])]);
  }

  /* ---------- reservas ---------- */
  var NEXT = {
    pendiente: [['confirmada', 'Confirmar', 'green'], ['cancelada', 'Cancelar', 'ghost']],
    confirmada: [['completada', 'Completar', 'green'], ['cancelada', 'Cancelar', 'ghost']],
    completada: [['pendiente', 'Reabrir', 'ghost']],
    cancelada: [['pendiente', 'Reabrir', 'ghost']]
  };
  function msgFor(r) {
    var who = r.driver_name || state.me.full;
    var base = 'Hola ' + r.client_name + ', soy ' + who + ' de Dominican Ride. ';
    if (r.status === 'confirmada') return base + 'Confirmo tu viaje del ' + fmtDate(r.pickup_date) + ' a las ' + r.pickup_time + ' desde ' + r.pickup + ' hacia ' + r.dropoff + '.';
    if (r.status === 'cancelada') return base + 'Lamentablemente tuve que cancelar tu viaje del ' + fmtDate(r.pickup_date) + '. Escríbeme para reprogramar.';
    return base + 'Recibí tu solicitud para el ' + fmtDate(r.pickup_date) + ' a las ' + r.pickup_time + '. ¿Me confirmas los detalles?';
  }
  function resCard(r, reload) {
    var admin = state.tab === 'todas';
    var notes = h('input', { 'aria-label': 'Nota privada', placeholder: 'Nota privada (opcional)', value: r.driver_notes || '', maxlength: '500',
      onchange: function () { api('PATCH', base() + '/reservations/' + r.id, { driver_notes: notes.value }); } });
    var actions = NEXT[r.status].map(function (a) {
      return h('button', { class: 'btn ' + a[2], type: 'button', onclick: function () {
        api('PATCH', base() + '/reservations/' + r.id, { status: a[0] }).then(reload).catch(function (e) { alert(e.message); });
      } }, a[1]);
    });
    actions.push(h('a', { class: 'btn', href: wa(r.client_phone, msgFor(r)), target: '_blank', rel: 'noopener' }, 'WhatsApp cliente'));
    return h('article', { class: 'card' }, [
      h('div', { class: 'row' }, [
        h('span', { class: 'when grow' }, fmtDate(r.pickup_date) + ' · ' + r.pickup_time),
        h('span', { class: 'badge s-' + r.status }, r.status)
      ]),
      h('p', {}, [h('b', {}, r.client_name), ' · ', h('a', { href: 'tel:+' + digits(r.client_phone) }, r.client_phone)]),
      h('p', {}, [r.pickup, ' → ', r.dropoff]),
      h('p', { class: 'muted' }, [(r.service || 'Servicio') + ' · ' + (r.passengers || '1') + ' pasajero(s)' + (r.flight ? ' · Vuelo ' + r.flight : '') + (admin ? ' · Conductor: ' + r.driver_name : '')]),
      r.comments ? h('p', { class: 'muted' }, '“' + r.comments + '”') : '',
      notes,
      h('div', { class: 'row', style: 'margin-top:10px' }, actions)
    ]);
  }
  function base() { return state.tab === 'todas' ? '/api/admin' : '/api/me'; }

  function reservasView() {
    var list = h('div', {});
    var box = h('div', {});
    function load() {
      var qs = '?status=' + encodeURIComponent(state.status) + '&q=' + encodeURIComponent(state.q) + (state.tab === 'todas' && state.driver ? '&driver=' + encodeURIComponent(state.driver) : '');
      api('GET', base() + '/reservations' + qs).then(function (rows) {
        list.replaceChildren.apply(list, rows.length ? rows.map(function (r) { return resCard(r, load); }) : [h('p', { class: 'muted' }, 'No hay reservas con este filtro.')]);
      });
    }
    var chips = [['', 'Todas'], ['pendiente', 'Pendientes'], ['confirmada', 'Confirmadas'], ['completada', 'Completadas'], ['cancelada', 'Canceladas']].map(function (c) {
      return h('button', { class: 'chip', type: 'button', 'aria-pressed': String(state.status === c[0]), onclick: function () { state.status = c[0]; render(); } }, c[1]);
    });
    var search = h('input', { type: 'search', placeholder: 'Buscar por nombre, teléfono o lugar', value: state.q, 'aria-label': 'Buscar',
      onchange: function () { state.q = search.value; load(); } });
    var top = [h('div', { class: 'row' }, chips), h('div', { style: 'margin:10px 0' }, search)];
    if (state.tab === 'todas') {
      var sel = h('select', { 'aria-label': 'Conductor', onchange: function () { state.driver = sel.value; load(); } }, [h('option', { value: '' }, 'Todos los conductores')]);
      api('GET', '/api/admin/drivers').then(function (ds) {
        ds.forEach(function (d) { sel.appendChild(h('option', { value: d.slug, selected: d.slug === state.driver }, d.full_name)); });
      });
      top.push(h('div', { style: 'margin-bottom:10px' }, sel));
    }
    box.replaceChildren.apply(box, top.concat([list]));
    load();
    return box;
  }

  /* ---------- resumen ---------- */
  function resumenView() {
    var box = h('div', {});
    api('GET', state.me.isAdmin ? '/api/admin/stats' : '/api/me/stats').then(function (s) {
      var total = Object.keys(s.byStatus).reduce(function (a, k) { return a + s.byStatus[k]; }, 0);
      function stat(label, n) { return h('div', { class: 'card stat' }, [h('b', {}, String(n)), h('span', { class: 'muted' }, label)]); }
      box.appendChild(h('p', { class: 'muted' }, state.me.isAdmin ? 'Resumen de todo Dominican Ride' : 'Tu resumen'));
      box.appendChild(h('div', { class: 'stats' }, [
        stat('Reservas totales', total), stat('Pendientes', s.byStatus.pendiente), stat('Confirmadas', s.byStatus.confirmada),
        stat('Completadas', s.byStatus.completada), stat('Visitas por QR (30 días)', s.visits30), stat('Personas distintas (total)', s.visitors)
      ]));
    });
    return box;
  }

  /* ---------- conductores (admin) ---------- */
  function conductoresView() {
    var box = h('div', {});
    function load() {
      api('GET', '/api/admin/drivers').then(function (ds) {
        var rows = ds.map(function (d) {
          return h('tr', {}, [
            h('td', {}, [h('b', {}, d.full_name), h('br'), h('span', { class: 'muted' }, '/' + d.slug + (d.is_admin ? ' · admin' : ''))]),
            h('td', {}, d.phone), h('td', {}, d.reservations + ' res. · ' + d.visits + ' visitas'),
            h('td', {}, [
              h('button', { class: 'btn ghost', type: 'button', onclick: function () { edit(d); } }, 'Editar')
            ])
          ]);
        });
        box.replaceChildren(
          h('div', { class: 'card scroll' }, [h('table', {}, [h('thead', {}, h('tr', {}, ['Conductor', 'WhatsApp', 'Actividad', ''].map(function (t) { return h('th', {}, t); }))), h('tbody', {}, rows)])]),
          h('button', { class: 'btn red', type: 'button', onclick: function () { edit(null); } }, '+ Agregar conductor')
        );
      });
    }
    function edit(d) {
      var f = {};
      function field(id, label, val, type) { f[id] = h('input', { id: 'f' + id, type: type || 'text', value: val || '' }); return [h('label', { for: 'f' + id }, label), f[id]]; }
      var err = h('p', { class: 'err', role: 'alert' });
      var active = h('input', { type: 'checkbox', id: 'fa', checked: d ? !!d.active : true, style: 'width:auto' });
      var admin = h('input', { type: 'checkbox', id: 'fad', checked: d ? !!d.is_admin : false, style: 'width:auto' });
      var kids = [].concat(
        d ? [] : field('slug', 'Código del QR (ej. maria) — letras minúsculas, sin espacios', ''),
        field('name', 'Nombre corto', d && d.name), field('full', 'Nombre completo', d && d.full_name),
        field('phone', 'WhatsApp con código de país (ej. 18095551234)', d && d.phone),
        field('pass', d ? 'Nueva contraseña (déjalo vacío para no cambiarla)' : 'Contraseña inicial (mínimo 8 caracteres)', '', 'password'),
        d ? [h('label', { for: 'fa' }, [active, ' Cuenta activa'])] : [h('label', { for: 'fad' }, [admin, ' Es administrador'])],
        [err, h('div', { class: 'row', style: 'margin-top:10px' }, [
          h('button', { class: 'btn red', type: 'submit' }, 'Guardar'),
          h('button', { class: 'btn ghost', type: 'button', onclick: load }, 'Cancelar')
        ])]
      );
      var form = h('form', { class: 'card', onsubmit: function (e) {
        e.preventDefault(); err.textContent = '';
        var body = { name: f.name.value, full_name: f.full.value, phone: f.phone.value };
        if (f.pass.value) body.password = f.pass.value;
        var req;
        if (d) { body.active = active.checked; req = api('PATCH', '/api/admin/drivers/' + d.id, body); }
        else { body.slug = f.slug.value; body.is_admin = admin.checked; req = api('POST', '/api/admin/drivers', body); }
        req.then(load).catch(function (x) { err.textContent = x.message; });
      } }, kids);
      box.replaceChildren(form);
    }
    load();
    return box;
  }


  /* ---------- registro con invitación ---------- */
  function registroView() {
    var f = {}, err = h('p', { class: 'err', role: 'alert' });
    function field(id, label, val, type, extra) {
      f[id] = h('input', Object.assign({ id: 'r' + id, type: type || 'text', value: val || '', required: true }, extra || {}));
      return [h('label', { for: 'r' + id }, label), f[id]];
    }
    var kids = [].concat(
      field('code', 'Código de invitación', state.invite),
      field('full', 'Nombre completo', ''),
      field('name', 'Nombre corto (cómo te verá el cliente)', ''),
      field('phone', 'Tu WhatsApp con código de país (ej. 18095551234)', '', 'tel', { inputmode: 'tel' }),
      field('slug', 'Tu código de QR (ej. maria). Tu enlace será ' + location.host + '/maria', '', 'text', { autocapitalize: 'none', pattern: '[a-z0-9-]{3,30}' }),
      field('pass', 'Contraseña (mínimo 8 caracteres)', '', 'password', { autocomplete: 'new-password', minlength: '8' }),
      [err, h('button', { class: 'btn red', type: 'submit', style: 'width:100%' }, 'Crear mi cuenta'),
       h('button', { class: 'btn ghost', type: 'button', style: 'width:100%;margin-top:8px', onclick: function () { state.reg = false; render(); } }, 'Ya tengo cuenta')]
    );
    var form = h('form', { class: 'card', onsubmit: function (e) {
      e.preventDefault(); err.textContent = '';
      api('POST', '/api/auth/register', { code: f.code.value, full_name: f.full.value, name: f.name.value, phone: f.phone.value, slug: f.slug.value.toLowerCase(), password: f.pass.value })
        .then(function () { state.reg = false; history.replaceState(null, '', '/panel'); return start(); })
        .catch(function (x) { err.textContent = x.message; });
    } }, kids);
    return h('div', { class: 'login' }, [h('h1', {}, 'Crear cuenta de conductor'), h('p', { class: 'muted' }, 'Necesitas un código de invitación del administrador.'), form]);
  }

  /* ---------- visitas ---------- */
  var SRC = { qr: 'Escaneo de QR', enlace: 'Enlace', guardado: 'Volvió a entrar', selector: 'Eligió conductor' };
  function local(s) { return new Date(s.replace(' ', 'T') + 'Z').toLocaleString('es-DO', { dateStyle: 'short', timeStyle: 'short' }); }
  function pct(a, b) { return b ? Math.round((a * 100) / b) + '%' : '0%'; }
  function visitasView() {
    var box = h('div', {});
    var url = (state.me.isAdmin ? '/api/admin/visits' : '/api/me/visits') + '?days=' + state.days;
    var chips = [7, 30, 90].map(function (d) {
      return h('button', { class: 'chip', type: 'button', 'aria-pressed': String(state.days === d), onclick: function () { state.days = d; render(); } }, 'Últimos ' + d + ' días');
    });
    chips.push(h('a', { class: 'btn ghost', href: url + '&format=csv', style: 'margin-left:auto;text-decoration:none' }, 'Descargar Excel (CSV)'));
    box.appendChild(h('div', { class: 'row', style: 'margin-bottom:12px' }, chips));
    api('GET', url).then(function (r) {
      var s = r.summary;
      function stat(label, n, sub) { return h('div', { class: 'card stat' }, [h('b', {}, String(n)), h('span', { class: 'muted' }, label + (sub ? ' · ' + sub : ''))]); }
      box.appendChild(h('div', { class: 'stats' }, [
        stat('Visitas', s.visits), stat('Personas distintas', s.visitors), stat('Volvieron a entrar', s.recurring),
        stat('Tocaron WhatsApp', s.whatsapp, pct(s.whatsapp, s.visits)), stat('Hicieron una reserva', s.reservas, pct(s.reservas, s.visits))
      ]));
      var max = Math.max.apply(null, r.daily.map(function (d) { return d.n; }).concat([1]));
      box.appendChild(h('div', { class: 'card' }, [
        h('b', {}, 'Visitas por día'),
        h('div', { class: 'bars', role: 'img', 'aria-label': 'Gráfico de visitas por día' }, r.daily.map(function (d) {
          return h('div', { class: 'bar', title: d.date + ': ' + d.n, style: 'height:' + Math.max(3, Math.round((d.n * 100) / max)) + '%' });
        })),
        h('div', { class: 'row muted' }, [h('span', { class: 'grow' }, r.daily[0].date), h('span', {}, r.daily[r.daily.length - 1].date)])
      ]));
      function list(title, arr, map) {
        return h('div', { class: 'card' }, [h('b', {}, title), h('p', { class: 'muted' }, arr.length ? arr.map(function (x) { return (map ? map(x.k) : x.k) + ': ' + x.n; }).join(' · ') : 'Sin datos')]);
      }
      box.appendChild(list('Cómo entraron', r.bySource, function (k) { return SRC[k] || k; }));
      box.appendChild(list('Dispositivos', r.byDevice));
      if (r.byDriver) {
        box.appendChild(h('div', { class: 'card scroll' }, [h('b', {}, 'Por conductor'), h('table', {}, [
          h('thead', {}, h('tr', {}, ['Conductor', 'Visitas', 'Personas', 'WhatsApp', 'Reservas'].map(function (x) { return h('th', {}, x); }))),
          h('tbody', {}, r.byDriver.map(function (d) { return h('tr', {}, [d.name, d.visits, d.visitors, d.whatsapp, d.reservas].map(function (x) { return h('td', {}, String(x)); })); }))
        ])]));
      }
      box.appendChild(h('div', { class: 'card scroll' }, [h('b', {}, 'Últimas visitas'), h('table', {}, [
        h('thead', {}, h('tr', {}, ['Fecha', state.me.isAdmin ? 'Conductor' : '', 'Origen', 'Dispositivo', 'Nuevo / recurrente', 'Acción'].map(function (x) { return h('th', {}, x); }))),
        h('tbody', {}, r.recent.length ? r.recent.map(function (v) {
          return h('tr', {}, [local(v.created_at), state.me.isAdmin ? v.driver : '', SRC[v.source] || v.source, v.device + ' · ' + v.browser, v.is_return ? 'Recurrente' : 'Nuevo',
            v.reserva ? 'Reservó' : v.whatsapp ? 'Tocó WhatsApp' : 'Solo miró'].map(function (x) { return h('td', {}, x); }));
        }) : [h('tr', {}, h('td', { colspan: '6', class: 'muted' }, 'Todavía no hay visitas en este periodo.'))])
      ])]));
    }).catch(function (e) { box.appendChild(h('p', { class: 'err' }, e.message)); });
    return box;
  }

  /* ---------- invitaciones (admin) ---------- */
  function invitacionesView() {
    var box = h('div', {});
    function load() {
      api('GET', '/api/admin/invites').then(function (list) {
        var note = h('input', { 'aria-label': 'Nota', placeholder: 'Para quién es (opcional, ej. María)', maxlength: '80' });
        var create = h('form', { class: 'card', onsubmit: function (e) {
          e.preventDefault();
          api('POST', '/api/admin/invites', { note: note.value }).then(load);
        } }, [h('b', {}, 'Invitar a un conductor nuevo'), h('p', { class: 'muted' }, 'Genera un enlace de un solo uso, válido por 7 días. El conductor lo abre y crea su propio usuario.'),
          note, h('button', { class: 'btn red', type: 'submit', style: 'margin-top:10px' }, 'Crear invitación')]);
        var cards = list.map(function (i) {
          var link = location.origin + '/panel?invite=' + i.code;
          var acts = [];
          if (i.state === 'activa') {
            acts.push(h('button', { class: 'btn', type: 'button', onclick: function (ev) {
              (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { ev.target.textContent = 'Copiado ✓'; }).catch(function () { window.prompt('Copia el enlace:', link); });
            } }, 'Copiar enlace'));
            acts.push(h('a', { class: 'btn green', style: 'text-decoration:none', target: '_blank', rel: 'noopener',
              href: 'https://wa.me/?text=' + encodeURIComponent('Crea tu usuario de conductor en Dominican Ride: ' + link) }, 'Enviar por WhatsApp'));
          }
          if (i.state !== 'usada') acts.push(h('button', { class: 'btn ghost', type: 'button', onclick: function () { api('DELETE', '/api/admin/invites/' + i.id).then(load); } }, 'Eliminar'));
          return h('article', { class: 'card' }, [
            h('div', { class: 'row' }, [h('b', { class: 'grow' }, i.code + (i.note ? ' · ' + i.note : '')), h('span', { class: 'badge s-' + (i.state === 'activa' ? 'confirmada' : i.state === 'usada' ? 'completada' : 'cancelada') }, i.state)]),
            h('p', { class: 'muted' }, i.state === 'usada' ? 'Usada por ' + i.used_by_name : 'Vence: ' + local(i.expires_at)),
            h('div', { class: 'row' }, acts)
          ]);
        });
        box.replaceChildren.apply(box, [create].concat(cards));
      });
    }
    load();
    return box;
  }

  /* ---------- cuenta ---------- */
  function cuentaView() {
    var msg = h('p', { class: 'err', role: 'alert' });
    var cur = h('input', { id: 'c1', type: 'password', autocomplete: 'current-password' });
    var nw = h('input', { id: 'c2', type: 'password', autocomplete: 'new-password' });
    return h('form', { class: 'card', onsubmit: function (e) {
      e.preventDefault(); msg.style.color = '';
      api('POST', '/api/auth/password', { current: cur.value, next: nw.value }).then(function () {
        msg.style.color = 'var(--ok)'; msg.textContent = 'Contraseña actualizada'; cur.value = nw.value = '';
      }).catch(function (x) { msg.textContent = x.message; });
    } }, [
      h('p', {}, ['Tu enlace del QR: ', h('b', {}, location.origin + '/' + state.me.slug)]),
      h('label', { for: 'c1' }, 'Contraseña actual'), cur,
      h('label', { for: 'c2' }, 'Nueva contraseña (mínimo 8 caracteres)'), nw, msg,
      h('button', { class: 'btn red', type: 'submit' }, 'Cambiar contraseña')
    ]);
  }

  /* ---------- estructura ---------- */
  // Botón para volver a la página principal (esquina superior izquierda del inicio de sesión).
  function homeLink() {
    return h('a', { class: 'home-link', href: '/', 'aria-label': 'Volver a la página principal' }, [h('span', { 'aria-hidden': 'true' }, '←'), ' Inicio']);
  }

  function render() {
    if (!state.me) { app.replaceChildren(homeLink(), state.reg ? registroView() : loginView()); return; }
    var tabs = [['reservas', 'Mis reservas'], ['visitas', 'Visitas'], ['resumen', 'Resumen']];
    if (state.me.isAdmin) tabs.push(['todas', 'Todas las reservas'], ['conductores', 'Conductores'], ['invitaciones', 'Invitaciones']);
    tabs.push(['cuenta', 'Mi cuenta']);
    var views = { reservas: reservasView, todas: reservasView, visitas: visitasView, resumen: resumenView, conductores: conductoresView, invitaciones: invitacionesView, cuenta: cuentaView };
    app.replaceChildren(
      h('header', { class: 'bar' }, h('div', { class: 'wrap' }, [
        h('div', {}, [h('b', {}, 'Dominican Ride'), h('small', {}, state.me.full)]),
        h('button', { class: 'btn ghost', style: 'color:#fff;border-color:rgba(255,255,255,.5)', type: 'button', onclick: function () {
          api('POST', '/api/auth/logout').then(function () { state.me = null; render(); });
        } }, 'Salir')
      ])),
      h('div', { class: 'wrap' }, [
        h('nav', { class: 'tabs', 'aria-label': 'Secciones' }, tabs.map(function (t) {
          return h('button', { type: 'button', 'aria-current': String(state.tab === t[0]), onclick: function () { state.tab = t[0]; state.status = ''; state.q = ''; render(); } }, t[1]);
        })),
        views[state.tab]()
      ])
    );
  }
  function start() { return api('GET', '/api/auth/me').then(function (me) { state.me = me; state.tab = 'reservas'; render(); }); }
  start().catch(function () { state.me = null; render(); });
})();
