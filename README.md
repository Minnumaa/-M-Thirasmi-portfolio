# Thirasmi — live portrait portfolio
npm install && npm run dev   → http://localhost:5173
npm run test:tracking        → 1/60 s tick test of the tracking core (no browser needed)
Stills: public/frames (184, one per screen angle), public/spokes (15, centre → up), public/center.webp, public/frames.json
Background colour measured from the video: #BFEBF8

## Adding a certification
Open `src/certifications.js` and add one line, e.g.
`{ date: '2026', title: 'Course', issuer: 'Issuer', desc: 'One line.', tags: ['Tag'] },`
The Certifications section lays it out automatically (any number of cards, responsive).

## Loading
The page paints as soon as `center.webp` (tiny) is decoded. The 184 circle stills + 15 spokes then stream in the
background (coarse angles first, 4 at a time, after idle). Until a still arrives the nearest loaded one is shown.
Data-saver / 2G connections load every other circle frame.

## Contact form (make it send real emails)
Open `src/config.js` and fill ONE option, then deploy:
- **Web3Forms** (easiest): https://web3forms.com → enter thirasmiaadhi@gmail.com → paste the access key into `web3formsKey`.
- **Formspree**: create a form for thirasmiaadhi@gmail.com → paste its endpoint into `formspreeEndpoint`.
If both are empty the form simply opens the visitor's email app. If sending fails it falls back to the email app too.

## Deploy to GitHub Pages
Push to the `main` branch of your repo, then in the repo: Settings → Pages → Source: "GitHub Actions".
The included workflow (`.github/workflows/deploy.yml`) builds and publishes it.

## Resume button
The Resume button currently opens a "Resume request" email. To offer a download instead, put a resume WITHOUT your phone number
in `public/Resume.pdf` and set the button's href to `%BASE_URL%Resume.pdf` (add the `download` attribute).


