// Order emails in Spanish and German, for a shop that offers those languages (shared/shopLanguages.js). The order's
// `locale` is the language its shopper read the shop in. Same placeholders and keys as the French ones (emailFrench.js,
// which picks between them). Words suit any shop, so there is no bookshop version. Marketing emails follow the shop's own
// language, so only emails about an order or a gift card are here.
"use strict";

const ES_SIGN = "Gracias,\nEl equipo de {{shop_name}}";
const ES_BEST = "Un saludo,\nEl equipo de {{shop_name}}";
const ES_SEE = "Ver tu pedido";
const ES = {
  templates: {
    order_confirmation: { subject: "Pedido confirmado: {{order_id}}", body: "Hola, {{customer_name}}:\n\n¡Gracias por tu compra! Hemos recibido tu pedido y lo estamos preparando. Te escribiremos de nuevo en cuanto salga.", buttonText: ES_SEE, signoff: ES_SIGN },
    shipping_confirmation: { subject: "¡Tu pedido está en camino!", body: "Hola, {{customer_name}}:\n\n¡Buenas noticias! Tu pedido {{order_id}} ha salido con {{tracking_carrier}} y ya está en camino.\n\nNúmero de seguimiento: {{tracking_number}}\n\nUsa el botón de abajo para seguir tu paquete en la web del transportista.", buttonText: "Seguir tu paquete", signoff: ES_BEST },
    order_cancelled: { subject: "Pedido cancelado: {{order_id}}", body: "Hola, {{customer_name}}:\n\nTu pedido se ha cancelado y no se te cobrará. Si tienes alguna pregunta, escríbenos.", buttonText: "", signoff: ES_BEST },
    order_pending_payment: { subject: "Pedido recibido, falta el pago: {{order_id}}", body: "Hola, {{customer_name}}:\n\n¡Gracias por tu pedido! Está reservado para ti, pero aún no está pagado. Paga {{total_price}} por {{payment_method}} siguiendo las instrucciones de abajo. Te avisaremos por correo en cuanto llegue tu pago y prepararemos tu pedido.", buttonText: ES_SEE, signoff: ES_SIGN },
    order_refunded: { subject: "Pedido reembolsado: {{order_id}}", body: "Hola, {{customer_name}}:\n\nHemos reembolsado {{total_price}} de tu pedido {{order_id}}. El dinero debería volver a tu forma de pago original en 5 a 10 días hábiles.", buttonText: "", signoff: ES_BEST },
    gift_card: { subject: "Has recibido una tarjeta regalo de {{amount}}", body: "Hola, {{recipient_name}}:\n\n{{sender_name}} te ha enviado una tarjeta regalo de {{amount}} para {{shop_name}}.\n\n{{message}}\n\nEl código de tu tarjeta regalo: {{code}}\n\nEscríbelo en la casilla Tarjeta regalo al pagar. {{expires}}", buttonText: "Ir a la tienda", signoff: "Hasta pronto,\nEl equipo de {{shop_name}}" },
    payment_link: { subject: "Tu pedido {{order_id}} en {{shop_name}} está listo para pagar", body: "Hola, {{customer_name}}:\n\nTu pedido en {{shop_name}} está listo. El total es {{total_price}} y puedes pagar con tarjeta hasta el {{expires_on}}.\n\n{{note}}", buttonText: "Pagar ahora", signoff: ES_SIGN },
    payment_link_reminder: { subject: "Recordatorio: tu pedido {{order_id}} está listo para pagar", body: "Hola, {{customer_name}}:\n\nTe recordamos que tu pedido en {{shop_name}} está pendiente de pago. El total es {{total_price}} y el enlace de pago sigue abierto hasta el {{expires_on}}.", buttonText: "Pagar ahora", signoff: ES_SIGN },
    part_shipped: { subject: "Parte de tu pedido {{order_id}} está en camino", body: "Hola, {{customer_name}}:\n\nParte de tu pedido {{order_id}} ha salido con {{tracking_carrier}}:\n\n{{items_list}}\n\nNúmero de seguimiento: {{tracking_number}}\n\nEl resto de tu pedido irá en otro paquete y te escribiremos cuando salga.", buttonText: "Seguir este paquete", signoff: ES_BEST },
    carrier_delivery_update: { subject: "Tu pedido {{order_id}}: {{status}}", body: "Hola, {{customer_name}}:\n\nNovedades de tu pedido {{order_id}}: {{status}}.\n\nTransportista: {{tracking_carrier}}\nNúmero de seguimiento: {{tracking_number}}", buttonText: "Seguir tu paquete", signoff: ES_BEST },
    request_received: { subject: "Hemos recibido tu solicitud sobre el pedido {{order_id}}", body: "Hola, {{customer_name}}:\n\nGracias por avisarnos. Hemos recibido tu solicitud para {{request}} el pedido {{order_id}} y pronto te contaremos por correo los próximos pasos.", buttonText: ES_SEE, signoff: ES_BEST },
    return_answer: { subject: "Sobre tu devolución, pedido {{order_id}}", body: "Hola, {{customer_name}}:\n\nHemos revisado tu solicitud de devolución del pedido {{order_id}}.\n\n{{answer}}", buttonText: ES_SEE, signoff: ES_BEST },
    payment_failed: { subject: "El pago de tu pedido {{order_id}} no se ha completado", body: "Hola, {{customer_name}}:\n\nTu banco nos ha avisado de que el pago de {{total_price}} del pedido {{order_id}} no se ha completado, así que el pedido aún no está pagado.\n\nSi todavía lo quieres, responde a este correo y te ayudaremos a pagar de otra forma.", buttonText: ES_SEE, signoff: ES_SIGN },
    delivery_update: { subject: "Novedades de la entrega: {{status}}", body: "Hola, {{customer_name}}:\n\nHay novedades de tu paquete: {{status}}.\n\nTransportista: {{tracking_carrier}}\nSeguimiento: {{tracking_number}}", buttonText: "Seguir el paquete", signoff: ES_BEST },
    order_picked_up: { subject: "Gracias por recoger tu pedido {{order_id}}", body: "Hola, {{customer_name}}:\n\nHas recogido tu pedido {{order_id}}. ¡Gracias por comprar en {{shop_name}}! Guarda este correo como comprobante de compra.", buttonText: ES_SEE, signoff: ES_SIGN },
    review_request: { subject: "¿Qué te parece tu pedido?", body: "Hola, {{customer_name}}:\n\nEsperamos que tu pedido {{order_id}} haya llegado bien. Si tienes un momento, nos encantaría saber qué te parece: una reseña corta ayuda a otras personas a elegir. Cada artículo de abajo abre su página, donde está el formulario.", buttonText: "Escribir una reseña", signoff: ES_SIGN },
  },
  values: { "out for delivery": "en reparto", delivered: "entregado", "ready to collect": "listo para recoger", return: "devolver", cancel: "cancelar" },
  names: { customer_name: ["there", "qué tal"], recipient_name: ["there", "qué tal"], sender_name: ["Someone", "Alguien"] },
  code: "El código de tu tarjeta regalo: {{code}}",
  phrases: {
    Subtotal: "Subtotal", Shipping: "Envío", Tax: "Impuestos", Tip: "Propina", Total: "Total", Discount: "Descuento", "Free gift": "Regalo", "Gift card": "Tarjeta regalo", "Gift cards": "Tarjetas regalo",
    Pickup: "Recogida", "Local delivery": "Entrega local",
    "We'll email you when your order is ready to collect.": "Te escribiremos cuando tu pedido esté listo para recoger.",
    "We'll email your tracking number as soon as it ships.": "Te enviaremos el número de seguimiento en cuanto salga.",
    "Expected delivery:": "Entrega prevista:", "Pickup time:": "Hora de recogida:",
    "Digital Library Access": "Tu biblioteca digital", "Your downloads": "Tus descargas", "Your licence codes": "Tus códigos de licencia",
    "Here are the licence codes we owed you for your order.": "Aquí tienes los códigos de licencia que faltaban en tu pedido.",
    "We'll send the rest of your codes soon.": "Pronto te enviaremos el resto de tus códigos.",
    "Download File": "Descargar", "Available once the book is released": "Disponible cuando salga el libro", "Available once it is released": "Disponible cuando salga", "Available from": "Disponible desde el",
    "Payment Verified": "Pago verificado", "Payment Instructions": "Instrucciones de pago", "Pre-order": "Preventa", "Keep our card on your phone": "Lleva nuestra tarjeta en el móvil", "Open your card": "Abrir tu tarjeta", "What you told us": "Lo que nos contaste",
    "Sold by": "Vendido por", "Keep this email as your record of the sale.": "Guarda este correo como comprobante de la venta.",
    "Returns and cancellations": "Devoluciones y cancelaciones", "Terms of sale": "Condiciones de venta", Privacy: "Privacidad", "Follow us": "Síguenos", Includes: "Incluye:", For: "Para",
    "This is a partial refund. The rest of your order is unchanged.": "Es un reembolso parcial. El resto de tu pedido no cambia.",
    "You asked for your digital items to be available straight away and agreed that this ends your 14-day right to cancel them. Your right to cancel any printed or physical items is not affected.":
      "Pediste que tus artículos digitales estuvieran disponibles enseguida y aceptaste que esto pone fin a tu derecho a cancelarlos en 14 días. Tu derecho a cancelar los artículos impresos o físicos no cambia.",
  },
};

