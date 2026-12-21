export function normalizeWhatsAppNumber(rawPhone) {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/\D/g, '');
  if (!digits) return '';
  // Normalizar teléfonos venezolanos tipo 04141234567 -> 584141234567
  if (digits.startsWith('0') && digits.length === 11) {
    digits = `58${digits.slice(1)}`;
  } else if (digits.length === 10 && digits.startsWith('4')) {
    digits = `58${digits}`;
  }
  return digits;
}

export function buildPaymentReminderUrl(empresa, diasParaVencer) {
  const wa = normalizeWhatsAppNumber(empresa?.telefono);
  if (!wa) return null;

  const planNombre = empresa?.planes?.nombre || empresa?.plan_id || 'ARLUC';
  const fecha = empresa?.fecha_vencimiento || '';
  let estadoTexto = `vence el ${fecha}`;

  if (empresa?.estado === 'suspendido') {
    estadoTexto = 'se encuentra actualmente suspendida';
  } else if (typeof diasParaVencer === 'number' && diasParaVencer < -3) {
    estadoTexto = `venció el ${fecha} y se encuentra en Modo Solo Lectura`;
  } else if (typeof diasParaVencer === 'number' && diasParaVencer < 0) {
    estadoTexto = `venció el ${fecha} y está en días de gracia`;
  } else if (diasParaVencer === 0) {
    estadoTexto = `vence hoy (${fecha})`;
  } else if (typeof diasParaVencer === 'number' && diasParaVencer > 0) {
    estadoTexto = `vence en ${diasParaVencer} ${diasParaVencer === 1 ? 'día' : 'días'} (${fecha})`;
  }

  const msg = `Hola, te escribimos de *ARLUC System* para recordarte que la suscripción de *${empresa.nombre}* (Plan ${planNombre}) ${estadoTexto}. Avísanos cuando realices tu pago para mantener tu sistema al día. ¡Gracias!`;
  return `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`;
}

export function buildTelUrl(rawPhone) {
  if (!rawPhone) return null;
  const cleaned = String(rawPhone).replace(/[^+\d]/g, '');
  return cleaned ? `tel:${cleaned}` : null;
}
