/* ============================================
   CONTACT FORM (MAILBOX) — Form Handler
   Sends messages through Web3Forms (https://web3forms.com)
   ============================================
   The access key is NOT stored in this file. It comes from
   window.PORTFOLIO_CONFIG, defined in config.js (git-ignored).
   - Local:  put WEB3FORMS_ACCESS_KEY=... in .env, then run
             node scripts/write-config.js
   - Deploy: add the repository secret WEB3FORMS_ACCESS_KEY; the
             Pages workflow writes config.js before deploying.
   ============================================ */

const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const REQUEST_TIMEOUT_MS = 15000;
const LIMITS = { name: 100, email: 254, phoneDigitsMin: 7, phoneDigitsMax: 15, messageMin: 10, messageMax: 5000 };

document.addEventListener('DOMContentLoaded', function () {

  const contactForm = document.getElementById('contact-form');
  if (!contactForm) return;

  const formStatus = document.getElementById('form-status');
  const submitBtn = document.getElementById('form-submit-btn');
  const btnText = document.getElementById('btn-text');
  const btnIcon = document.getElementById('btn-icon');

  /**
   * Play a simple click sound via Web Audio API
   * (Reuses the global playClickSound if available, otherwise creates its own)
   */
  function playSound(freq, duration) {
    if (typeof playClickSound === 'function') {
      playClickSound(freq || 500);
      return;
    }
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq || 500, ctx.currentTime);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (duration || 0.04));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (duration || 0.04));
    } catch (e) { /* silently fail */ }
  }

  /**
   * Show toast notification (uses global showToast if available)
   */
  function showFormToast(msg) {
    if (typeof showToast === 'function') {
      showToast(msg);
    }
  }

  /**
   * Fallback: open the visitor's email app with the message pre-filled
   */
  function openMailFallback(name, email, phone, message) {
    const subject = 'Portfolio enquiry from ' + name;
    const body = message + '\n\n— ' + name + ' (' + email + ', ' + phone + ')';
    window.location.href = 'mailto:pachankarh@gmail.com?subject=' +
      encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  let isSubmitting = false;

  function setStatus(type, text) {
    formStatus.className = 'form-status' + (type ? ' ' + type : '');
    formStatus.textContent = text || '';
  }

  function setLoading(loading) {
    isSubmitting = loading;
    submitBtn.disabled = loading;
    submitBtn.setAttribute('aria-busy', loading ? 'true' : 'false');
    btnText.textContent = loading ? 'Sending...' : 'Send Message';
    btnIcon.textContent = loading ? '⏳' : '✉';
  }

  function validate(name, email, phone, message) {
    if (!name || !email || !phone || !message) return 'Please fill in all fields before sending.';
    if (name.length > LIMITS.name) return 'Please keep your name under ' + LIMITS.name + ' characters.';
    if (email.length > LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return 'Please enter a valid email address.';
    const digits = phone.replace(/\D/g, '');
    if (!/^\+?[0-9\s\-()]+$/.test(phone) || digits.length < LIMITS.phoneDigitsMin || digits.length > LIMITS.phoneDigitsMax) return 'Please enter a valid contact number.';
    if (message.length < LIMITS.messageMin) return 'Please write a little more (at least ' + LIMITS.messageMin + ' characters).';
    if (message.length > LIMITS.messageMax) return 'Please keep your message under ' + LIMITS.messageMax + ' characters.';
    return '';
  }

  contactForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (isSubmitting) return;            // block duplicate submissions
    playSound(500);

    const name = document.getElementById('form-name').value.trim();
    const email = document.getElementById('form-email').value.trim();
    const phone = document.getElementById('form-phone').value.trim();
    const message = document.getElementById('form-message').value.trim();

    const problem = validate(name, email, phone, message);
    if (problem) {
      setStatus('error', '⚠️ ' + problem);
      return;
    }

    // Spam trap: real visitors never fill the hidden field
    const botcheck = contactForm.querySelector('[name="botcheck"]');
    if (botcheck && botcheck.checked) return;

    const accessKey = (window.PORTFOLIO_CONFIG || {}).web3formsAccessKey;
    if (!accessKey) {
      openMailFallback(name, email, phone, message);
      setStatus('success', '✉ Your email app has opened with your message ready — just press send.');
      return;
    }

    setLoading(true);
    setStatus('', '');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(WEB3FORMS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: accessKey,
          subject: 'Portfolio enquiry from ' + name,
          from_name: 'Portfolio contact form',
          name: name,
          email: email,
          phone: phone,
          message: message,
          botcheck: false
        }),
        signal: controller.signal
      });
      const result = await response.json().catch(() => ({}));

      if (response.ok && result.success) {
        setStatus('success', '✅ Message sent successfully! I\'ll get back to you soon. 🚀');
        contactForm.reset();
        showFormToast('Message sent successfully! 🚀');
      } else {
        throw new Error(result.message || ('HTTP ' + response.status));
      }
    } catch (err) {
      console.error('Contact form error:', err);
      const timedOut = err && err.name === 'AbortError';
      setStatus('error', (timedOut ? '❌ The request timed out. ' : '❌ Could not send your message. ') +
        'Please try again, email me at pachankarh@gmail.com or call +91 73979 81274');
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  });

});

