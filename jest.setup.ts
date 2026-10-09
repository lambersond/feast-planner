import '@testing-library/jest-dom'

// jsdom has <dialog> but not its methods yet. Server tests run without a DOM.
if (typeof HTMLDialogElement !== 'undefined') {
  class DialogMethods extends HTMLElement {
    showModal() {
      this.setAttribute('open', '')
    }

    close() {
      if (!this.hasAttribute('open')) return
      this.removeAttribute('open')
      // Browsers fire it later, as a task
      setTimeout(() => this.dispatchEvent(new Event('close')))
    }
  }

  HTMLDialogElement.prototype.showModal ??= DialogMethods.prototype.showModal
  HTMLDialogElement.prototype.close ??= DialogMethods.prototype.close
}