const DE_SIGN = "Vielen Dank\nDein Team von {{shop_name}}";
const DE_BEST = "Viele Grüße\nDein Team von {{shop_name}}";
const DE_SEE = "Bestellung ansehen";
const DE = {
  templates: {
    order_confirmation: { subject: "Bestellung bestätigt: {{order_id}}", body: "Hallo {{customer_name}},\n\nvielen Dank für deinen Einkauf! Deine Bestellung ist bei uns eingegangen und wir bereiten sie vor. Sobald sie verschickt ist, schreiben wir dir wieder.", buttonText: DE_SEE, signoff: DE_SIGN },
    shipping_confirmation: { subject: "Deine Bestellung ist unterwegs!", body: "Hallo {{customer_name}},\n\ngute Neuigkeiten! Deine Bestellung {{order_id}} wurde mit {{tracking_carrier}} verschickt und ist unterwegs.\n\nSendungsnummer: {{tracking_number}}\n\nÜber den Button unten kannst du dein Paket beim Versanddienst verfolgen.", buttonText: "Paket verfolgen", signoff: DE_BEST },
    order_cancelled: { subject: "Bestellung storniert: {{order_id}}", body: "Hallo {{customer_name}},\n\ndeine Bestellung wurde storniert und es wird nichts abgebucht. Bei Fragen schreib uns einfach.", buttonText: "", signoff: DE_BEST },
    order_pending_payment: { subject: "Bestellung eingegangen, Zahlung offen: {{order_id}}", body: "Hallo {{customer_name}},\n\nvielen Dank für deine Bestellung! Sie ist für dich reserviert, aber noch nicht bezahlt. Bitte zahle {{total_price}} per {{payment_method}} nach der Anleitung unten. Sobald deine Zahlung da ist, bestätigen wir das per E-Mail und bereiten deine Bestellung vor.", buttonText: DE_SEE, signoff: DE_SIGN },
    order_refunded: { subject: "Bestellung erstattet: {{order_id}}", body: "Hallo {{customer_name}},\n\nwir haben {{total_price}} für deine Bestellung {{order_id}} erstattet. Das Geld sollte in 5 bis 10 Werktagen auf deinem ursprünglichen Zahlungsweg zurück sein.", buttonText: "", signoff: DE_BEST },
    gift_card: { subject: "Du hast einen Gutschein über {{amount}} bekommen", body: "Hallo {{recipient_name}},\n\n{{sender_name}} hat dir einen Gutschein über {{amount}} für {{shop_name}} geschickt.\n\n{{message}}\n\nDein Gutscheincode: {{code}}\n\nGib ihn an der Kasse im Feld Gutschein ein. {{expires}}", buttonText: "Zum Shop", signoff: "Viel Freude damit\nDein Team von {{shop_name}}" },
    payment_link: { subject: "Deine Bestellung {{order_id}} bei {{shop_name}} kann bezahlt werden", body: "Hallo {{customer_name}},\n\ndeine Bestellung bei {{shop_name}} ist bereit. Die Summe beträgt {{total_price}} und du kannst bis zum {{expires_on}} mit Karte zahlen.\n\n{{note}}", buttonText: "Jetzt bezahlen", signoff: DE_SIGN },
    payment_link_reminder: { subject: "Erinnerung: Deine Bestellung {{order_id}} kann bezahlt werden", body: "Hallo {{customer_name}},\n\nkleine Erinnerung: Deine Bestellung bei {{shop_name}} wartet auf die Zahlung. Die Summe beträgt {{total_price}}, der Zahlungslink bleibt bis zum {{expires_on}} offen.", buttonText: "Jetzt bezahlen", signoff: DE_SIGN },
    part_shipped: { subject: "Ein Teil deiner Bestellung {{order_id}} ist unterwegs", body: "Hallo {{customer_name}},\n\nein Teil deiner Bestellung {{order_id}} wurde mit {{tracking_carrier}} verschickt:\n\n{{items_list}}\n\nSendungsnummer: {{tracking_number}}\n\nDer Rest kommt in einem weiteren Paket. Wir schreiben dir, sobald es verschickt ist.", buttonText: "Dieses Paket verfolgen", signoff: DE_BEST },
    carrier_delivery_update: { subject: "Deine Bestellung {{order_id}} ist {{status}}", body: "Hallo {{customer_name}},\n\ndeine Bestellung {{order_id}} ist {{status}}.\n\nVersanddienst: {{tracking_carrier}}\nSendungsnummer: {{tracking_number}}", buttonText: "Paket verfolgen", signoff: DE_BEST },
    request_received: { subject: "Deine Anfrage zur Bestellung {{order_id}} ist da", body: "Hallo {{customer_name}},\n\ndanke für deine Nachricht. Wir haben deine Anfrage bekommen, die Bestellung {{order_id}} zu {{request}}, und melden uns bald per E-Mail mit den nächsten Schritten.", buttonText: DE_SEE, signoff: DE_BEST },
    return_answer: { subject: "Zu deiner Rückgabe, Bestellung {{order_id}}", body: "Hallo {{customer_name}},\n\nwir haben uns deine Rückgabeanfrage zur Bestellung {{order_id}} angesehen.\n\n{{answer}}", buttonText: DE_SEE, signoff: DE_BEST },
    payment_failed: { subject: "Die Zahlung für deine Bestellung {{order_id}} hat nicht geklappt", body: "Hallo {{customer_name}},\n\ndeine Bank hat uns mitgeteilt, dass die Zahlung von {{total_price}} für die Bestellung {{order_id}} nicht geklappt hat. Die Bestellung ist also noch nicht bezahlt.\n\nWenn du sie weiterhin möchtest, antworte auf diese E-Mail und wir finden einen anderen Zahlungsweg.", buttonText: DE_SEE, signoff: DE_SIGN },
    delivery_update: { subject: "Neues zur Lieferung: Deine Bestellung ist {{status}}", body: "Hallo {{customer_name}},\n\nes gibt Neues zu deinem Paket: {{status}}.\n\nVersanddienst: {{tracking_carrier}}\nSendungsnummer: {{tracking_number}}", buttonText: "Paket verfolgen", signoff: DE_BEST },
    order_picked_up: { subject: "Danke, dass du deine Bestellung {{order_id}} abgeholt hast", body: "Hallo {{customer_name}},\n\ndu hast deine Bestellung {{order_id}} abgeholt. Danke für deinen Einkauf bei {{shop_name}}! Bewahre diese E-Mail als Kaufbeleg auf.", buttonText: DE_SEE, signoff: DE_SIGN },
    review_request: { subject: "Wie gefällt dir deine Bestellung?", body: "Hallo {{customer_name}},\n\nwir hoffen, deine Bestellung {{order_id}} ist gut angekommen. Wenn du kurz Zeit hast, erzähl uns, wie sie dir gefällt: Schon eine kurze Bewertung hilft anderen bei der Auswahl. Jeder Artikel unten führt zu seiner Seite mit dem Bewertungsformular.", buttonText: "Bewertung schreiben", signoff: DE_SIGN },
  },
  values: { "out for delivery": "in Zustellung", delivered: "zugestellt", "ready to collect": "abholbereit", return: "zurückzugeben", cancel: "stornieren" },
  names: { customer_name: ["there", "und guten Tag"], recipient_name: ["there", "und guten Tag"], sender_name: ["Someone", "Jemand"] },
  code: "Dein Gutscheincode: {{code}}",
  phrases: {
    Subtotal: "Zwischensumme", Shipping: "Versand", Tax: "Steuern", Tip: "Trinkgeld", Total: "Summe", Discount: "Rabatt", "Free gift": "Geschenk", "Gift card": "Gutschein", "Gift cards": "Gutscheine",
    Pickup: "Abholung", "Local delivery": "Lieferung vor Ort",
    "We'll email you when your order is ready to collect.": "Wir schreiben dir, sobald deine Bestellung abholbereit ist.",
    "We'll email your tracking number as soon as it ships.": "Sobald sie verschickt ist, schicken wir dir die Sendungsnummer.",
    "Expected delivery:": "Voraussichtliche Lieferung:", "Pickup time:": "Abholzeit:",
    "Digital Library Access": "Deine digitale Bibliothek", "Your downloads": "Deine Downloads", "Your licence codes": "Deine Lizenzcodes",
    "Here are the licence codes we owed you for your order.": "Hier sind die Lizenzcodes, die zu deiner Bestellung noch fehlten.",
    "We'll send the rest of your codes soon.": "Die übrigen Codes schicken wir dir bald.",
    "Download File": "Herunterladen", "Available once the book is released": "Verfügbar, sobald das Buch erscheint", "Available once it is released": "Verfügbar ab Erscheinen", "Available from": "Verfügbar ab",
    "Payment Verified": "Zahlung bestätigt", "Payment Instructions": "Zahlungsanleitung", "Pre-order": "Vorbestellung", "Keep our card on your phone": "Unsere Karte auf deinem Handy", "Open your card": "Deine Karte öffnen", "What you told us": "Deine Angaben",
    "Sold by": "Verkauft von", "Keep this email as your record of the sale.": "Bewahre diese E-Mail als Kaufbeleg auf.",
    "Returns and cancellations": "Rückgabe und Widerruf", "Terms of sale": "Verkaufsbedingungen", Privacy: "Datenschutz", "Follow us": "Folge uns", Includes: "Enthält:", For: "Für",
    "This is a partial refund. The rest of your order is unchanged.": "Das ist eine Teilerstattung. Der Rest deiner Bestellung bleibt unverändert.",
    "You asked for your digital items to be available straight away and agreed that this ends your 14-day right to cancel them. Your right to cancel any printed or physical items is not affected.":
      "Du wolltest deine digitalen Artikel sofort nutzen und hast zugestimmt, dass damit dein 14-tägiges Widerrufsrecht dafür endet. Dein Widerrufsrecht für gedruckte oder andere physische Artikel bleibt bestehen.",
  },
};

module.exports = { EMAIL_LANGUAGES: Object.freeze({ es: ES, de: DE }) };
