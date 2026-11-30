'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'src/public/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'src/public/makan-app/app.js'), 'utf8');
const source = fs.readFileSync(path.join(root, 'src/public/makan-app/password-visibility.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/public/makan-app/password-visibility.css'), 'utf8');

class FakeElement {
  constructor(tag) {
    this.tagName = tag;
    this.dataset = {};
    this.attributes = {};
    this.children = [];
    this.events = {};
    this.parentNode = null;
    this.type = tag === 'input' ? 'password' : undefined;
    this.value = '';
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name]; }
  addEventListener(name, callback) { this.events[name] = callback; }
  appendChild(node) {
    if (node.parentNode) node.parentNode.children = node.parentNode.children.filter(child => child !== node);
    this.children.push(node);
    node.parentNode = this;
  }
  insertBefore(node, target) {
    const index = this.children.indexOf(target);
    if (index < 0) throw new Error('Target not found in parent');
    this.children.splice(index, 0, node);
    node.parentNode = this;
  }
}

function fixture() {
  const inputs = new Map();
  const selectors = [
    ['#loginForm #login-password', 'login-password'],
    ['#signupForm #signup-password', 'signup-password'],
    ['#signupForm #signup-confirm', 'signup-confirm'],
  ];
  const addInput = (selector, id) => {
    const parent = new FakeElement('div');
    const input = new FakeElement('input');
    input.id = id;
    input.value = 'StrongPass123!';
    parent.appendChild(input);
    inputs.set(selector, input);
    return input;
  };
  for (const [selector, id] of selectors) addInput(selector, id);
  let observer;
  const document = {
    readyState: 'complete',
    createElement: tag => new FakeElement(tag),
    getElementById: id => id === 'app' ? {} : null,
    querySelector: selector => inputs.get(selector) || null,
  };
  class MutationObserverMock {
    constructor(callback) { this.callback = callback; observer = this; }
    observe(root, options) { this.root = root; this.options = options; }
  }
  vm.runInNewContext(source, { document, MutationObserver: MutationObserverMock });
  return { inputs, addInput, get observer() { return observer; } };
}

describe('auth password eye controls', () => {
  test('both auth forms load the visibility stylesheet and script', () => {
    expect(html).toContain('/makan-app/password-visibility.css');
    expect(html).toContain('/makan-app/password-visibility.js');
    expect(html).toContain('/makan-app/api-bridge.js');
    expect(html).toContain('/makan-app/app.js');
  });

  test('targets the exact three real password inputs', () => {
    for (const id of ['login-password', 'signup-password', 'signup-confirm']) {
      expect(app).toContain(`id="${id}" type="password"`);
    }
    expect(css).toContain('.ml-password-eye-toggle');
  });

  test.each([
    ['#loginForm #login-password', 'sign-in password'],
    ['#signupForm #signup-password', 'sign-up password'],
    ['#signupForm #signup-confirm', 'confirmation password'],
  ])('reveals and hides %s without submitting or modifying its value', (selector, description) => {
    const { inputs } = fixture();
    const input = inputs.get(selector);
    const parent = input.parentNode;
    const toggle = parent.children.find(child => child.tagName === 'button');
    expect(toggle).toBeDefined();
    expect(toggle.type).toBe('button');
    expect(toggle.getAttribute('aria-label')).toBe(`Show ${description}`);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    let prevented = 0;
    let stopped = 0;
    const click = () => toggle.events.click({ preventDefault: () => prevented++, stopPropagation: () => stopped++ });
    click();
    expect(input.type).toBe('text');
    expect(input.value).toBe('StrongPass123!');
    expect(toggle.getAttribute('aria-label')).toBe(`Hide ${description}`);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    click();
    expect(input.type).toBe('password');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(prevented).toBe(2);
    expect(stopped).toBe(2);
  });

  test('supports dynamic rerendering without duplicate buttons', () => {
    const f = fixture();
    const selector = '#signupForm #signup-password';
    const oldInput = f.inputs.get(selector);
    f.observer.callback();
    expect(oldInput.parentNode.children.filter(child => child.tagName === 'button')).toHaveLength(1);
    const fresh = f.addInput(selector, 'signup-password');
    f.observer.callback();
    expect(fresh.parentNode.children.filter(child => child.tagName === 'button')).toHaveLength(1);
  });
});
