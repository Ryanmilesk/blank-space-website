// Shared by the classic community composer and dashboard forms.
(() => {
  const pattern = /(^|[^\p{L}\p{N}_@.+-])(@[a-zA-Z0-9_]{3,24})(?![\p{L}\p{N}_@])/gu;
  function render(text) {
    const p = document.createElement('p');
    let start = 0;
    for (const match of text.matchAll(pattern)) {
      const at = match.index + match[1].length;
      const token = document.createElement('mark');
      token.textContent = match[2];
      token.className = 'mention';
      p.append(text.slice(start, at), token);
      start = at + match[2].length;
    }
    p.append(text.slice(start));
    return p;
  }
  let nextId = 0;
  function attach(input, find, limited = () => false) {
    let options = [],
      index = -1,
      revision = 0,
      timer;
    const row = document.createElement('div'),
      add = document.createElement('button'),
      list = document.createElement('div');
    row.className = 'tag-tools';
    add.type = 'button';
    add.textContent = '@ Tag people';
    list.className = 'tag-options';
    list.setAttribute('aria-live', 'polite');
    const feedback = document.createElement('span');
    feedback.className = 'picker-status';
    feedback.setAttribute('role', 'status');
    list.id = 'people-' + ++nextId;
    add.setAttribute('aria-controls', list.id);
    add.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', list.id);
    row.append(add, list, feedback);
    input.closest('label')?.after(row);
    if (!row.parentNode) input.before(row);
    function close() {
      clearTimeout(timer);
      revision++;
      index = -1;
      options = [];
      list.replaceChildren();
      feedback.textContent = '';
      add.setAttribute('aria-expanded', 'false');
    }
    function prefix() {
      return input.value
        .slice(0, input.selectionStart)
        .match(/(?:^|[^\p{L}\p{N}_@.+-])@([a-zA-Z0-9_]{0,24})$/u);
    }
    function insert(handle, replace = false) {
      const value = input.value;
      let first = input.selectionStart,
        last = input.selectionEnd;
      const token = replace && prefix();
      if (token) {
        first -= token[1].length + 1;
        last += value.slice(last).match(/^[a-zA-Z0-9_]*/)[0].length;
      }
      const pad = first && !/\s$/.test(value.slice(0, first)) ? ' ' : '';
      const text = pad + '@' + handle + ' ';
      if (input.maxLength >= 0 && value.length + text.length - (last - first) > input.maxLength) {
        close();
        feedback.textContent = 'Shorten your message before tagging.';
        return;
      }
      input.setRangeText(text, first, last, 'end');
      close();
      input.focus();
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    function suggest(force = false) {
      close();
      const match = prefix();
      if (!force && !match) return;
      const rev = revision,
        term = match?.[1] || '';
      timer = setTimeout(
        async () => {
          try {
            const people = await find({ term, directed: limited() });
            if (rev !== revision || !input.isConnected) return;
            add.setAttribute('aria-expanded', 'true');
            if (!people.length) list.textContent = 'No eligible matches.';
            options = people.map(({ username }) => {
              const b = document.createElement('button');
              b.type = 'button';
              b.textContent = '@' + username;
              b.onclick = () => insert(username, true);
              list.append(b);
              return b;
            });
          } catch {
            if (rev === revision) list.textContent = 'Cannot load suggestions.';
          }
        },
        force ? 0 : 180,
      );
    }
    add.onclick = () => {
      if (list.childNodes.length) close();
      else {
        input.focus();
        suggest(true);
      }
    };
    input.addEventListener('input', () => suggest());
    input.addEventListener(
      'keydown',
      (e) => {
        if (e.isComposing) return;
        if (e.key === 'Escape') {
          close();
          return;
        }
        if (!options.length) return;
        if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault();
          index =
            index === -1
              ? e.key === 'ArrowUp'
                ? options.length - 1
                : 0
              : (index + (e.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length;
          options.forEach((b, i) => b.classList.toggle('tag-current', i === index));
          feedback.textContent = options[index].textContent + ' · ' + (index + 1) + ' of ' + options.length;
          options[index].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          e.stopImmediatePropagation();
          options[Math.max(index, 0)].click();
        }
      },
      true,
    );
    input.addEventListener('click', () => suggest());
    input.addEventListener('keyup', (e) => {
      if (['Home', 'End', 'ArrowLeft', 'ArrowRight'].includes(e.key)) suggest();
    });
    const onBlur = (e) => {
      if (e.relatedTarget !== input && !row.contains(e.relatedTarget)) close();
    };
    input.addEventListener('focusout', onBlur);
    row.addEventListener('focusout', onBlur);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        close();
        input.focus();
      }
    });
    input.form?.addEventListener('reset', close);
    return { row, insert, close };
  }
  window.mentions = { render, attach };
})();
