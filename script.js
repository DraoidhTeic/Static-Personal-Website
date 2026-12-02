/* ==================================================================
   PORTFOLIO SCRIPT
   Two small features:
   1. Add a 'scrolled' class to the nav once you scroll past the top.
   2. Use IntersectionObserver to reveal elements as they scroll in.

   Note: this file is loaded with `defer` in index.html, which means
   the browser waits until the HTML is fully parsed before running it.
   That's why we can safely query for elements right away — they exist
   by the time this code runs.
   ================================================================== */

// ---- 1. Nav background on scroll ---------------------------------
const nav = document.getElementById('nav');

// Listen to scroll events. When the page has scrolled more than 50px
// from the top, add the .scrolled class (which gives the nav its
// translucent background). Otherwise remove it.
window.addEventListener('scroll', () => {
  if (window.scrollY > 50) {
    nav.classList.add('scrolled');
  } else {
    nav.classList.remove('scrolled');
  }
});

// ---- 2. Reveal-on-scroll animation -------------------------------
// IntersectionObserver is a browser API that tells us when an element
// enters or leaves the viewport. Way more efficient than listening to
// scroll events and checking positions manually.
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    // entry.isIntersecting is true when the element is visible
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      // Stop observing once revealed — we only want this to happen once.
      observer.unobserve(entry.target);
    }
  });
}, {
  threshold: 0.15, // trigger when 15% of the element is visible
});

// Tell the observer to watch every element with the .reveal class.
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

// ---- 3. Dark mode toggle -----------------------------------------
// The actual theme has already been applied by the tiny inline script
// in <head> (that runs before the page renders, to avoid a flash).
// Here we just wire up the button to flip between themes on click,
// and save the user's choice to localStorage so it persists across visits.

const themeToggle = document.getElementById('theme-toggle');

// Read the current theme by checking the attribute on <html>.
// document.documentElement is just a convenient reference to the <html> element.
function getCurrentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark'
    ? 'dark'
    : 'light';
}

// Sync the button's aria-pressed state with the current theme on page load.
// (Useful for screen readers — tells them whether dark mode is currently active.)
themeToggle.setAttribute('aria-pressed', getCurrentTheme() === 'dark');

// On click: flip the theme, save the choice, and update aria-pressed.
themeToggle.addEventListener('click', () => {
  const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';

  if (next === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    // Remove the attribute entirely for light mode — cleaner than setting
    // it to "light", since :root rules apply by default anyway.
    document.documentElement.removeAttribute('data-theme');
  }

  // Remember the choice for next visit. localStorage is a tiny key-value
  // store the browser keeps per-website. It survives tab closes and reboots.
  localStorage.setItem('theme', next);

  // Update the accessibility state.
  themeToggle.setAttribute('aria-pressed', next === 'dark');
});

// ---- 4. Contact form validation & submission ---------------------
// Only runs if the form exists on the current page. The same script.js
// is loaded by both index.html and contact.html, so we have to check.

const contactForm = document.getElementById('contact-form');

if (contactForm) {
  const submitBtn = document.getElementById('form-submit');
  const successMsg = document.getElementById('form-success');

  // Validation rules — one function per field.
  // Each returns a string (error message) if invalid, or '' if valid.
  const validators = {
    name: (value) => {
      if (!value.trim()) return 'Please enter your name.';
      if (value.trim().length < 2) return 'Name seems too short.';
      return '';
    },
    email: (value) => {
      if (!value.trim()) return 'Please enter your email.';
      // Simple email pattern — not bulletproof, but good enough for client-side.
      // The server should validate too; client validation is just for UX.
      const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!pattern.test(value)) return 'That doesn\'t look like a valid email.';
      return '';
    },
    subject: (value) => {
      if (!value) return 'Please pick a subject.';
      return '';
    },
    message: (value) => {
      if (!value.trim()) return 'Please write a message.';
      if (value.trim().length < 10) return 'A few more words, please?';
      return '';
    },
  };

  // Helper: show or clear an error for a given field.
  function setError(fieldName, message) {
    const input = document.getElementById(fieldName);
    const errorEl = document.getElementById(fieldName + '-error');
    if (message) {
      input.classList.add('is-invalid');
      errorEl.textContent = message;
      // aria-invalid signals to screen readers that this field failed validation
      input.setAttribute('aria-invalid', 'true');
    } else {
      input.classList.remove('is-invalid');
      errorEl.textContent = '';
      input.removeAttribute('aria-invalid');
    }
  }

  // Validate a single field. Returns true if valid.
  function validateField(fieldName) {
    const input = document.getElementById(fieldName);
    const error = validators[fieldName](input.value);
    setError(fieldName, error);
    return !error;
  }

  // Validate every field. Returns true if ALL are valid.
  function validateAll() {
    const fields = ['name', 'email', 'subject', 'message'];
    // Use .map (not .every) so EVERY field gets validated, not just up to
    // the first failure. We want to show all errors at once.
    const results = fields.map(validateField);
    return results.every(Boolean);
  }

  // Live validation: clear the error as soon as the user fixes the field.
  // Validate on 'blur' (when focus leaves the field), clear errors on 'input'.
  ['name', 'email', 'subject', 'message'].forEach(fieldName => {
    const input = document.getElementById(fieldName);
    input.addEventListener('blur', () => validateField(fieldName));
    input.addEventListener('input', () => {
      // Only clear the error if the field was previously marked invalid
      if (input.classList.contains('is-invalid')) {
        validateField(fieldName);
      }
    });
  });

  // Handle the form submission.
  contactForm.addEventListener('submit', async (event) => {
    // Stop the browser's default submit behavior (which would reload the page).
    event.preventDefault();

    if (!validateAll()) {
      // Focus the first invalid field for keyboard users.
      const firstInvalid = contactForm.querySelector('.is-invalid');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    // Show a "sending" state.
    submitBtn.disabled = true;
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = 'Sending…';

    try {
      // Send the form data to whatever URL is in the form's `action` attribute.
      // FormData() reads all the named inputs automatically.
      const formData = new FormData(contactForm);
      const response = await fetch(contactForm.action, {
        method: 'POST',
        body: formData,
        headers: { 'Accept': 'application/json' },
      });

      if (response.ok) {
        // Success! Hide the form, show the success message.
        contactForm.reset();
        successMsg.hidden = false;
        // Scroll the success message into view if it's offscreen.
        successMsg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        throw new Error('Submission failed');
      }
    } catch (err) {
      // Network failure or the server rejected it.
      // For now, fall back to a mailto link as a friendly recovery.
      alert('Something went wrong sending the message. Please email me directly at your.email@example.com.');
    } finally {
      // Always re-enable the button afterward.
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText;
    }
  });
}
