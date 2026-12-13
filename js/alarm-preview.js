const preview = document.querySelector('#alarm-preview');
preview.querySelector('.ring-actions button').onclick = () => {
  preview.querySelector('.ring-art + .ring-label').textContent = 'Snoozed · Preview only';
  preview.querySelector('.ring-time').textContent = '6:40 AM';
  preview.querySelector('.ring-actions button').hidden = true;
};
preview.querySelector('.ring-actions button:last-child').onclick = () => location.assign('home.html');
