import type { Payee } from '../lib/storage';

type StringKey = Exclude<keyof Payee, 'plan'>;
const FIELDS: [StringKey, string][] = [
  ['name', 'Your name / business'],
  ['upiId', 'UPI ID (for INR)'],
  ['bankName', 'Bank name'],
  ['accountName', 'Account holder'],
  ['accountNumber', 'Account number / IBAN'],
  ['routing', 'IFSC / SWIFT / routing'],
];

export default function PayeeSettings({ payee, onChange }: { payee: Payee; onChange: (p: Payee) => void }) {
  return (
    <details>
      <summary>Payment settings (stored in this browser only)</summary>
      {FIELDS.map(([k, label]) => (
        <label key={k}>
          {label}
          <input value={payee[k]} onChange={(e) => onChange({ ...payee, [k]: e.target.value })} />
        </label>
      ))}
    </details>
  );
}
