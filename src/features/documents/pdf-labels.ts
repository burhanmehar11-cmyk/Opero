import type { DocumentLanguage } from './repo';

/** Words printed on a document. Customer content (lines, notes) is never translated. */
export interface PdfLabels {
  invoice: string; quote: string; number: string; date: string; dueDate: string; validUntil: string; refQuote: string; poNumber: string;
  from: string; billTo: string; preparedFor: string; shipTo: string; details: string;
  description: string; qty: string; unitPrice: string; tax: string; amount: string;
  discount: string; subtotal: string; shipping: string; total: string; paid: string; balanceDue: string;
  depositToConfirm: string; depositDueNow: string; payOnline: string; scanOrOpen: string; includeRef: (n: string) => string;
  paymentDetails: string; termsNotes: string; clientSignature: string; attachments: string;
  preparedBy: string; clientAcceptance: string; sectionSubtotal: (section: string) => string;
  noLines: string; noCustomer: string; taxId: string; draft: string; void: string; paidStamp: string;
}

export const LANGUAGE_NAMES: Record<DocumentLanguage, string> = {
  en: 'English', de: 'Deutsch', es: 'Español', fr: 'Français', it: 'Italiano', pt: 'Português', nl: 'Nederlands', id: 'Bahasa Indonesia',
};

