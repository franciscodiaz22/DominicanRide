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
  var ORIGIN = { qr: 'Vía QR', conductores: 'Vía página Conductores (WhatsApp general)' };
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
      h('p', { class: 'muted' }, [(r.service || 'Servicio') + ' · ' + (r.passengers || '1') + ' pasajero(s)' + (r.flight ? ' · Vuelo ' + r.flight : '') + (admin ? ' · Conductor: ' + r.driver_name : '') + (ORIGIN[r.source] ? ' · ' + ORIGIN[r.source] : '')]),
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
  /* ---------- conductores (solo administrador) ----------
     Aquí se edita también todo lo que se ve en la página pública /conductores. */

  // Reduce la foto en el navegador (máx. 1200 px, JPEG) para que suba y cargue rápido en el celular.
  function resizeImage(file, max) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('Elige un archivo de imagen'));
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('No se pudo procesar la imagen')); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('No se pudo leer esa imagen')); };
      img.src = url;
    });
  }
  function uploadPhoto(id, kind, blob) {
    return fetch('/api/admin/drivers/' + id + '/photo/' + kind, {
      method: 'PUT', headers: { 'Content-Type': blob.type || 'image/jpeg' }, body: blob, credentials: 'same-origin'
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || 'No se pudo subir'); return d; });
    });
  }

  function settingsCard() {
    var name = h('input', { id: 'sn', maxlength: '40' });
    var phone = h('input', { id: 'sp', inputmode: 'tel' });
    var msg = h('p', { class: 'muted', role: 'status' });
    api('GET', '/api/admin/settings').then(function (s) { name.value = s.admin_name; phone.value = s.admin_whatsapp; });
    return h('form', { class: 'card', onsubmit: function (e) {
      e.preventDefault(); msg.textContent = '';
      api('PATCH', '/api/admin/settings', { admin_name: name.value, admin_whatsapp: phone.value })
        .then(function () { msg.textContent = 'Guardado.'; }).catch(function (x) { msg.textContent = x.message; });
    } }, [
      h('b', {}, 'WhatsApp general de Dominican Ride'),
      h('p', { class: 'muted' }, 'Recibe las reservas hechas desde la página pública «Conductores» y las solicitudes de «Hazte conductor».'),
      h('div', { class: 'grid2' }, [
        h('div', {}, [h('label', { for: 'sn' }, 'Nombre que verá el cliente'), name]),
        h('div', {}, [h('label', { for: 'sp' }, 'WhatsApp con código de país'), phone])
      ]),
      h('div', { class: 'row', style: 'margin-top:10px' }, [h('button', { class: 'btn', type: 'submit' }, 'Guardar'), msg])
    ]);
  }

  function conductoresView() {
    var box = h('div', {});
    var all = [];
    function load(openId) {
      api('GET', '/api/admin/drivers').then(function (ds) {
        all = ds;
        if (openId) { var f = ds.filter(function (d) { return d.id === openId; })[0]; if (f) return edit(f); }
        var rows = ds.map(function (d) {
          var thumb = d.photo ? h('img', { class: 'thumb', src: d.photo, alt: '' }) : h('span', { class: 'thumb empty', 'aria-hidden': 'true' }, d.name.charAt(0));
          return h('tr', {}, [
            h('td', {}, h('div', { class: 'row', style: 'flex-wrap:nowrap' }, [thumb, h('div', {}, [h('b', {}, d.full_name), h('br'),
              h('span', { class: 'muted' }, '/' + d.slug + (d.is_admin ? ' · admin' : '') + (d.active ? '' : ' · inactivo') + (d.show_public ? '' : ' · oculto en la web'))])])),
            h('td', {}, d.phone), h('td', {}, d.reservations + ' res. · ' + d.visits + ' visitas'),
            h('td', {}, h('div', { class: 'row', style: 'flex-wrap:nowrap' }, [
              h('button', { class: 'btn ghost', type: 'button', onclick: function () { edit(d); } }, 'Editar'),
              d.slug === state.me.slug ? '' : h('button', { class: 'btn ghost danger', type: 'button', onclick: function () { edit(d, true); } }, 'Eliminar')
            ]))
          ]);
        });
        box.replaceChildren(
          settingsCard(),
          h('div', { class: 'row', style: 'justify-content:space-between;margin:6px 0 10px' }, [
            h('p', { class: 'muted', style: 'margin:0' }, ['Lo que edites aquí se ve en la página pública ', h('a', { href: '/conductores', target: '_blank', rel: 'noopener' }, 'Conductores'), '.']),
            h('button', { class: 'btn red', type: 'button', onclick: function () { edit(null); } }, '+ Agregar conductor')
          ]),
          h('div', { class: 'card scroll' }, [h('table', {}, [h('thead', {}, h('tr', {}, ['Conductor', 'WhatsApp', 'Actividad', ''].map(function (t) { return h('th', {}, t); }))), h('tbody', {}, rows)])])
        );
      });
    }

    // Bloque de foto (conductor o vehículo): vista previa, cambiar y quitar. Se guarda al momento.
    function photoBlock(d, kind, label) {
      var url = kind === 'driver' ? d.photo : d.car_photo;
      var preview = h('div', { class: 'ph ' + kind });
      var msg = h('p', { class: 'muted', role: 'status', style: 'margin:4px 0 0' });
      var input = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/*', class: 'sr-only', id: 'file-' + kind });
      var del = h('button', { class: 'btn ghost', type: 'button' }, 'Quitar');
      function show(u) {
        preview.replaceChildren(u ? h('img', { src: u, alt: label }) : h('span', {}, 'Sin foto'));
        del.hidden = !u;
      }
      input.addEventListener('change', function () {
        var file = input.files[0]; if (!file) return;
        msg.textContent = 'Subiendo…';
        resizeImage(file, 1200).then(function (blob) {
          show(URL.createObjectURL(blob));
          return uploadPhoto(d.id, kind, blob);
        }).then(function (r) {
          if (kind === 'driver') d.photo = r.url; else d.car_photo = r.url;
          show(r.url); msg.textContent = 'Foto actualizada.';
        }).catch(function (x) { show(kind === 'driver' ? d.photo : d.car_photo); msg.textContent = x.message; });
        input.value = '';
      });
      del.addEventListener('click', function () {
        if (!confirm('¿Quitar la ' + label.toLowerCase() + '?')) return;
        api('DELETE', '/api/admin/drivers/' + d.id + '/photo/' + kind).then(function () {
          if (kind === 'driver') d.photo = null; else d.car_photo = null;
          show(null); msg.textContent = 'Foto quitada.';
        }).catch(function (x) { msg.textContent = x.message; });
      });
      show(url);
      return h('div', { class: 'photo-block' }, [
        h('b', {}, label), preview,
        h('div', { class: 'row' }, [input, h('label', { for: 'file-' + kind, class: 'btn', style: 'margin:0;color:#fff' }, 'Cambiar foto'), del]),
        msg
      ]);
    }

    // QR del conductor (debajo de «Cuenta activa»): imagen guardada, crear/volver a crear y descargar.
    function qrBlock(d) {
      var box = h('div', { class: 'qr-block' });
      var msg = h('p', { class: 'muted', role: 'status', style: 'margin:8px 0 0' });
      function create(btn) {
        btn.disabled = true; msg.textContent = 'Creando QR…';
        api('POST', '/api/admin/drivers/' + d.id + '/qr').then(function (r) {
          d.qr = r.qr; d.qr_target = r.qr_target; draw(); msg.textContent = 'QR listo.';
        }).catch(function (x) { btn.disabled = false; msg.textContent = x.message; });
      }
      function draw() {
        if (!d.qr) {
          var b1 = h('button', { class: 'btn red', type: 'button', onclick: function () { create(b1); } }, 'Crear QR');
          box.replaceChildren(
            h('div', { class: 'qr-img empty' }, h('span', {}, 'Sin QR')),
            h('div', {}, [h('b', {}, 'Código QR'), h('p', { class: 'muted', style: 'margin:2px 0 10px' }, 'Este conductor todavía no tiene su QR.'), b1, msg])
          );
          return;
        }
        var outdated = d.qr_target && d.qr_expected && d.qr_target !== d.qr_expected;
        var b2 = h('button', { class: 'btn ghost', type: 'button', onclick: function () {
          if (confirm('¿Crear un QR nuevo? El QR impreso anterior seguirá funcionando si el dominio no cambió.')) create(b2);
        } }, 'Volver a crear');
        box.replaceChildren(
          h('img', { class: 'qr-img', src: d.qr, alt: 'Código QR de ' + d.full_name }),
          h('div', {}, [
            h('b', {}, 'Código QR'),
            h('p', { class: 'muted', style: 'margin:2px 0 10px;word-break:break-all' }, ['Al escanearlo abre: ', h('a', { href: d.qr_target, target: '_blank', rel: 'noopener' }, d.qr_target)]),
            outdated ? h('p', { class: 'err', style: 'margin:0 0 10px' }, 'Este QR apunta a otro dominio. Pulsa «Volver a crear» para que use ' + d.qr_expected.replace(/\/[^/]*$/, '') + '.') : '',
            h('div', { class: 'row' }, [h('a', { class: 'btn', href: d.qr, download: 'qr_' + d.slug + '.png' }, 'Descargar QR'), b2]),
            h('p', { class: 'muted', style: 'margin:8px 0 0' }, 'Imprímelo a mínimo 5 × 5 cm y pruébalo con un celular antes de pegarlo.'),
            msg
          ])
        );
      }
      draw();
      return box;
    }

    // Eliminar (archivar) con reasignación de reservas activas.
    function deleteBlock(d) {
      var others = all.filter(function (o) { return o.id !== d.id && o.active; });
      var err = h('p', { class: 'err', role: 'alert' });
      var sel = h('select', { id: 'reasg' }, [h('option', { value: '' }, 'Elige un conductor')].concat(others.map(function (o) { return h('option', { value: String(o.id) }, o.full_name); })));
      var confirmBox = h('div', { hidden: true }, [
        d.active_reservations
          ? h('div', {}, [h('p', {}, 'Tiene ' + d.active_reservations + ' reserva(s) pendiente(s) o confirmada(s). ¿A quién se las pasamos?'), h('label', { for: 'reasg' }, 'Reasignar reservas activas a'), sel])
          : h('p', {}, 'No tiene reservas activas.'),
        h('p', { class: 'muted' }, 'Su QR y su acceso al panel dejarán de funcionar y desaparecerá de la página pública. Sus reservas completadas o canceladas y sus estadísticas se conservan.'),
        err,
        h('div', { class: 'row' }, [
          h('button', { class: 'btn red', type: 'button', onclick: function () {
            err.textContent = '';
            if (d.active_reservations && !sel.value) { err.textContent = 'Elige a qué conductor pasar sus reservas.'; return; }
            api('POST', '/api/admin/drivers/' + d.id + '/archive', { reassign_to: sel.value ? Number(sel.value) : null }).then(function (r) {
              alert(d.full_name + ' fue eliminado.' + (r.moved ? ' ' + r.moved + ' reserva(s) pasaron a ' + r.to + '.' : ''));
              load();
            }).catch(function (x) { err.textContent = x.message; });
          } }, 'Sí, eliminar conductor'),
          h('button', { class: 'btn ghost', type: 'button', onclick: function () { confirmBox.hidden = true; start.hidden = false; } }, 'No, cancelar')
        ])
      ]);
      var start = h('button', { class: 'btn ghost danger', type: 'button', onclick: function () { start.hidden = true; confirmBox.hidden = false; } }, 'Eliminar conductor');
      return h('div', { class: 'card danger-zone' }, [h('b', {}, 'Eliminar conductor'), h('div', { style: 'margin-top:8px' }, [start, confirmBox])]);
    }

    function edit(d, goDelete) {
      var f = {};
      function field(id, label, val, type, extra) {
        f[id] = h('input', Object.assign({ id: 'f' + id, type: type || 'text', value: val == null ? '' : val }, extra || {}));
        return h('div', {}, [h('label', { for: 'f' + id }, label), f[id]]);
      }
      var err = h('p', { class: 'err', role: 'alert' });
      var active = h('input', { type: 'checkbox', id: 'fa', checked: d ? !!d.active : true, style: 'width:auto' });
      var admin = h('input', { type: 'checkbox', id: 'fad', checked: d ? !!d.is_admin : false, style: 'width:auto' });
      var pub = h('input', { type: 'checkbox', id: 'fpub', checked: d ? !!d.show_public : true, style: 'width:auto' });
      var bio = h('textarea', { id: 'fbio', maxlength: '300', rows: '3', placeholder: 'Ej. 10 años de experiencia. Hablo español e inglés. Zona: Santo Domingo y Punta Cana.' }, d && d.bio ? d.bio : '');

      var account = h('fieldset', { class: 'card' }, [].concat(
        h('legend', {}, d ? 'Cuenta de ' + d.full_name : 'Nuevo conductor'),
        d ? [] : field('slug', 'Código del QR (ej. maria) — letras minúsculas, sin espacios', ''),
        h('div', { class: 'grid2' }, [field('name', 'Nombre corto', d && d.name), field('full', 'Nombre completo', d && d.full_name)]),
        field('phone', 'WhatsApp con código de país (ej. 18095551234)', d && d.phone),
        field('pass', d ? 'Nueva contraseña (déjalo vacío para no cambiarla)' : 'Contraseña inicial (mínimo 8 caracteres)', '', 'password', { autocomplete: 'new-password' }),
        d ? [h('label', { for: 'fa', class: 'check' }, [active, ' Cuenta activa']), qrBlock(d)] : [h('label', { for: 'fad', class: 'check' }, [admin, ' Es administrador'])]
      ));

      var publicSec = d ? h('fieldset', { class: 'card' }, [
        h('legend', {}, 'Página pública «Conductores»'),
        h('label', { for: 'fpub', class: 'check' }, [pub, ' Mostrar en la página Conductores']),
        h('div', { class: 'grid2' }, [photoBlock(d, 'driver', 'Foto del conductor'), photoBlock(d, 'car', 'Foto del vehículo')]),
        h('div', { class: 'grid2' }, [
          field('make', 'Marca del vehículo', d.vehicle_make, 'text', { maxlength: '40', placeholder: 'Ej. Toyota' }),
          field('model', 'Modelo', d.vehicle_model, 'text', { maxlength: '40', placeholder: 'Ej. Corolla' }),
          field('color', 'Color', d.vehicle_color, 'text', { maxlength: '30', placeholder: 'Ej. Blanco' }),
          field('seats', 'Pasajeros', d.vehicle_seats, 'number', { min: '1', max: '50', inputmode: 'numeric' })
        ]),
        h('label', { for: 'fbio' }, 'Descripción corta (máx. 300 caracteres)'), bio
      ]) : h('p', { class: 'muted' }, 'Después de guardar podrás subir las fotos y los datos del vehículo.');

      var form = h('form', { onsubmit: function (e) {
        e.preventDefault(); err.textContent = '';
        var body = { name: f.name.value, full_name: f.full.value, phone: f.phone.value };
        if (f.pass.value) body.password = f.pass.value;
        var req;
        if (d) {
          body.active = active.checked; body.show_public = pub.checked;
          body.vehicle_make = f.make.value; body.vehicle_model = f.model.value; body.vehicle_color = f.color.value;
          body.vehicle_seats = f.seats.value; body.bio = bio.value;
          req = api('PATCH', '/api/admin/drivers/' + d.id, body).then(function () { load(); });
        } else {
          body.slug = f.slug.value; body.is_admin = admin.checked;
          req = api('POST', '/api/admin/drivers', body).then(function (r) { load(r.id); });
        }
        req.catch(function (x) { err.textContent = x.message; });
      } }, [
        h('button', { class: 'btn ghost', type: 'button', onclick: function () { load(); }, style: 'margin-bottom:10px' }, '← Volver a conductores'),
        account, publicSec, err,
        h('div', { class: 'row', style: 'margin:10px 0 16px' }, [
          h('button', { class: 'btn red', type: 'submit' }, 'Guardar'),
          h('button', { class: 'btn ghost', type: 'button', onclick: function () { load(); } }, 'Cancelar')
        ])
      ]);
      var kids = [form];
      if (d && d.slug !== state.me.slug) kids.push(deleteBlock(d));
      else if (d) kids.push(h('div', { class: 'card danger-zone' }, [h('b', {}, 'Eliminar conductor'),
        h('p', { class: 'muted', style: 'margin:8px 0 0' }, 'Esta es tu propia cuenta de administrador: no puedes eliminarte a ti mismo. Para eliminar a otro conductor, abre su ficha con «Editar».')]));
      box.replaceChildren.apply(box, kids);
      if (goDelete && kids[1]) {
        var startBtn = kids[1].querySelector('button');
        if (startBtn) startBtn.click();
        kids[1].scrollIntoView({ block: 'center' });
      } else window.scrollTo(0, 0);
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
  var SRC = { qr: 'Escaneo de QR', enlace: 'Enlace', guardado: 'Volvió a entrar', selector: 'Eligió conductor', conductores: 'Página Conductores' };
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
