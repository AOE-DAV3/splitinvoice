# Requirements

Glossary: the "System" is the SplitInvoice web app. The "Freelancer" creates invoices. The "Client" views them.

1. WHEN the Freelancer adds line items and sets a tax rate, THE System SHALL compute subtotal, tax amount and total, splitting tax at the configured rate.
2. WHERE no tax rate is set, THE System SHALL use a default rate of 0%.
3. WHEN the Freelancer chooses Generate, THE System SHALL produce a downloadable PDF of the invoice.
4. WHEN the Freelancer marks an invoice as sent, THE System SHALL show payment instructions for that invoice.
5. WHERE the invoice currency is INR (India), THE System SHALL show a UPI deep link (`upi://pay`) with payee, amount and note.
6. WHERE the invoice currency is not INR, THE System SHALL show the Freelancer's bank details.
7. WHILE the Freelancer has created 3 invoices in the current calendar month, THE System SHALL block creation of further invoices and show an upgrade prompt.
8. WHEN a new calendar month begins, THE System SHALL reset the monthly invoice count.
9. WHEN a Client opens a shared invoice link, THE System SHALL show a read-only invoice page with payment instructions and no editing controls.
10. IF the shared link data is invalid, THEN THE System SHALL show an error message instead of an invoice.
