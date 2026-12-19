# Cary Reyes, portfolio

A static, single-page portfolio with case-study pages. Plain HTML, CSS and JavaScript, with no framework and no build step. Motion comes from GSAP (with ScrollTrigger and SplitText) and Lenis, loaded free from the jsDelivr CDN.

```
index.html                 Home page (all sections)
work/*.html                One page per case study
css/style.css              All styles (colours and type sizes are tokens at the top)
js/main.js                 Motion and interaction (SETTINGS block at the top)
assets/images/             Photos, favicon, social preview image
assets/cv/                 Your CV (PDF; not linked from the site at the moment)
sequence/                  Optional scroll-scrubbed hero frames
404.html                   "Page not found" page
_headers                   Caching headers (Netlify and Cloudflare Pages)
.nojekyll                  Tells GitHub Pages to serve the files as they are
```


## 1. Before you publish: replace the placeholders

Search the project for these and swap them for the real thing:

| Find | Where | Replace with |
| --- | --- | --- |
| `YOUR_APPS_SCRIPT_URL` | `FORMS_ENDPOINT` near the top of `js/main.js` | Your Google Apps Script web app URL, so contact messages and audit requests are saved to your Google Sheet and emailed to you (see "Forms" below) |
| `Year` | Selected Work cards and case pages | The real years |
| `CRM / Email case study` | cards 3 and 4, and `work/freelance-work.html`, `work/sample-email-copy.html` | Your CRM case studies |
| Text in `[square brackets]` | case pages | Your own copy (these paragraphs are styled grey so you can spot them) |
| All images in `assets/images/` | everywhere | Your photography (see section 3) |


## 2. Editing content

All content lives in the HTML. Every editable block starts with a comment that begins `EDIT:`, so you can search for that word. You don't need to touch `js/main.js` to change words, images or case studies.

- **Headlines.** `<em>` sets the italic word, for example `Selected <em>work</em>`.
- **Hero headline.** Each line is its own `<span class="hero__line">`. Keep the second line to one short word: it sits beside the image on desktop.
- **Stats.** `data-countup` makes a number count up from zero. Remove it to keep the text static.
- **Add a case study.**
  1. Duplicate a file in `work/`, rename it, and edit its text.
  2. In `index.html`, copy a `<li class="work__item">` in Selected Work and point its `href` at the new file.
  3. Update the "Case study 0X / 0Y" labels and the "Next case study" link at the bottom of each case page.
