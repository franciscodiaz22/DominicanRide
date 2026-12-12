// Página pública "Conductores": muestra las tarjetas desde /api/public/drivers.
// "Reservar" lleva al formulario del inicio con el conductor elegido; esa reserva va al WhatsApp del administrador.
(function () {
  'use strict';
  var cards = document.getElementById('cards');
  var status = document.getElementById('status');

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function initials(name) {
    return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (p) { return p[0].toUpperCase(); }).join('');
  }
  function vehicleLine(v) {
    var car = [v.make, v.model].filter(Boolean).join(' ');
    var parts = [car, v.color].filter(Boolean);
    if (v.seats) parts.push(v.seats + (v.seats === 1 ? ' pasajero' : ' pasajeros'));
    return parts.join(' · ');
  }

  function card(d) {
    var art = el('article', 'drv-card');

    var car = el('div', 'drv-car');
    if (d.carPhoto) {
      var ci = el('img');
      ci.src = d.carPhoto; ci.alt = 'Vehículo de ' + d.full; ci.loading = 'lazy';
      car.appendChild(ci);
    } else {
      car.classList.add('empty');
      car.appendChild(el('span', null, 'Foto del vehículo próximamente'));
    }
    art.appendChild(car);

    var face = el('div', 'drv-face');
    if (d.photo) {
      var fi = el('img');
      fi.src = d.photo; fi.alt = 'Foto de ' + d.full; fi.loading = 'lazy';
      face.appendChild(fi);
    } else {
      face.appendChild(el('span', null, initials(d.full)));
      face.setAttribute('aria-hidden', 'true');
    }
    art.appendChild(face);

    var body = el('div', 'drv-body');
    body.appendChild(el('h2', null, d.full));
    var vl = vehicleLine(d.vehicle || {});
    if (vl) body.appendChild(el('p', 'drv-vehicle', vl));
    if (d.bio) body.appendChild(el('p', 'drv-bio', d.bio));
    var a = el('a', 'drv-book', 'Reservar con ' + d.name);
    a.href = '/?c=' + encodeURIComponent(d.slug) + '&via=conductores#reservar';
    body.appendChild(a);
    art.appendChild(body);
    return art;
  }

  fetch('/api/public/drivers')
    .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
    .then(function (list) {
      if (!Array.isArray(list) || !list.length) { status.textContent = 'Pronto verás aquí a nuestros conductores.'; return; }
      status.textContent = '';
      status.hidden = true;
      list.forEach(function (d) { cards.appendChild(card(d)); });
    })
    .catch(function () {
      status.textContent = 'No pudimos cargar los conductores. Intenta de nuevo en unos minutos.';
    });
})();
