import { useState } from 'react';
import { checkLogoFile, readLogoFile } from '../lib/logo';
import type { Payee } from '../types';

type StringKey = Exclude<keyof Payee, 'plan'>;
const GROUPS: { title: string; fields: [StringKey, string, string?][] }[] = [
  { title: 'You', fields: [['name', 'Your name / business']] },
  {
    title: 'Africa (NGN, GHS, KES, ZAR...)',
    fields: [
      ['paystackLink', 'Paystack payment link', 'https://paystack.com/pay/...'],
      ['flutterwaveLink', 'Flutterwave payment link', 'https://flutterwave.com/pay/...'],
    ],
  },
  {
    title: 'Bank transfer',
    fields: [
      ['bankName', 'Bank name'],
      ['accountName', 'Account holder'],
      ['accountNumber', 'Account number / IBAN'],
      ['routing', 'IFSC / SWIFT / routing'],
    ],
  },
  {
    title: 'International',
    fields: [
      ['stripeLink', 'Stripe payment link', 'https://buy.stripe.com/...'],
      ['paypalLink', 'PayPal.me link', 'https://paypal.me/...'],
      ['wiseLink', 'Wise payment link', 'https://wise.com/pay/...'],
    ],
  },
  { title: 'India (INR)', fields: [['upiId', 'UPI ID', 'name@bank']] },
];

export default function PayeeSettings({ payee, onChange }: { payee: Payee; onChange: (p: Payee) => void }) {
  const [logoErr, setLogoErr] = useState('');

  const onLogo = async (file: File | undefined) => {
    if (!file) return;
    const check = checkLogoFile(file.type, file.size);
    if (!check.ok) {
      setLogoErr(check.message);
      return;
    }
    try {
      onChange({ ...payee, logoDataUrl: await readLogoFile(file) });
      setLogoErr('');
    } catch (e) {
      setLogoErr(e instanceof Error ? e.message : 'Could not read the file.');
    }
  };

  return (
    <div>
      {GROUPS.map((g) => (
        <fieldset key={g.title}>
          <legend>{g.title}</legend>
          {g.fields.map(([k, label, ph]) => (
            <label key={k}>
              {label}
              <input value={payee[k]} placeholder={ph} onChange={(e) => onChange({ ...payee, [k]: e.target.value })} />
            </label>
          ))}
        </fieldset>
      ))}
      <fieldset>
        <legend>Logo (PNG or JPEG, up to 150 KB)</legend>
        {payee.logoDataUrl && <img className="logo" src={payee.logoDataUrl} alt="Your logo" />}
        <input type="file" accept="image/png,image/jpeg" aria-label="Upload logo" onChange={(e) => onLogo(e.target.files?.[0])} />
        {payee.logoDataUrl && (
          <button type="button" onClick={() => onChange({ ...payee, logoDataUrl: '' })}>Remove logo</button>
        )}
        {logoErr && <div className="notice" role="alert">{logoErr}</div>}
        <p className="muted">The logo appears on PDFs. It is not included in links you share.</p>
      </fieldset>
    </div>
  );
}