- **Add an article.** Copy an `<li>` in the Writing list (there's a commented template).
- **Use logos in the marquee.** Replace a name with `<li class="marquee__item"><img class="marquee__logo" src="assets/images/logos/brand.svg" alt="Brand"></li>`.
- **Pull quote.** One per page, inside `<figure class="pullquote">`. To credit someone, add `<figcaption class="label">Name, Role</figcaption>` after the `</blockquote>`.

### Contact form

"Contact me" opens a panel where visitors leave their full name, email and an optional message. It's in the hero on the home page. The contact list at the bottom of every page links straight to your email address instead. Name and email are required, and the email address is checked before anything is sent.

Each message is saved to the "Contact messages" tab of your private Google Sheet, with the page it was sent from, and emailed to you. See "Forms" below to set it up.

Until it's set up, "Send message" opens the visitor's own email app with their name, email and message filled in, addressed to the `data-fallback-email` on the form (cary@twelvex.co.uk).

The wording of the panel (heading, intro, labels, error messages and the thank-you note) is all in the `EDIT: CONTACT FORM` block in `index.html`. To open the form from another link or button, add `data-enquiry-open` to it.

Each case study has its own copy of the form; on Breakthrough Global, "More" under Results opens it too. If you change the form's wording, change it on every page. To add the form to a new page, copy the whole `EDIT: CONTACT FORM` block to just after `</main>` on that page.

### Free email audit form

`free-email-audit.html` offers a free email audit. Visitors leave their full name, business and email; all three are required and the email address is checked. "Free email audit" under Projects on the home page links to it. The page ends with a "Your data" privacy notice (UK GDPR): keep it in line with what you actually do.

Each request is saved to the "Audit requests" tab of your private Google Sheet and emailed to you. See "Forms" below to set it up.

Until it's set up, the button opens the visitor's own email app with their details filled in, addressed to the `data-fallback-email` on the form (cary@twelvex.co.uk). The page's wording is in its `EDIT:` blocks.

### Forms: where messages are saved

Both forms (the contact form on every page and the free email audit form) send to one Google Apps Script web app on your Google account. It saves every submission to a Google Sheet that only you can open, one tab per form, and emails you a copy with Reply-To set to the visitor. It's free; the code is in `tools/website-forms.gs`. To set it up once for the whole site (about five minutes):

1. Create a new Google Sheet, for example "Website enquiries".
2. In the sheet, choose **Extensions > Apps Script**. Delete the sample code, paste in the whole of `tools/website-forms.gs` and save. To send the email copies somewhere else, change `NOTIFY_EMAIL` at the top.
3. Choose **Deploy > New deployment**, pick **Web app** as the type, set **Execute as: Me** and **Who has access: Anyone**, then **Deploy** and allow access. "Anyone" only lets people send messages in; nobody else can open the sheet.
4. Copy the web app URL (it ends in `/exec`) and paste it into `js/main.js` in place of `YOUR_APPS_SCRIPT_URL` (`FORMS_ENDPOINT`, near the top).
5. To keep the "12 months" promise on the forms, open **Triggers** (the clock icon), add a trigger for `purgeOldEntries`, choose **Time-driven** and **Month timer**. It deletes entries older than 12 months from both tabs.
6. Publish, then send yourself a test message and a test audit request. The tabs "Contact messages" and "Audit requests" appear in the sheet with the first ones.

If you change the script later, use **Deploy > Manage deployments**, edit the deployment and choose **New version**, so the URL stays the same.

Bots that fill in the hidden checkbox get a normal "sent" reply but nothing is saved.

### Analytics and cookie banner

Google Analytics (GA4, `G-6M6XCD2Q0W`) and Microsoft Clarity (`zq0w3it57c`) are set up in the `<head>` of every page. Neither loads, and no analytics cookies are set, until a visitor clicks **Accept** on the cookie banner, as UK GDPR and PECR require. GA4 uses Google Consent Mode.

- The banner is built by `js/consent.js`; its wording is in `TEXT` at the top. Accept and Reject carry equal weight.
- The choice is saved on the visitor's device for 12 months, then the banner asks again.
- "Cookie settings" in each footer reopens it. Choosing Reject later removes the GA and Clarity cookies.
- To add analytics to a new page, copy the `Analytics:` block from the `<head>` of `index.html` and the `consent.js` script tag from the end of the page.

### Motion settings

At the top of `js/main.js`:

```js
const SETTINGS = {
  lenisLerp: 0.08,       // smooth-scroll feel (lower = smoother)
  heroPinLength: 1.5,    // how long the hero stays pinned, in screen heights
  parallaxSpeed: 0.85,   // image parallax (1 = no parallax)
  heroSequence: { enabled: false, ... },
};
```

**Hero image sequence (optional).** For a scroll-scrubbed hero like a video, see `sequence/README.txt`. In short: export frames as `sequence/001.webp`, `002.webp` and so on, then set `enabled: true` and `frameCount`.

**Case-study video.** The Breakthrough Global case study opens with a video, `assets/video/breakthrough-insight.mp4`, plus a still shown while it loads, `assets/images/breakthrough-insight-poster.webp`. It plays muted on a loop, has Unmute and Pause buttons, and opens out to full width as you scroll. To swap it, keep the same file names, or edit the `EDIT: lead video` block. Keep a video at 720p and under about 15MB: [HandBrake](https://handbrake.fr) (free) does this with its "Web" presets.

**Short-form clips.** Its gallery shows two podcast clips: `assets/video/breakthrough-clip-netflix.mp4` (square) and `assets/video/breakthrough-clip-cod.mp4` (vertical), each with a `-poster.webp` still in `assets/images`. They play muted while on screen, each has its own Unmute and Pause buttons, and only one plays with sound at a time. Set `--ar` on each `<figure class="clip">` to the clip's width divided by its height (`1` square, `0.5625` vertical) so they line up at the same height; the `EDIT: SHORT-FORM CLIPS` block shows how.

**Hero video.** The home page hero is a short looping video: `assets/video/hero.mp4` (1440 wide, for screens 900px and up) and `assets/video/hero-900.mp4` (phones). `assets/images/hero-1200.webp` is the still shown while it loads, and visitors who turn off motion see the still instead (`hero.webp` on wide screens). To swap it, keep the same file names and a 4:3 shape. Keep each file under about 1MB: HandBrake's "Web" presets with a higher RF (quality) number make it smaller.


## 3. Images

The hero is your gallery photograph. The other images are quiet placeholder "light studies", there so you can see the layout with photography in place. Replace them with your own and update each `alt` text to describe the new image.

Keep the same file names and you won't need to edit the HTML. Each image has a full-size file and a smaller one (`-600`, `-800` or `-1200`). Phones load the small one, so keep both.

| File | Shape | Full / small width |
| --- | --- | --- |
| `hero.webp`, `hero-1200.webp` (stills for the hero video) | 4:3 landscape | 2400 / 1200 |
| `portrait.webp`, `portrait-600.webp` | 3:4 portrait | 1200 / 600 |
| `work-breakthrough-global`, `work-crm-02` (+ `-800`) | 4:3 landscape | 1600 / 800 |
| `work-ooodles`, `work-crm-01` (+ `-600`) | 4:5 portrait | 1200 / 600 |
| `gallery-01`, `gallery-04` (+ `-1200`) | 16:9 wide | 2400 / 1200 |
| `gallery-02`, `-03`, `-05`, `-06` (+ `-600`) | 4:5 portrait | 1200 / 600 |
| `og-image.jpg` | social share preview | 1200 x 630 |

Convert photos to WebP for free at [squoosh.app](https://squoosh.app): resize, choose WebP, quality around 75, then download. AVIF works too if you change the file extensions in the HTML.

If you only have one size of an image, delete that image's `srcset` attribute and point `src` at your file.

**Hero sizes.** Big and high-resolution screens (a 4K monitor, a MacBook) load the 3840-wide file, ordinary laptops load the 2400 one, and phones load the 1200 one, so the 4K version costs mobile visitors nothing. If you change the photo's shape, update the `width` and `height` on the hero `<img>` to match (any pair with the same ratio works, such as 2400 and 1800 for 4:3).


## 4. Preview on your computer

Some browsers block parts of a site opened straight from the file system, so run a tiny local server from the project folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Alternatively, use the "Live Server" extension in VS Code.


## 5. Deploy for free

### Option A: Netlify (easiest)

1. Go to [app.netlify.com/drop](https://app.netlify.com/drop) and sign up (free).
2. Drag the whole project folder onto the page.
3. You get a live address like `random-name.netlify.app`. Rename it under **Site configuration > Change site name**.

To publish updates, drag the folder in again. Or connect a GitHub repository (**Add new site > Import an existing project**) so every change you push goes live automatically. Leave the build command empty and set the publish directory to `/`.

### Option B: GitHub Pages

1. Create a free account at [github.com](https://github.com) and a new **public** repository, for example `portfolio`.
2. Upload the project: **Add file > Upload files**, then drag in everything inside this folder, including `.nojekyll`. Click **Commit changes**.
3. Go to **Settings > Pages**. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then click **Save**.
4. After a minute or two the site is live at `https://your-username.github.io/portfolio/`.

All links in the site are relative, so it works in a sub-folder like this.

### Option C: Cloudflare Pages

1. In the Cloudflare dashboard, go to **Workers & Pages > Create > Pages**.
2. Either connect your GitHub repository or choose **Upload assets** and drag in the folder.
3. Framework preset: **None**. Build command: empty. Output directory: `/`.


## 6. Connect a custom domain later

First buy a domain from any registrar (Cloudflare Registrar, Namecheap, Porkbun and so on). Then:

**Netlify**
1. Go to **Domain management > Add a domain** and enter your domain.
2. Either let Netlify manage your DNS (it gives you name servers to paste into your registrar), or add these records at your registrar:
   - `A` record for `@` pointing to `75.2.60.5`
   - `CNAME` record for `www` pointing to `your-site.netlify.app`
3. HTTPS is switched on automatically once DNS has updated.

**GitHub Pages**
1. Go to **Settings > Pages > Custom domain**, enter your domain and save. This adds a `CNAME` file to the repository.
2. At your registrar, add `A` records for `@` pointing to `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153`. Add a `CNAME` record for `www` pointing to `your-username.github.io`.
3. Once the check passes, tick **Enforce HTTPS**.

**Cloudflare Pages**
1. Open your project and go to **Custom domains > Set up a custom domain**.
2. Follow the prompts. If the domain already uses Cloudflare DNS, the records are added for you.

DNS changes can take anywhere from a few minutes to 24 hours to take effect.

**Once you have a domain,** change the social preview image to a full URL, so LinkedIn and others can find it. In `index.html` (and the case pages):

```html
<meta property="og:image" content="https://yourdomain.com/assets/images/og-image.jpg">
```

It's also worth adding `<link rel="canonical" href="https://yourdomain.com/">` in the `<head>`.


## 7. Accessibility and performance notes

- **Reduced motion.** If a visitor has "reduce motion" turned on, smooth scrolling, pinning and parallax are switched off and the marquee stops; content fades in simply. The work section becomes a grid.
- **Mobile.** On screens under 900px wide the work section stacks vertically. The custom cursor only appears on devices with a mouse.
- **Keyboard.** Every link has a visible focus ring, and tabbing through the work cards scrolls each one into view. The marquee has a Pause button.
- **Contact form.** The panel is a native dialog: focus moves to the first field, stays inside the panel while it's open, and returns to the button when it closes (Escape, the Close button or a click outside). Errors are written out beside each field and read out by screen readers.
- **If the CDN is unavailable,** the site still renders and works, just without motion.
- **Lighthouse.** In testing, the home page scored 100 for performance, accessibility, best practices and SEO on desktop, and 92 for performance (100 for the rest) on mobile.
- **Image sizes.** Keep new images light: under about 300KB for each hero size and under about 150KB for the others.


## Credits

- [GSAP](https://gsap.com) (including ScrollTrigger and SplitText): free to use under the GSAP standard licence.
- [Lenis](https://github.com/darkroomengineering/lenis): MIT licence.
- Fonts from Google Fonts under the SIL Open Font Licence: Instrument Serif, Inter and JetBrains Mono.
