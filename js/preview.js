// Replace the preview notice as each destination becomes available.
const notice = document.querySelector('dialog');
for (const button of document.querySelectorAll('[data-page]')) {
  button.addEventListener('click', () => {
    const page = button.dataset.page;
    notice.style.setProperty('--duration', page === '03' ? '200ms' : '180ms');
    document.querySelector('#destination').textContent =
      'Page ' + page + ' is not available in this preview yet.';
    notice.showModal();
  });
}
