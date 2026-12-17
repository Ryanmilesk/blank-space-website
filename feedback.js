(() => {
  let timer;
  const toast = document.createElement('div');
  toast.className = 'bs-feedback';
  toast.hidden = true;
  toast.setAttribute('role','status');
  document.body.append(toast);
  window.memberFeedback = (message, kind='info') => {
    clearTimeout(timer);
    toast.hidden = !message;
    toast.dataset.kind = kind;
    toast.setAttribute('role',kind==='error'?'alert':'status');
    if (toast.textContent !== message) toast.textContent = message;
    if (kind !== 'loading') timer = setTimeout(()=>{toast.hidden=true;},4800);
  };
})();
