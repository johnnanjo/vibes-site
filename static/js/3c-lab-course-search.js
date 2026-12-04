(() => {
  const search = document.querySelector('[data-course-search]');
  if (!search) return;
  const input = search.querySelector('input');
  const results = search.querySelector('ul');
  const status = search.querySelector('[role=status]');
  const normalize = value => value.normalize('NFKC').toLowerCase().trim();
  const entries = Array.from(results.children, el => ({ el, text: normalize(el.dataset.terms) }));
  function filter() {
    const words = normalize(input.value).split(/\s+/).filter(Boolean);
    let count = 0;
    for (const { el, text } of entries) {
      const show = words.length > 0 && words.every(word => text.includes(word));
      el.hidden = !show;
      if (show) count++;
    }
    results.hidden = !count;
    status.textContent = !words.length ? '' : count ? count + '件のレッスン' : '該当するレッスンはありません。別の言葉で試してください。';
  }
  search.hidden = false;
  input.addEventListener('input', filter);
  filter();
})();
