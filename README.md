# RAVIK — Delhi NCR Transport & Warehouse Logistics

Static B2B website for **RAVIK** (owner-operated by **Vicky Kumar Sah**, 10+ years experience) — 10 commercial goods vehicles + 1 corporate cab serving Delhi NCR industrial & warehousing hubs (Delhi, Gurugram/Manesar, Faridabad, Noida, Ghaziabad, Bhiwadi, Alwar, Sonipat/Kundli, Panipat, Rohtak, Jhajjar, Rewari & Bhiwani).

## Quick Customization

Open [`script.js`](script.js) and update `RAVIK_CONFIG`:

```js
const RAVIK_CONFIG = {
  brand: 'RAVIK',
  owner: 'Vicky Kumar Sah',
  phoneDisplay: '+91 XXXXX XXXXX',
  whatsappNumber: '91XXXXXXXXXX', // country code + 10-digit number
  email: 'contact@raviktransport.in',
  address: 'Your Yard / Office Address'
};
```

You can also update the exact vehicle breakdown in `FLEET_DATA` inside `script.js` and `index.html`, and replace images inside `assets/` with real fleet photos anytime.

## Hosting

Deployed free via **GitHub Pages** from the `main` branch. You can also connect this repository to **Cloudflare Pages** (unlimited static bandwidth) and attach a custom `.in` domain.
