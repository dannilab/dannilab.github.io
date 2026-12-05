/* Presentation only. Content and access control remain in app.js / cloud.js. */
(() => {
  const root = document.documentElement;
  const appRoot = document.querySelector('#app');
  const header = document.querySelector('header');
  const menu = document.querySelector('.menu-toggle');
  const navigation = document.querySelector('.navlinks');
  const themeButton = document.querySelector('.theme-toggle');
  const topButton = document.querySelector('.back-top');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 1000px)');
  const behavior = () => reducedMotion.matches ? 'instant' : 'smooth';

  function updateThemeButton() {
    const dark = root.dataset.theme === 'dark';
    themeButton.setAttribute('aria-pressed', String(dark));
    themeButton.setAttribute('aria-label', dark ? '切换到浅色模式' : '切换到深色模式');
    themeButton.title = themeButton.getAttribute('aria-label');
    themeButton.firstElementChild.textContent = dark ? '☀' : '☾';
  }
  updateThemeButton();
  themeButton.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('dannilab-theme', root.dataset.theme); } catch {}
    updateThemeButton();
  });
  function closeMenu(restoreFocus = false) {
    header.classList.remove('menu-open');
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', '展开导航');
    if (restoreFocus) menu.focus();
  }
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    header.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? '收起导航' : '展开导航');
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') closeMenu(true);
  });
  document.addEventListener('click', e => { if (!header.contains(e.target)) closeMenu(); });
  mobile.addEventListener('change', () => closeMenu());
  navigation.addEventListener('click', e => {
    const link = e.target.closest('a');
    if (!link) return;
    const destination = new URL(link.href);
    const section = document.getElementById(destination.hash.slice(1));
    // Never intercept navigation away from an unsaved editor.
    if (appRoot.querySelector('.hero') && section && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      e.preventDefault(); history.pushState(null, '', destination.hash); closeMenu();
      section.scrollIntoView({behavior: behavior()});
      section.setAttribute('tabindex', '-1'); section.focus({preventScroll: true});
    } else closeMenu();
  });
  let sections = [];
  let scheduled = false;
  function updateScroll() {
    scheduled = false;
    const height = root.scrollHeight - innerHeight;
    const progress = height > 0 ? Math.min(1, Math.max(0, scrollY / height)) : 0;
    header.style.setProperty('--progress', String(progress));
    header.classList.toggle('scrolled', scrollY > 24);
    topButton.hidden = scrollY < 550;
    let active = '';
    const offset = header.offsetHeight + 70;
    for (const section of sections) if (section.getBoundingClientRect().top <= offset) active = section.id;
    if (sections.length && progress > .995 && scrollY > 0) active = sections[sections.length - 1].id;
    navigation.querySelectorAll('a').forEach(link => {
      if (new URL(link.href).hash === '#' + active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function queueScroll() { if (!scheduled) { scheduled = true; requestAnimationFrame(updateScroll); } }
  addEventListener('scroll', queueScroll, {passive: true});
  addEventListener('resize', queueScroll);
  topButton.addEventListener('click', () => {
    scrollTo({top: 0, behavior: behavior()}); document.querySelector('.brand').focus({preventScroll: true});
  });

  function enhanceTeam() {
    const team = appRoot.querySelector('#team');
    if (!team) return;
    const groups = Array.from(team.querySelectorAll(':scope > .members')).map(grid => ({
      grid, heading: grid.previousElementSibling, cards: Array.from(grid.querySelectorAll('.member'))
    }));
    const controls = document.createElement('div');
    controls.className = 'team-controls';
    controls.innerHTML = '<div class="team-search"><label for="member-search">查找成员</label><input id="member-search" type="search" placeholder="搜索姓名、年级或研究方向" autocomplete="off"></div><div class="team-filters" role="group" aria-label="成员分类"></div><p class="team-result muted" role="status" aria-live="polite"></p>';
    team.querySelector('h2').after(controls);
    const empty = document.createElement('p');
    empty.className = 'empty'; empty.textContent = '没有找到匹配的成员，试试其他关键词或分类。'; empty.hidden = true;
    team.append(empty);
    let selected = '全部';
    const search = controls.querySelector('input');
    const filters = controls.querySelector('.team-filters');
    function applyFilter() {
      const query = search.value.trim().toLocaleLowerCase();
      let count = 0;
      groups.forEach(group => {
        let visible = 0;
        group.cards.forEach(card => {
          const matches = (selected === '全部' || group.heading.textContent === selected) && card.textContent.toLocaleLowerCase().includes(query);
          card.hidden = !matches; if (matches) { visible++; count++; }
        });
        group.grid.hidden = visible === 0; group.heading.hidden = visible === 0;
      });
      filters.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.group === selected)));
      controls.querySelector('.team-result').textContent = `显示 ${count} 位成员`;
      empty.hidden = count !== 0; queueScroll();
    }
    ['全部', ...groups.map(group => group.heading.textContent)].forEach(name => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'filter-chip'; button.dataset.group = name; button.textContent = name;
      button.addEventListener('click', () => { selected = name; applyFilter(); }); filters.append(button);
    });
    search.addEventListener('input', applyFilter); applyFilter();
  }

  function enhanceImages() {
    const images = appRoot.querySelectorAll('.card > img, .pi > img, .profile figure img, .gallery-slide > img');
    if (!images.length || !('HTMLDialogElement' in window)) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'image-viewer'; dialog.setAttribute('aria-label', '图片放大查看');
    dialog.innerHTML = '<button class="viewer-close" type="button" aria-label="关闭图片">关闭 ×</button><img alt=""><p class="viewer-caption"></p>';
    document.body.append(dialog);
    let trigger = null;
    dialog.querySelector('button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { document.body.classList.remove('viewing-image'); trigger?.focus({preventScroll:true}); });
    images.forEach(image => {
      if (image.hidden) return;
      const control = document.createElement('button');
      control.type = 'button'; control.className = 'zoom-image';
      control.setAttribute('aria-label', '放大查看：' + (image.alt || '图片'));
      const hint = document.createElement('span'); hint.className = 'zoom-hint'; hint.textContent = '放大 ↗'; hint.setAttribute('aria-hidden','true');
      image.before(control); control.append(image, hint);
      image.addEventListener('error', () => { control.hidden = true; });
      if (image.complete && !image.naturalWidth) { control.hidden = true; return; }
      control.addEventListener('click', () => {
        trigger = control;
        const large = dialog.querySelector('img'); large.src = image.currentSrc || image.src; large.alt = image.alt;
        dialog.querySelector('p').textContent = image.closest('figure')?.querySelector('figcaption')?.textContent || image.alt;
        dialog.showModal(); document.body.classList.add('viewing-image');
      });
    });
  }

  function enhancePublicPage() {
    const hero = appRoot.querySelector('.hero');
    if (hero) {
      document.body.classList.add('public-home');
      const heroImage = hero.querySelector('img');
      if (heroImage) { heroImage.loading = 'eager'; heroImage.fetchPriority = 'high'; }
      const actions = document.createElement('div'); actions.className = 'hero-actions';
      actions.innerHTML = '<a class="hero-primary" href="#projects">探索研究 <span aria-hidden="true">↗</span></a><a class="hero-secondary" href="#team">认识团队 <span aria-hidden="true">→</span></a>';
      hero.append(actions);
      const cue = document.createElement('a'); cue.className = 'scroll-cue'; cue.href = '#about'; cue.textContent = '向下探索 ↓'; hero.append(cue);
      sections = Array.from(appRoot.querySelectorAll('.section')); enhanceTeam();
    }
    enhanceImages();
    const gallery = appRoot.querySelector('.team-gallery');
    if (gallery) {
      const slides = Array.from(gallery.children), prev = appRoot.querySelector('.gallery-prev'), next = appRoot.querySelector('.gallery-next');
      let current = 0;
      const dots=document.createElement('div'); dots.className='gallery-dots';dots.setAttribute('role','group');dots.setAttribute('aria-label','选择团队照片');
      gallery.setAttribute('tabindex','0');gallery.setAttribute('aria-roledescription','轮播相册');
      const jump = index => {current=Math.max(0,Math.min(slides.length-1,index));gallery.scrollTo({left:slides[current].offsetLeft-slides[0].offsetLeft,behavior:behavior()})};
      slides.forEach((slide,i)=>{slide.setAttribute('role','group');slide.setAttribute('aria-label',`第 ${i+1} 张，共 ${slides.length} 张`);const dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label',`查看第 ${i+1} 张团队照片`);dot.addEventListener('click',()=>jump(i));dots.append(dot)});
      appRoot.querySelector('.gallery-controls').prepend(dots);
      const update = () => {
        const left = gallery.getBoundingClientRect().left;
        current = slides.reduce((best, slide, i) => Math.abs(slide.getBoundingClientRect().left-left) < Math.abs(slides[best].getBoundingClientRect().left-left) ? i : best, 0);
        appRoot.querySelector('.gallery-status').textContent = `${current+1} / ${slides.length}`;
        prev.disabled = current === 0; next.disabled = current === slides.length-1;
        Array.from(dots.children).forEach((dot,i)=>dot.setAttribute('aria-pressed',String(i===current)));
      };
      const move = delta => jump(current+delta);
      prev.addEventListener('click', () => move(-1)); next.addEventListener('click', () => move(1));
      gallery.addEventListener('scroll', update, {passive:true}); update();
      gallery.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}});
    }
    appRoot.querySelectorAll('.pi-biography p').forEach(p => {
      if (/^(教育经历|研究方向与项目|学术成果与服务|教学与育人|荣誉奖励)$/.test(p.textContent.trim())) {
        const heading=document.createElement('h4'); heading.textContent=p.textContent; p.replaceWith(heading);
      }
    });
    const reveals = appRoot.querySelectorAll('.section > .eyebrow, .section > h2, .section-head, .pi, .keywords, .cards, .profile-head, .profile figure');
    if ('IntersectionObserver' in window && !reducedMotion.matches) {
      const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('revealed'); observer.unobserve(entry.target); }
      }), {threshold: .04});
      reveals.forEach(el => { el.classList.add('reveal'); observer.observe(el); });
      reducedMotion.addEventListener('change', e => {
        if (e.matches) { reveals.forEach(el => el.classList.add('revealed')); observer.disconnect(); }
      }, {once:true});
    }
    updateScroll();
  }
  const query = new URLSearchParams(location.search);
  if (query.get('view') !== 'manage') {
    if (appRoot.querySelector('.hero, .profile')) enhancePublicPage();
    else {
      const observer = new MutationObserver(() => {
        if (appRoot.querySelector('.hero, .profile')) { observer.disconnect(); enhancePublicPage(); }
      });
      observer.observe(appRoot, {childList:true});
    }
  }
  updateScroll();
})();
