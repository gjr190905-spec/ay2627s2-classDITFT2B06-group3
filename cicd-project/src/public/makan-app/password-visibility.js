/* Makan Liao? — accessible password visibility buttons for sign-in and sign-up.
 * UI-only: no authentication, validation, or API behavior is changed.
 */
(() => {
  'use strict';

  const fields = [
    { selector: '#loginForm #login-password', label: 'sign-in password' },
    { selector: '#signupForm #signup-password', label: 'sign-up password' },
    { selector: '#signupForm #signup-confirm', label: 'confirmation password' },
  ];

  const eyeOpen = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const eyeOff = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 3l18 18"/><path d="M10.6 6.1a11.2 11.2 0 0 1 1.4-.1c6.5 0 10 6 10 6a16.7 16.7 0 0 1-3.1 3.6"/><path d="M6.1 6.8C3.4 8.6 2 12 2 12s3.5 6 10 6c1.5 0 2.9-.3 4.1-.9"/><path d="M10 10a3 3 0 0 0 4 4"/></svg>';

  function enhance(input, fieldLabel) {
    if (!input || input.dataset.mlPasswordEye === 'ready') return;
    if (input.type !== 'password' || !input.parentNode) return;

    const wrapper = document.createElement('span');
    wrapper.className = 'ml-password-visibility-wrap';
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    const button = document.createElement('button');
    button.type = 'button'; // Never submit the sign-in or sign-up form.
    button.className = 'ml-password-eye-toggle';
    button.setAttribute('aria-controls', input.id);
    button.setAttribute('aria-pressed', 'false');

    function updateButton() {
      const isVisible = input.type === 'text';
      const action = isVisible ? 'Hide' : 'Show';
      const name = `${action} ${fieldLabel}`;
      button.setAttribute('aria-label', name);
      button.title = name;
      button.setAttribute('aria-pressed', String(isVisible));
      button.innerHTML = isVisible ? eyeOff : eyeOpen;
    }

    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation(); // Don't trigger the app's delegated navigation actions.
      input.type = input.type === 'password' ? 'text' : 'password';
      updateButton();
    });

    wrapper.appendChild(button);
    input.dataset.mlPasswordEye = 'ready';
    updateButton();
  }

  function enhanceForms() {
    for (const field of fields) {
      enhance(document.querySelector(field.selector), field.label);
    }
  }

  function start() {
    const app = document.getElementById('app');
    if (!app) return;
    enhanceForms();
    // Both forms are created dynamically when navigating between pages.
    const observer = new MutationObserver(enhanceForms);
    observer.observe(app, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
