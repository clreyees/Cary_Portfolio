/* ==========================================================================
   Cookie banner for Google Analytics and Microsoft Clarity (UK GDPR / PECR)

   Neither Google Analytics nor Clarity loads until the visitor clicks
   Accept. The choice is kept on their device for 12 months, then the
   banner asks again. Any element with data-cookie-settings (the "Cookie
   settings" link in the footer) reopens the banner so people can change
   their mind.

   The analytics snippet in each page's <head> defines window.loadAnalytics()
   and loads both scripts straight away for returning visitors who accepted.
   EDIT: the banner's wording is in TEXT below.
   ========================================================================== */
(() => {
  'use strict';

  const TEXT = {
    label: 'Cookies',
    body: 'Can I use cookies from Google Analytics and Microsoft Clarity to see how people use this site, including anonymised recordings of visits? It helps me improve it. Nothing is sold or used for ads.',
    accept: 'Accept',
    reject: 'Reject',
  };
  const KEY = 'cookie-consent';
  const DATE_KEY = 'cookie-consent-date';
  const MAX_AGE = 365 * 24 * 60 * 60 * 1000;

  const read = () => {
    try {
      const value = localStorage.getItem(KEY);
      const when = Number(localStorage.getItem(DATE_KEY)) || 0;
      return value && Date.now() - when < MAX_AGE ? value : null;
    } catch (e) {
      return null;
    }
  };
  const save = (value) => {
    try {
      localStorage.setItem(KEY, value);
      localStorage.setItem(DATE_KEY, String(Date.now()));
    } catch (e) { /* private browsing: the banner simply asks again */ }
  };

  // Removes Google Analytics (_ga, _ga_XXXX) and Clarity (_clck, _clsk)
  // cookies if the visitor rejects after accepting earlier
  const clearAnalyticsCookies = () => {
    const host = location.hostname;
    const domains = ['', host, '.' + host, '.' + host.replace(/^www\./, '')];
    document.cookie.split(';').forEach((part) => {
      const name = part.split('=')[0].trim();
      if (!/^(_ga|_clck|_clsk)/.test(name)) return;
      domains.forEach((d) => {
        document.cookie = `${name}=; Max-Age=0; path=/${d ? '; domain=' + d : ''}`;
      });
    });
  };

  let banner = null;

  const hide = () => {
    if (!banner) return;
    const hadFocus = banner.contains(document.activeElement);
    banner.hidden = true;
    if (hadFocus && document.activeElement) document.activeElement.blur();
  };

  const choose = (value) => {
    save(value);
    if (value === 'granted') {
      if (typeof window.loadAnalytics === 'function') window.loadAnalytics();
    } else {
      if (typeof window.gtag === 'function') window.gtag('consent', 'update', { analytics_storage: 'denied' });
      if (typeof window.clarity === 'function') {
        window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
        window.clarity('consent', false);
      }
      clearAnalyticsCookies();
    }
    hide();
  };

  const build = () => {
    banner = document.createElement('section');
    banner.className = 'consent';
    banner.setAttribute('aria-label', 'Cookie consent');
    banner.hidden = true;

    const label = document.createElement('p');
    label.className = 'label consent__label';
    label.textContent = TEXT.label;

    const body = document.createElement('p');
    body.className = 'consent__text';
    body.textContent = TEXT.body;

    const actions = document.createElement('div');
    actions.className = 'consent__actions';
    [['granted', TEXT.accept, 'btn btn--solid'], ['denied', TEXT.reject, 'btn']].forEach(([value, text, cls]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = cls;
      button.textContent = text;
      button.addEventListener('click', () => choose(value));
      actions.append(button);
    });

    banner.append(label, body, actions);
    document.body.append(banner);
  };

  const show = () => {
    if (!banner) build();
    banner.hidden = false;
  };

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest && e.target.closest('[data-cookie-settings]');
    if (!trigger) return;
    e.preventDefault();
    show();
    const first = banner.querySelector('button');
    if (first) first.focus();
  });

  if (!read()) show();
})();