export const PDF_LABELS: Record<DocumentLanguage, PdfLabels> = {
  en: {
    invoice: 'Invoice', quote: 'Quote', number: 'no.', date: 'Date', dueDate: 'Due date', validUntil: 'Valid until', refQuote: 'Ref. quote', poNumber: 'PO number',
    from: 'From', billTo: 'Bill to', preparedFor: 'Prepared for', shipTo: 'Ship to', details: 'Details',
    description: 'Description', qty: 'Qty', unitPrice: 'Unit price', tax: 'Tax', amount: 'Amount',
    discount: 'Discount', subtotal: 'Subtotal', shipping: 'Shipping', total: 'Total', paid: 'Paid', balanceDue: 'Balance due',
    depositToConfirm: 'Deposit to confirm', depositDueNow: 'Deposit due now', payOnline: 'Pay online', scanOrOpen: 'Scan the code or open', includeRef: (n) => `Please include ${n} as the reference.`,
    paymentDetails: 'Payment details', termsNotes: 'Terms & notes', clientSignature: 'Client signature', attachments: 'Attachments',
    preparedBy: 'Prepared by', clientAcceptance: 'Client acceptance', sectionSubtotal: (s) => `Subtotal · ${s}`,
    noLines: 'No line items', noCustomer: 'No customer selected', taxId: 'Tax ID', draft: 'DRAFT', void: 'VOID', paidStamp: 'PAID',
  },
  de: {
    invoice: 'Rechnung', quote: 'Angebot', number: 'Nr.', date: 'Datum', dueDate: 'Fällig am', validUntil: 'Gültig bis', refQuote: 'Bezug Angebot', poNumber: 'Bestellnummer',
    from: 'Von', billTo: 'Rechnung an', preparedFor: 'Erstellt für', shipTo: 'Lieferadresse', details: 'Details',
    description: 'Beschreibung', qty: 'Menge', unitPrice: 'Einzelpreis', tax: 'Steuer', amount: 'Betrag',
    discount: 'Rabatt', subtotal: 'Zwischensumme', shipping: 'Versand', total: 'Gesamt', paid: 'Bezahlt', balanceDue: 'Offener Betrag',
    depositToConfirm: 'Anzahlung zur Bestätigung', depositDueNow: 'Jetzt fällige Anzahlung', payOnline: 'Online bezahlen', scanOrOpen: 'Code scannen oder öffnen', includeRef: (n) => `Bitte ${n} als Verwendungszweck angeben.`,
    paymentDetails: 'Zahlungsinformationen', termsNotes: 'Bedingungen & Hinweise', clientSignature: 'Unterschrift Kunde', attachments: 'Anhänge',
    preparedBy: 'Erstellt von', clientAcceptance: 'Annahme durch den Kunden', sectionSubtotal: (s) => `Zwischensumme · ${s}`,
    noLines: 'Keine Positionen', noCustomer: 'Kein Kunde ausgewählt', taxId: 'Steuernummer', draft: 'ENTWURF', void: 'STORNIERT', paidStamp: 'BEZAHLT',
  },
  es: {
    invoice: 'Factura', quote: 'Presupuesto', number: 'nº', date: 'Fecha', dueDate: 'Vencimiento', validUntil: 'Válido hasta', refQuote: 'Ref. presupuesto', poNumber: 'Nº de pedido',
    from: 'De', billTo: 'Facturar a', preparedFor: 'Preparado para', shipTo: 'Enviar a', details: 'Detalles',
    description: 'Descripción', qty: 'Cant.', unitPrice: 'Precio unitario', tax: 'Impuesto', amount: 'Importe',
    discount: 'Descuento', subtotal: 'Subtotal', shipping: 'Envío', total: 'Total', paid: 'Pagado', balanceDue: 'Saldo pendiente',
    depositToConfirm: 'Anticipo para confirmar', depositDueNow: 'Anticipo a pagar ahora', payOnline: 'Pagar en línea', scanOrOpen: 'Escanee el código o abra', includeRef: (n) => `Indique ${n} como referencia.`,
    paymentDetails: 'Datos de pago', termsNotes: 'Términos y notas', clientSignature: 'Firma del cliente', attachments: 'Adjuntos',
    preparedBy: 'Preparado por', clientAcceptance: 'Aceptación del cliente', sectionSubtotal: (s) => `Subtotal · ${s}`,
    noLines: 'Sin conceptos', noCustomer: 'Ningún cliente seleccionado', taxId: 'ID fiscal', draft: 'BORRADOR', void: 'ANULADA', paidStamp: 'PAGADO',
  },
  fr: {
    invoice: 'Facture', quote: 'Devis', number: 'n°', date: 'Date', dueDate: 'Échéance', validUntil: 'Valable jusqu’au', refQuote: 'Réf. devis', poNumber: 'N° de commande',
    from: 'De', billTo: 'Facturer à', preparedFor: 'Préparé pour', shipTo: 'Livrer à', details: 'Détails',
    description: 'Description', qty: 'Qté', unitPrice: 'Prix unitaire', tax: 'Taxe', amount: 'Montant',
    discount: 'Remise', subtotal: 'Sous-total', shipping: 'Livraison', total: 'Total', paid: 'Payé', balanceDue: 'Solde dû',
    depositToConfirm: 'Acompte pour confirmer', depositDueNow: 'Acompte dû maintenant', payOnline: 'Payer en ligne', scanOrOpen: 'Scannez le code ou ouvrez', includeRef: (n) => `Merci d’indiquer ${n} en référence.`,
    paymentDetails: 'Coordonnées de paiement', termsNotes: 'Conditions et notes', clientSignature: 'Signature du client', attachments: 'Pièces jointes',
    preparedBy: 'Préparé par', clientAcceptance: 'Acceptation du client', sectionSubtotal: (s) => `Sous-total · ${s}`,
    noLines: 'Aucune ligne', noCustomer: 'Aucun client sélectionné', taxId: 'Identifiant fiscal', draft: 'BROUILLON', void: 'ANNULÉE', paidStamp: 'PAYÉ',
  },
  it: {
    invoice: 'Fattura', quote: 'Preventivo', number: 'n.', date: 'Data', dueDate: 'Scadenza', validUntil: 'Valido fino al', refQuote: 'Rif. preventivo', poNumber: 'N. ordine',
    from: 'Da', billTo: 'Fatturare a', preparedFor: 'Preparato per', shipTo: 'Spedire a', details: 'Dettagli',
    description: 'Descrizione', qty: 'Qtà', unitPrice: 'Prezzo unitario', tax: 'Imposta', amount: 'Importo',
    discount: 'Sconto', subtotal: 'Subtotale', shipping: 'Spedizione', total: 'Totale', paid: 'Pagato', balanceDue: 'Saldo dovuto',
    depositToConfirm: 'Acconto per confermare', depositDueNow: 'Acconto dovuto ora', payOnline: 'Paga online', scanOrOpen: 'Scansiona il codice o apri', includeRef: (n) => `Indica ${n} come causale.`,
    paymentDetails: 'Dati di pagamento', termsNotes: 'Termini e note', clientSignature: 'Firma del cliente', attachments: 'Allegati',
    preparedBy: 'Preparato da', clientAcceptance: 'Accettazione del cliente', sectionSubtotal: (s) => `Subtotale · ${s}`,
    noLines: 'Nessuna voce', noCustomer: 'Nessun cliente selezionato', taxId: 'ID fiscale', draft: 'BOZZA', void: 'ANNULLATA', paidStamp: 'PAGATO',
  },
  pt: {
    invoice: 'Fatura', quote: 'Orçamento', number: 'nº', date: 'Data', dueDate: 'Vencimento', validUntil: 'Válido até', refQuote: 'Ref. orçamento', poNumber: 'Nº do pedido',
    from: 'De', billTo: 'Faturar para', preparedFor: 'Preparado para', shipTo: 'Enviar para', details: 'Detalhes',
    description: 'Descrição', qty: 'Qtd.', unitPrice: 'Preço unitário', tax: 'Imposto', amount: 'Valor',
    discount: 'Desconto', subtotal: 'Subtotal', shipping: 'Envio', total: 'Total', paid: 'Pago', balanceDue: 'Saldo em aberto',
    depositToConfirm: 'Sinal para confirmar', depositDueNow: 'Sinal a pagar agora', payOnline: 'Pagar online', scanOrOpen: 'Leia o código ou abra', includeRef: (n) => `Indique ${n} como referência.`,
    paymentDetails: 'Dados de pagamento', termsNotes: 'Termos e observações', clientSignature: 'Assinatura do cliente', attachments: 'Anexos',
    preparedBy: 'Preparado por', clientAcceptance: 'Aceitação do cliente', sectionSubtotal: (s) => `Subtotal · ${s}`,
    noLines: 'Sem itens', noCustomer: 'Nenhum cliente selecionado', taxId: 'ID fiscal', draft: 'RASCUNHO', void: 'ANULADA', paidStamp: 'PAGO',
  },
  nl: {
    invoice: 'Factuur', quote: 'Offerte', number: 'nr.', date: 'Datum', dueDate: 'Vervaldatum', validUntil: 'Geldig tot', refQuote: 'Ref. offerte', poNumber: 'Ordernummer',
    from: 'Van', billTo: 'Factuur aan', preparedFor: 'Opgesteld voor', shipTo: 'Verzenden naar', details: 'Details',
    description: 'Omschrijving', qty: 'Aantal', unitPrice: 'Prijs per stuk', tax: 'Btw', amount: 'Bedrag',
    discount: 'Korting', subtotal: 'Subtotaal', shipping: 'Verzending', total: 'Totaal', paid: 'Betaald', balanceDue: 'Openstaand saldo',
    depositToConfirm: 'Aanbetaling ter bevestiging', depositDueNow: 'Nu te betalen aanbetaling', payOnline: 'Online betalen', scanOrOpen: 'Scan de code of open', includeRef: (n) => `Vermeld ${n} als kenmerk.`,
    paymentDetails: 'Betaalgegevens', termsNotes: 'Voorwaarden en opmerkingen', clientSignature: 'Handtekening klant', attachments: 'Bijlagen',
    preparedBy: 'Opgesteld door', clientAcceptance: 'Akkoord klant', sectionSubtotal: (s) => `Subtotaal · ${s}`,
    noLines: 'Geen regels', noCustomer: 'Geen klant gekozen', taxId: 'Fiscaal nummer', draft: 'CONCEPT', void: 'GEANNULEERD', paidStamp: 'BETAALD',
  },
  id: {
    invoice: 'Faktur', quote: 'Penawaran', number: 'No.', date: 'Tanggal', dueDate: 'Jatuh tempo', validUntil: 'Berlaku hingga', refQuote: 'Ref. penawaran', poNumber: 'No. PO',
    from: 'Dari', billTo: 'Tagihan kepada', preparedFor: 'Disiapkan untuk', shipTo: 'Kirim ke', details: 'Rincian',
    description: 'Deskripsi', qty: 'Jml.', unitPrice: 'Harga satuan', tax: 'Pajak', amount: 'Jumlah',
    discount: 'Diskon', subtotal: 'Subtotal', shipping: 'Ongkos kirim', total: 'Total', paid: 'Dibayar', balanceDue: 'Sisa tagihan',
    depositToConfirm: 'Uang muka untuk konfirmasi', depositDueNow: 'Uang muka jatuh tempo sekarang', payOnline: 'Bayar online', scanOrOpen: 'Pindai kode atau buka', includeRef: (n) => `Cantumkan ${n} sebagai referensi.`,
    paymentDetails: 'Detail pembayaran', termsNotes: 'Syarat & catatan', clientSignature: 'Tanda tangan klien', attachments: 'Lampiran',
    preparedBy: 'Disiapkan oleh', clientAcceptance: 'Persetujuan klien', sectionSubtotal: (s) => `Subtotal · ${s}`,
    noLines: 'Tidak ada item', noCustomer: 'Belum ada pelanggan dipilih', taxId: 'NPWP', draft: 'DRAF', void: 'BATAL', paidStamp: 'LUNAS',
  },
};

export function pdfLabels(lang: DocumentLanguage | null | undefined): PdfLabels {
  return PDF_LABELS[lang ?? 'en'] ?? PDF_LABELS.en;
}
